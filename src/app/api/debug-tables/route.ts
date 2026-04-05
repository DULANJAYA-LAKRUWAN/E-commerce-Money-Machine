import { createAdminClient } from '@/utils/supabase/admin';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const supabase = await createAdminClient();
        
        // Comprehensive Infrastructure Audit
        const tables = ['users', 'credit_ledger', 'generations', 'products', 'images'];
        const results: any = {};
        
        for (const table of tables) {
            const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
            results[table] = error ? `ERROR: ${error.message} (Code: ${error.code})` : `CONNECTED (Count: ${count})`;
        }
        
        return NextResponse.json(results);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
