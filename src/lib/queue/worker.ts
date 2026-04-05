import { Worker, Job } from 'bullmq';
import { createAdminClient } from '@/utils/supabase/admin';
import { validateAiImage } from '@/lib/ai/validator';
import { generateWithFallback } from '@/lib/ai/fallback';
import { analyzeImageWithVision } from '@/lib/ai/vision';
import { logger } from '@/lib/logger';
import { applyLedgerTransaction } from '@/services/billing';
import { getRedisConnection } from '@/services/queue';

/**
 * ⚡ DETERMINISTIC AI WORKER (V9 - STAFF HARDENED)
 * 1. Atomic Status Acquisition via Postgres RPC (Exactly-Once)
 * 2. Hybrid Speculative AI Pipeline
 * 3. Secure Integrity Validation
 * 4. Self-Healing DLQ Handlers
 */
export const worker = new Worker('generation-jobs', async (job: Job) => {
    const { userId, productId, promptTemplate, generationHash } = job.data;
    const supabase = await createAdminClient();

    logger.info({ jobId: job.id, hash: generationHash }, '[WORKER] Starting Phase 1 (Acquire)');

    try {
        // 🛡️ 1. ATOMIC ACQUISITION: Move PENDING -> PROCESSING
        // If acquisition fails (already locked/processed), we EXIT.
        const { data: jobRecord, error: lockError } = await supabase
            .rpc('acquire_job_lock', { p_generation_hash: generationHash });

        if (lockError || !jobRecord) {
             logger.warn({ hash: generationHash }, '[WORKER] Acquisition failed: Job already in-flight or completed.');
             return { success: false, reason: 'LOCKED' };
        }

        // 🛡️ 2. PRE-PROCESS ASSETS (Storage/Vision)
        const { data: productData, error: productError } = await supabase
            .from('products').select('*').eq('id', productId).single();

        if (productError || !productData) throw new Error('PRODUCT_NOT_FOUND');

        const { data: signedData } = await supabase.storage
            .from('products').createSignedUrl(productData.original_image_url, 3600);

        if (!signedData) throw new Error('STORAGE_SIGN_FAILED');

        // 🧠 3. VISION ENHANCEMENT (Skipped in dev — requires paid OpenAI quota)
        let finalPrompt = promptTemplate;
        if (process.env.NODE_ENV !== 'development' && process.env.OPENAI_API_KEY) {
            const visionAnalysis = await analyzeImageWithVision(signedData.signedUrl, productId);
            if (visionAnalysis?.optimizedPrompt) {
                finalPrompt = `${promptTemplate}. Context: ${visionAnalysis.optimizedPrompt}`;
                await supabase.from('generations').update({ input_analysis: visionAnalysis }).eq('id', jobRecord.id);
            }
        }

        // 🚀 4. HYBRID SPECULATIVE GENERATION (Fallback Chain)
        const aiResult = await generateWithFallback(signedData.signedUrl, finalPrompt, true);
        
        // 🛡️ 5. INTEGRITY VALIDATION (Anti-Corruption)
        const validation = await validateAiImage(aiResult.url);
        if (!validation.isValid || !validation.buffer) {
            throw new Error(validation.error || 'IMAGE_INTEGRITY_CHECK_FAILED');
        }

        const storagePath = `${userId}/gen_${generationHash}.webp`;
        
        // 📤 6. SECURE UPLOAD
        const { error: uploadError } = await supabase.storage
            .from('generations')
            .upload(storagePath, Buffer.from(validation.buffer), {
                contentType: 'image/webp',
                upsert: true
            });

        if (uploadError) throw uploadError;

        // 🏁 7. ATOMIC FINALIZATION
        const { error: finalizeError } = await supabase
            .from('generations')
            .update({
                status: 'COMPLETED',
                result_image_url: storagePath,
                provider_used: aiResult.providerName,
                generation_time_ms: aiResult.timeMs,
                generation_cost: aiResult.cost,
            })
            .eq('id', jobRecord.id);

        if (finalizeError) throw finalizeError;

        await supabase.from('images').upsert({
            user_id: userId,
            image_url: storagePath,
            generation_id: jobRecord.id,
            image_uploaded: true,
            metadata: { provider: aiResult.providerName, latency: aiResult.timeMs }
        }, { onConflict: 'generation_id' });

        logger.info({ jobId: job.id, cost: aiResult.cost }, '[WORKER] Success: Job Finalized');
        return { success: true, url: storagePath };

    } catch (e: any) {
        logger.error({ jobId: job.id, hash: generationHash, err: e.message }, '[WORKER_FAILURE]');

        // 🛡️ 8. THE FAIL-SAFE DLQ REFUND
        if (job.attemptsMade >= (job.opts.attempts || 3) - 1) {
            logger.warn({ userId, hash: generationHash }, '[DLQ_WATCHDOG] Initiating automatic refund.');

            // Try ledger refund (best-effort, non-blocking)
            if (process.env.NODE_ENV !== 'development') {
                try {
                    await applyLedgerTransaction({
                        userId,
                        amount: 1, 
                        type: 'REFUND',
                        idempotencyKey: `dlq_refund:${generationHash}`,
                        metadata: { reason: `DLQ_REFUND: ${e.message}` }
                    });
                } catch (rErr: any) {
                    logger.error({ err: rErr.message }, '[DLQ] Ledger refund failed (non-fatal).');
                }
            }

            // ALWAYS mark as FAILED regardless of ledger outcome
            try {
                await supabase.from('generations')
                    .update({ status: 'FAILED', error_message: `FAILED: ${e.message}` })
                    .eq('generation_hash', generationHash);
                logger.info({ hash: generationHash }, '[DLQ_WATCHDOG] Job marked as FAILED in DB.');
            } catch (dbErr: any) {
                logger.error({ err: dbErr.message }, '[DLQ] CRITICAL: Could not mark job as FAILED in DB!');
            }
        }
        throw e; // Bubble for retry
    }
}, { 
    connection: getRedisConnection(), 
    concurrency: parseInt(process.env.WORKER_CONCURRENCY || '5', 10),
    lockDuration: 60000 
});
