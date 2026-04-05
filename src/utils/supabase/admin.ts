import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * 🛰️ SUPABASE POOLED ADMIN CLIENT
 * Singleton instance of the admin client to reduce connection overhead 
 * across concurrent serverless invocations and workers.
 */
let adminClient: any;

export async function createAdminClient() {
  if (adminClient) return adminClient;

  if (!supabaseUrl || !adminKey) {
    throw new Error('MISSING_ADMIN_CONFIG: Supabase URL or Service Role key is missing.');
  }

  adminClient = createClient(supabaseUrl, adminKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    },
    global: {
        headers: { 'x-my-custom-header': 'admin-agent' },
    },
    db: {
        schema: 'public',
    }
  });

  return adminClient;
}
