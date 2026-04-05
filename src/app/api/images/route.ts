import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('images')
        .select(`
            *,
            generations (
                prompt_template
            )
        `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return NextResponse.json({ error: 'Failed to fetch images' }, { status: 500 });
    }

    // Resolve paths to signed URLs
    // Note: createSignedUrls is batch-optimized
    const paths = data.map(img => img.image_url);
    const { data: signedData, error: signedError } = await supabase.storage
      .from('generations')
      .createSignedUrls(paths, 60 * 60); // 1 hour expiry is plenty for a gallery view

    if (signedError) {
        return NextResponse.json({ error: 'Failed to sign URLs: ' + signedError.message }, { status: 500 });
    }

    // Map signed URLs back to image objects
    const resolvedImages = data.map((img, index) => ({
        ...img,
        image_url: signedData[index]?.signedUrl || null
    }));

    return NextResponse.json(resolvedImages);
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
  
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
  
      const { searchParams } = new URL(request.url);
      const id = searchParams.get('id');
  
      if (!id) {
        return NextResponse.json({ error: 'ID required' }, { status: 400 });
      }
  
      const { error } = await supabase
        .from('images')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
  
      if (error) {
        return NextResponse.json({ error: 'Failed to delete image' }, { status: 500 });
      }
  
      return NextResponse.json({ success: true });
    } catch (error) {
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
  }
