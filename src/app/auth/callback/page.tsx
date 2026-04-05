'use client';

import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { Suspense } from 'react';

/**
 * 🔐 CLIENT-SIDE OAUTH CALLBACK HANDLER
 *
 * This MUST be a client component. The PKCE code verifier is stored by the
 * browser client in a cookie. Only the browser (same context) can read it back
 * to complete the exchange. A server-side Route Handler cannot reliably access
 * client-set cookies across the OAuth redirect in all Next.js 15 scenarios.
 */
function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const exchanged = useRef(false); // Prevent double-exchange in StrictMode

  useEffect(() => {
    if (exchanged.current) return;
    exchanged.current = true;

    const code = searchParams.get('code');
    const next = searchParams.get('next') || '/dashboard';
    const error = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');

    // Handle OAuth provider errors (e.g. user denied access)
    if (error) {
      console.error('[AUTH_CALLBACK] Provider error:', error, errorDescription);
      router.replace(`/login?error=${encodeURIComponent(errorDescription || error)}`);
      return;
    }

    if (!code) {
      router.replace('/login?error=Invalid+authentication+link.');
      return;
    }

    const supabase = createClient();
    supabase.auth.exchangeCodeForSession(code).then(({ data, error: exchangeError }) => {
      if (exchangeError) {
        console.error('[AUTH_CALLBACK] Exchange failed:', exchangeError.message);
        router.replace(`/login?error=${encodeURIComponent('Authentication failed. Please try again.')}`);
        return;
      }

      if (data.session) {
        // 🔄 Fire-and-forget profile sync — never blocks the redirect
        fetch('/api/auth/sync-profile', { method: 'POST' }).catch(() => {
          // Non-fatal — profile sync failure must never break auth UX
        });

        // ✅ Redirect to intended destination
        router.replace(next.startsWith('/') ? next : '/dashboard');
      } else {
        router.replace('/login?error=No+session+returned.');
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex h-screen items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 border-4 border-zinc-200 border-t-zinc-900 rounded-full animate-spin" />
        <p className="text-sm font-semibold text-zinc-500 tracking-wide">Completing sign in…</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-white">
          <div className="h-10 w-10 border-4 border-zinc-200 border-t-zinc-900 rounded-full animate-spin" />
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
