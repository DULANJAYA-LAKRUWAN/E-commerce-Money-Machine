import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // 🚪 GUEST BYPASS: Use a testing-specific ID if not logged in
    const testUserId = "00000000-0000-0000-0000-000000000000";
    const currentUserId = user?.id || testUserId;

    const { data, error } = await supabase
      .from('generations')
      .select('*')
      .eq('id', id)
      .eq('user_id', currentUserId)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Generation not found' }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
