import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { globalRateLimit } from './lib/rate-limit'

/**
 * 🛡️ ENTERPRISE SECURITY MIDDLEWARE (V8 - HIGH AVAILABILITY)
 * Rebuilt for Next.js 15:
 * 1. Global Rate Limiting (Upstash / Redis)
 * 2. Identity & Cookie Persistence (Strict SSR)
 * 3. CSP + Security Header Compliance
 * 4. Sub-second Auth Guarding
 */
export async function middleware(request: NextRequest) {
  // 1️⃣ ID-BASED RATE LIMITER (Global 10 requests / 10s per IP)
  const ip = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
  
  const limit = await globalRateLimit.limit(ip);
  if (!limit.success) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  let response = NextResponse.next({
    request,
  })

  // 2️⃣ INITIALIZE SUPABASE CLIENT
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet: { name: string; value: string; options: any }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // 3️⃣ STRICT SECURITY HEADERS
  const isDev = process.env.NODE_ENV === 'development';
  const cspHeader = `
    default-src 'self';
    script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.supabase.co https://js.stripe.com;
    style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
    img-src 'self' blob: data: https://*.supabase.co https://*.replicate.delivery https://*.googleusercontent.com https://*.fal.run;
    font-src 'self' https://fonts.gstatic.com;
    object-src 'none';
    connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://*.fal.run;
    frame-ancestors 'none';
    ${isDev ? '' : 'upgrade-insecure-requests;'}
  `.replace(/\s{2,}/g, ' ').trim();

  response.headers.set('Content-Security-Policy', cspHeader);
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // 4️⃣ PROTECTED ROUTE LOGIC
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute = 
    pathname.startsWith('/dashboard') || 
    pathname.startsWith('/gallery') || 
    pathname.startsWith('/api/generate') ||
    pathname.startsWith('/api/images');

  if (isProtectedRoute && !user) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Auth Required' }, { status: 401 });
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // 🚪 Redirect authenticated users from login/root to dashboard
  if (user && (pathname === '/' || pathname === '/login')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
