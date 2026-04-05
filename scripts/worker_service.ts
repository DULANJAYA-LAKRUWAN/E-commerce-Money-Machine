import express from 'express';
import cors from 'cors';
import { Worker, Job, QueueEvents } from 'bullmq';
import { createAdminClient } from '@/utils/supabase/admin';
import { validateAiImage } from '@/lib/ai/validator';
import { generateWithFallback } from '@/lib/ai/fallback';
import { analyzeImageWithVision } from '@/lib/ai/vision';
import { logger } from '@/lib/logger';
import { applyLedgerTransaction } from '@/services/billing';
import { getRedisConnection } from '@/services/queue';
import pinoHttp from 'pino-http';
import * as dotenv from 'dotenv';
import path from 'path';

// 1️⃣ LOAD ENVIRONMENT
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config(); // Fallback to .env

const app = express();
const port = process.env.WORKER_PORT || 3001;

// 2️⃣ MIDDLEWARE
app.use(cors());
app.use(express.json());
app.use(pinoHttp({ logger }));

// 3️⃣ REDIS CONNECTION (Singleton)
const redis = getRedisConnection();

/**
 * ⚡ HARDENED AI WORKER (V8 - SEPARATE SERVICE)
 * Exactly-once execution with DB-level state locks.
 */
const worker = new Worker('generation-jobs', async (job: Job) => {
    const { userId, productId, promptTemplate, generationHash } = job.data;
    const supabase = await createAdminClient();

    logger.info({ jobId: job.id, hash: generationHash }, '[WORKER] Pulse');

    try {
        // 🔒 ATOMIC STATE LOCK (Exactly-once guard)
        // We only proceed if we can move PENDING -> PROCESSING.
        // This stops two workers from racing on the same job.
        const { data: lockResult, error: lockError } = await supabase
            .from('generations')
            .update({ status: 'PROCESSING', updated_at: new Date() })
            .eq('generation_hash', generationHash)
            .eq('status', 'PENDING')
            .select('id, credit_cost')
            .single();

        if (lockError || !lockResult) {
             logger.warn({ hash: generationHash }, '[WORKER] Job skipped: already processed or locked.');
             return { success: false, reason: 'LOCKED_OR_DONE' };
        }

        // 🧠 DATA GATHERING
        const { data: productData } = await supabase.from('products').select('*').eq('id', productId).single();
        if (!productData) throw new Error('PRODUCT_MISSING');

        const { data: signed } = await supabase.storage.from('products').createSignedUrl(productData.original_image_url, 3600);
        if (!signed) throw new Error('SIGN_FAILED');

        // 🧠 AI VISION ANALYTICS (Speculative Pre-processing)
        const analysis = await analyzeImageWithVision(signed.signedUrl, productId);
        const finalPrompt = `${promptTemplate}. Note: ${analysis.optimizedPrompt}`;

        // 🚀 HYBRID SPECULATIVE PIPELINE
        const aiResult = await generateWithFallback(signed.signedUrl, finalPrompt, true);

        // 🛡️ INTEGRITY VALIDATION
        const validation = await validateAiImage(aiResult.url);
        if (!validation.isValid || !validation.buffer) throw new Error(validation.error || 'IMAGE_CORRUPT');

        const storagePath = `${userId}/gen_${generationHash}.webp`;

        // 📤 SECURE STORAGE UPLOAD
        const { error: uploadError } = await supabase.storage.from('generations').upload(storagePath, Buffer.from(validation.buffer), {
            contentType: 'image/webp',
            upsert: true
        });
        if (uploadError) throw uploadError;

        // 🏁 ATOMIC FINALIZATION
        const { error: finalError } = await supabase
            .from('generations')
            .update({
                status: 'COMPLETED',
                result_image_url: storagePath,
                provider_used: aiResult.providerName,
                generation_time_ms: aiResult.timeMs,
                generation_cost: aiResult.cost,
            })
            .eq('id', lockResult.id);

        if (finalError) throw finalError;

        await supabase.from('images').upsert({
            user_id: userId,
            image_url: storagePath,
            generation_id: lockResult.id,
            image_uploaded: true,
            metadata: { provider: aiResult.providerName, latency: aiResult.timeMs }
        }, { onConflict: 'generation_id' });

        logger.info({ jobId: job.id }, '[WORKER] Success');
        return { success: true, url: storagePath };

    } catch (e: any) {
        logger.error({ jobId: job.id, err: e.message }, '[WORKER_FATAL]');
        
        // 🚨 DLQ FAIL-SAFE REFUND
        if (job.attemptsMade >= (job.opts.attempts || 3) - 1) {
             logger.warn({ hash: generationHash }, '[WORKER] Max retries reached. Triggering atomic refund.');
             try {
                await applyLedgerTransaction({
                    userId, amount: 1, type: 'REFUND',
                    idempotencyKey: `dlq_refund:${generationHash}`,
                    metadata: { reason: e.message, jobId: job.id }
                });
                await supabase.from('generations').update({ status: 'FAILED', error_message: e.message }).eq('generation_hash', generationHash);
             } catch (rErr) { logger.error({ rErr }, '[CRITICAL] DLQ Refund Failed'); }
        }
        throw e; // Allow BullMQ retry
    }
}, { 
    connection: redis, 
    concurrency: parseInt(process.env.WORKER_CONCURRENCY || '5', 10),
    lockDuration: 30000 
});

// 4️⃣ HEALTH ENDPOINTS
app.get('/health', (req, res) => res.json({ status: 'up', workers: 1, redis: redis.status }));

app.listen(port, () => {
    logger.info(`[WORKER_SERVICE] Platform Hardened. Internal API running on port ${port}`);
});

// Graceful Shutdown
process.on('SIGTERM', async () => {
    await worker.close();
    process.exit(0);
});
