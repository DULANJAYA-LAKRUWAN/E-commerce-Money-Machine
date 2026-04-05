import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request, context: { params: Promise<{ hash: string }> }) {
    const params = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const admin = await createAdminClient();
    const { data, error } = await admin.from('generations')
        .select('status, result_image_url, error_message, user_id')
        .eq('generation_hash', params.hash)
        .maybeSingle();

    if (!data || data.user_id !== user.id) {
        return NextResponse.json({ status: null });
    }
    
    // Proactively sign the URL securely on the server if generation is finished
    let resultUrl = null;
    if (data.status === 'COMPLETED' && data.result_image_url) {
        // Try signed URL first (preferred)
        const { data: signedData } = await admin.storage
             .from('generations')
             .createSignedUrl(data.result_image_url, 3600);
             
        if (signedData?.signedUrl) {
            resultUrl = signedData.signedUrl;
        } else {
            // Fallback: try public URL
            const { data: publicData } = admin.storage
                .from('generations')
                .getPublicUrl(data.result_image_url);
            resultUrl = publicData?.publicUrl || null;
        }
    }

    return NextResponse.json({
         status: data.status,
         resultUrl: resultUrl,
         rawPath: data.result_image_url, // Always return raw path as last resort
         error: data.error_message
    });
}
