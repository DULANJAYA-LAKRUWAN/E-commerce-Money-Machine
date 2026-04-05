import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request: Request) { return handleAuth(request); }
export async function POST(request: Request) { return handleAuth(request); }

async function handleAuth(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const provider = searchParams.get('provider')
  const cookieStore = await cookies()

  // 🛠️ SHARED CLIENT OPTIONS FOR CONSISTENCY
  const supabaseOptions = {
    cookies: {
      getAll() { return cookieStore.getAll() },
      setAll(cookiesToSet: any[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch (error) { /* Ignore in server contexts */ }
      },
    },
  }

  // 1️⃣ HANDLE OAuth (Google/GitHub)
  if (provider === 'google' || provider === 'github') {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      supabaseOptions
    )

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: provider as any,
      options: { redirectTo: `${origin}/auth/callback` },
    })

    if (error) {
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`)
    }

    if (data.url) {
        // IMPORTANT: We must create a response and ENSURE cookies are set on IT
        const response = NextResponse.redirect(data.url)
        // Manually propagate cookies from the store to the response for Next.js 15 reliability
        cookieStore.getAll().forEach(cookie => {
            response.cookies.set(cookie.name, cookie.value)
        })
        return response
    }
  }

  // 2️⃣ HANDLE Email/Password
  if (request.method === 'POST') {
    const formData = await request.formData()
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const action = formData.get('action') as string

    if (email && password) {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        supabaseOptions
      )
      
      const { data, error } = action === 'signup' 
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`)
      }

      if (action === 'signup' && data.user && !data.session) {
        return NextResponse.redirect(`${origin}/login?error=Please check your email to confirm your account.`)
      }

      const response = NextResponse.redirect(`${origin}/dashboard`)
      cookieStore.getAll().forEach(cookie => response.cookies.set(cookie.name, cookie.value))
      return response
    }
  }

  return NextResponse.redirect(`${origin}/login?error=invalid-request`)
}
