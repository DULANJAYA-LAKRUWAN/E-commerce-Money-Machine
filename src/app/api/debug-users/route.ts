import { createAdminClient } from '@/utils/supabase/admin';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const supabase = await createAdminClient();
        const { data: { users }, error } = await supabase.auth.admin.listUsers();
        
        if (error) throw error;
        
        return NextResponse.json({
            count: users.length,
            users: users.map(u => ({
                email: u.email,
                confirmed: !!u.email_confirmed_at,
                last_login: u.last_sign_in_at,
                provider: u.app_metadata?.provider,
                created_at: u.created_at
            }))
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
