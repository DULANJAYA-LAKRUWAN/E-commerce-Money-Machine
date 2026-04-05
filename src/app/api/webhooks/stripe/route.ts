import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { logger } from '@/lib/logger';

/**
 * 🛠️ DEBUG PAYMENT SIMULATOR (FREE DEV MODE)
 * Replaces Stripe for local development to provision credits.
 * Usage: POST /api/webhooks/stripe?credits=50
 */
export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const creditsString = searchParams.get('credits');
  
  if (!creditsString && process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Production Stripe required' }, { status: 403 });
  }

  const supabase = await createAdminClient();
  const { data: { user } } = await (await createAdminClient()).auth.getUser(); // Try to get user from session if called from UI

  // Since webhooks are usually headless, we use a manual "debug_user_id" if passed or fallback to first user in dev
  let userId = searchParams.get('userId');
  
  if (!userId) {
      const { data: users } = await supabase.from('users').select('id').limit(1).single();
      userId = users?.id;
  }

  const credits = parseInt(creditsString || '10');

  if (!userId) {
      return NextResponse.json({ error: 'No user found to credit.' }, { status: 400 });
  }

  const debugId = `debug_provision_${Date.now()}`;

  try {
    // 🛡️ ATOMIC PROVISIONING (Bypasses Stripe for Dev)
    const { data: credited, error: ledgerError } = await supabase.rpc('apply_ledger_transaction', {
        p_user_id: userId,
        p_amount: credits,
        p_type: 'PURCHASE',
        p_idempotency_key: debugId,
        p_metadata: { source: 'DEBUG_TOOL', reason: 'Free development credits' }
    });

    if (ledgerError) throw ledgerError;

    logger.info({ userId, amount: credits }, '[DEBUG_PAYMENT] Credits provisioned successfully');
    
    return NextResponse.json({ 
        success: true, 
        message: `${credits} free credits added to user ${userId}`,
        idempotencyKey: debugId 
    });

  } catch (err: any) {
    logger.error({ err: err.message }, '[DEBUG_PAYMENT_FATAL]');
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
