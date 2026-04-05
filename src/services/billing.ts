import { createAdminClient } from '@/utils/supabase/admin';

export type TransactionType = 'PURCHASE' | 'CONSUMPTION' | 'REFUND';

export async function applyLedgerTransaction({
    userId,
    amount,
    type,
    idempotencyKey,
    metadata = {}
}: {
    userId: string;
    amount: number;
    type: TransactionType;
    idempotencyKey: string;
    metadata?: Record<string, any>;
}) {
    const admin = await createAdminClient();

    const { data, error } = await admin.rpc('apply_ledger_transaction', {
        p_user_id: userId,
        p_amount: amount,
        p_type: type,
        p_idempotency_key: idempotencyKey,
        p_metadata: metadata
    });

    if (error) {
        throw new Error(`Ledger Error: ${error.message}`);
    }

    return data as {
        success: boolean;
        transaction_id: string;
        previous_balance: number;
        new_balance: number;
    };
}
