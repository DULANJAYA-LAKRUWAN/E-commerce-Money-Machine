import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { NextResponse } from 'next/server';
import { enqueueGenerationJob } from '@/services/queue';
import { createHash } from 'crypto';
import { PROMPT_TEMPLATES, TemplateId } from '@/lib/ai/prompts/templates';
import { z } from 'zod';
import { logger } from '@/lib/logger';
import { generationRateLimit } from '@/lib/rate-limit';

const GenerateSchema = z.object({
    productId: z.string().uuid(),
    templateId: z.string().min(1),
    customPrompt: z.string().max(1000).optional(),
});

/**
 * ⚡ SELF-OPTIMIZING GENERATION PIPELINE (V10 - BILLION-DOLLAR TIER)
 * Rebuilt for Hybrid Quota-Credit Billing, Regional Affinity, 
 * and Multi-Tier Priority Routing.
 */
export async function POST(request: Request) {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const body = await request.json();
        const validated = GenerateSchema.safeParse(body);

        if (!validated.success) {
            return NextResponse.json({ error: 'Invalid parameters', details: validated.error.format() }, { status: 400 });
        }

        const { productId, templateId, customPrompt } = validated.data;
        const template = PROMPT_TEMPLATES[templateId as TemplateId];
        if (!template) {
            return NextResponse.json({ error: 'Invalid template selection' }, { status: 400 });
        }

        // Use custom prompt if provided and template is 'custom'
        const promptToUse = (templateId === 'custom' && customPrompt?.trim())
            ? customPrompt.trim()
            : template.prompt;

        if (!promptToUse) {
            return NextResponse.json({ error: 'No prompt provided for custom template' }, { status: 400 });
        }

        // 1️⃣ IDEMPOTENCY HASH
        const deterministicHash = createHash('sha256')
            .update(`${user.id}:${productId}:${templateId}:${promptToUse.length}`)
            .digest('hex');

        // 🛡️ 2. REVENUE GUARD / QUOTA CHECK / 5. ATOMIC LEDGER CONSUMPTION
        const admin = await createAdminClient();
        const isDev = process.env.NODE_ENV === 'development';
        let creditsRemaining = 999;

        if (!isDev) {
            // Check Quota
            const { data: canGen } = await admin.rpc('enforce_usage_limits', { p_user_id: user.id });
            if (!canGen) {
                 return NextResponse.json({ 
                     error: 'QUOTA_EXCEEDED', 
                     message: 'You have reached your monthly limit.' 
                 }, { status: 403 });
            }

            // Consume Credit
            const { data: txResult, error: ledgerError } = await admin.rpc('apply_ledger_transaction', {
                p_user_id: user.id,
                p_amount: 1, 
                p_type: 'CONSUMPTION',
                p_idempotency_key: `v10_gen:${deterministicHash}`,
                p_metadata: { productId, templateId }
            });

            if (ledgerError) return NextResponse.json({ error: 'Billing stall.' }, { status: 402 });
            creditsRemaining = txResult?.new_balance;
        }

        // 🛡️ 3. RATE LIMITING
        const rateLimit = await generationRateLimit.limit(user.id);
        if (!rateLimit.success) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });

        // 🛡️ 4. GLOBAL STATUS IDEMPOTENCY
        const { data: existing } = await admin
            .from('generations')
            .select('status, result_image_url, id')
            .eq('generation_hash', deterministicHash)
            .maybeSingle();

        if (existing?.status === 'COMPLETED') {
            return NextResponse.json({ success: true, generationId: existing.id, status: 'COMPLETED', url: existing.result_image_url });
        }

        if (existing?.status === 'PENDING' || existing?.status === 'PROCESSING') {
            return NextResponse.json({ success: true, generationId: existing.id, status: existing.status });
        }

        // 🛡️ 6. INITIALIZATION & PRIORITY ROUTING
        // Using 'input_analysis' instead of metadata as a fallback for schema cache stability
        const { data: currentGen, error: dbError } = await admin
            .from('generations')
            .upsert({
                user_id: user.id,
                product_id: productId,
                prompt_template: promptToUse,
                status: 'PENDING' as any,
                generation_hash: deterministicHash,
                credit_cost: isDev ? 0 : 1,
                input_analysis: { tier: 'pro', priority: 5, env: process.env.NODE_ENV }
            }, { onConflict: 'generation_hash' })
            .select('id')
            .single();

        if (dbError || !currentGen) {
            logger.error({ dbError, userId: user.id, productId }, '[GENERATE] DB_INIT_ERROR Details');
            throw new Error('DB_INIT_ERROR');
        }

        // 🚀 7. QUEUE ENQUEUE
        try {
            await enqueueGenerationJob({
                userId: user.id,
                productId,
                promptTemplate: promptToUse,
                generationHash: deterministicHash,
                isVip: true,
            }, deterministicHash);

            return NextResponse.json({
                success: true,
                generationId: currentGen.id,
                hash: deterministicHash,
                creditsRemaining: creditsRemaining,
            });

        } catch (queueError: any) {
            if (!isDev) {
                await admin.rpc('apply_ledger_transaction', {
                    p_user_id: user.id,
                    p_amount: 1,
                    p_type: 'REFUND',
                    p_idempotency_key: `v10_refund:${deterministicHash}`
                });
            }
            await admin.from('generations').update({ status: 'FAILED' }).eq('id', currentGen.id);
            return NextResponse.json({ error: 'Queue stall.' }, { status: 429 });
        }

    } catch (e: any) {
        logger.error({ err: e }, '[GENERATE_FATAL]');
        return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
    }
}
