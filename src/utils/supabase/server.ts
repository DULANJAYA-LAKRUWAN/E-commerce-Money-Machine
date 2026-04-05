import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('MISSING_SUPABASE_CONFIG: Please set up your .env.local with NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  }

  return createServerClient(
    supabaseUrl!,
    supabaseKey!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: any }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              // 🛠️ DEVELOPMENT OVERRIDE: Ensure cookies work on http://localhost
              const devOptions = process.env.NODE_ENV === 'development' 
                ? { ...options, secure: false, sameSite: 'lax' as const }
                : options;
                
              cookieStore.set(name, value, devOptions)
            })
          } catch (error) {
            // This is expected if setAll is called from a Server Component
          }
        },
      },
    }
  )
}
