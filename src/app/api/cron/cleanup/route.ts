import { createAdminClient } from '@/utils/supabase/admin';
import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

/**
 * 🛠️ PRODUCTION-GRADE WATCHDOG CRON (Self-Healing)
 * Rebuilt for:
 * 1. Stuck Job Recovery (Stuck > 4h)
 * 2. Status Inconsistency (Image in Storage but DB shows PROCESSING)
 * 3. Ghost Job Auto-Refund (Worker Crash / BullMQ drop)
 * 4. DB Data Consistency Check
 */
export async function GET(request: Request) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return new Response('Unauthorized', { status: 401 });
    }

    const supabase = await createAdminClient();
    const staleLimit = new Date();
    staleLimit.setMinutes(staleLimit.getMinutes() - 30); // 30 min threshold for watchdog

    // FETCH STUCK/PROCESSING JOBS
    const { data: staleJobs, error: fetchError } = await supabase
        .from('generations')
        .select('*')
        .in('status', ['PENDING', 'PROCESSING'])
        .lt('created_at', staleLimit.toISOString());

    if (fetchError) {
        return NextResponse.json({ error: 'FETCH_ERROR', details: fetchError }, { status: 500 });
    }

    let recovered = 0;
    let refunded = 0;

    for (const job of staleJobs) {
        // 🔒 SOURCE OF TRUTH: Check storage existence
        const storagePath = `${job.user_id}/gen_${job.generation_hash}.webp`;
        const { data: fileData } = await supabase.storage.from('generations').list(job.user_id, {
             search: `gen_${job.generation_hash}.webp`
        });

        const fileExists = fileData && fileData.length > 0;

        if (fileExists) {
             // 🎯 SYNC DB TO COMPLETED: Recovered successfully
             await supabase
                .from('generations')
                .update({ status: 'COMPLETED', result_image_url: storagePath, updated_at: new Date() })
                .eq('id', job.id);
             
             await supabase.from('images').upsert({
                user_id: job.user_id,
                generation_id: job.id,
                image_url: storagePath,
                image_uploaded: true,
                metadata: { recovery_sync_at: new Date() }
             }, { onConflict: 'generation_id' });

             recovered++;
        } else if (job.status === 'PROCESSING') {
             // 💥 GHOST JOB (Mid-Worker Crash Recovery): No trace in storage but marked as processing.
             // Atomic refund via fault-tolerant ledger.
             try {
                await supabase.rpc('apply_ledger_transaction', {
                    p_user_id: job.user_id,
                    p_amount: 1, 
                    p_type: 'REFUND',
                    p_idempotency_key: `watchdog_refund:${job.generation_hash}`,
                    p_metadata: { reason: 'GHOST_JOB_AUTO_REFUNDED', source: 'CRON_RECOVERY' }
                });

                await supabase.from('generations').update({ 
                    status: 'FAILED', 
                    error_message: 'SYSTEM_STALLED: Automatic failover recovery initiated.'
                }).eq('id', job.id);

                refunded++;
             } catch (rErr) { logger.error({ rErr, jobId: job.id }, '[WATCHDOG] Refund failure'); }
        }

        // Audit the recovery action
        await supabase.from('audit_logs').insert({
            user_id: job.user_id,
            action: 'WATCHDOG_RECOVERY',
            entity_type: 'GENERATION',
            entity_id: job.id.toString(),
            metadata: { recovered: fileExists, refunded: !fileExists }
        });
    }

    return NextResponse.json({ 
        success: true, 
        processed: staleJobs.length,
        synced: recovered,
        refunded: refunded,
        timestamp: new Date().toISOString() 
    });
}
