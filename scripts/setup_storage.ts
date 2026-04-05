import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function setupStorage() {
  console.log('🚀 Initializing Supabase Storage Buckets...');

  const buckets = ['products', 'generations'];

  for (const bucketName of buckets) {
    const { data: bucket, error: getError } = await supabase.storage.getBucket(bucketName);

    if (getError && getError.message.includes('not found')) {
      console.log(`📦 Creating bucket: ${bucketName}...`);
      const { error: createError } = await supabase.storage.createBucket(bucketName, {
        public: false,
        fileSizeLimit: 10485760, // 10MB
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp']
      });

      if (createError) {
        console.error(`❌ Failed to create bucket ${bucketName}:`, createError.message);
      } else {
        console.log(`✅ Bucket ${bucketName} created successfully.`);
      }
    } else if (getError) {
      console.error(`❌ Error checking bucket ${bucketName}:`, getError.message);
    } else {
      console.log(`✅ Bucket ${bucketName} already exists.`);
    }
  }

  console.log('✨ Storage setup complete.');
}

setupStorage().catch(console.error);
