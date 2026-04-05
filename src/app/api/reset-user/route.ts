import { createAdminClient } from '@/utils/supabase/admin';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const supabase = await createAdminClient();
        const email = 'dulanjaya19th@gmail.com';
        const newPassword = 'Password123!';
        
        const { data: { users } } = await supabase.auth.admin.listUsers();
        const user = users.find(u => u.email === email);
        
        if (!user) return NextResponse.json({ error: 'User not found' });
        
        const { error } = await supabase.auth.admin.updateUserById(user.id, {
            password: newPassword,
            email_confirm: true
        });
        
        if (error) throw error;
        
        return NextResponse.json({ success: true, email, newPassword });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
