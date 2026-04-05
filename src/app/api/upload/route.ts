import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentUserId = user.id;

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Validate file type
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Only JPEG, PNG and WEBP are supported.' }, { status: 400 });
    }

    // Validate actual file buffer via Magic Bytes
    const header = buffer.toString('hex', 0, 4);
    let isValidMagicNumber = false;
    if (header.startsWith('89504e47')) isValidMagicNumber = true; // PNG
    if (header.startsWith('ffd8ffe0') || header.startsWith('ffd8ffe1') || header.startsWith('ffd8ffe2')) isValidMagicNumber = true; // JPEG
    if (header.startsWith('52494646') && buffer.toString('hex', 8, 12) === '57454250') isValidMagicNumber = true; // WEBP

    if (!isValidMagicNumber) {
      return NextResponse.json({ error: 'Invalid file content: Magic byte mismatch' }, { status: 400 });
    }

    // Upload to Supabase Storage
    const fileName = `${currentUserId}/${uuidv4()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const { data, error } = await supabase.storage
      .from('products')
      .upload(fileName, buffer, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error('Supabase upload error:', error);
      return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
    }

    // 4. Save path to DB (NOT the signed URL)
    // We store the static path to prevent expiration issues.
    // The UI will generate signed URLs on demand using a utility.
    const { data: product, error: dbError } = await supabase
      .from('products')
      .insert({
        user_id: currentUserId,
        name: file.name,
        original_image_url: data.path, // 👈 STORE PATH, NOT SIGNED URL
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database insertion error:', dbError);
      return NextResponse.json({ error: 'Failed to save product record' }, { status: 500 });
    }

    return NextResponse.json({ success: true, product });

  } catch (error) {
    console.error('Upload handler error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
