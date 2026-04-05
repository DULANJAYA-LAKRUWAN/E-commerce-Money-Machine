'use server';

import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { unstable_after as after } from 'next/server';
import { ensureUnifiedProfile } from '@/lib/identity-service';
import { 
  isRedirectSafe, 
  logAuthEvent, 
  UnifiedContext,
  mapAuthError 
} from '@/lib/auth-security';
import { checkRateLimit } from '@/lib/auth-security';

/**
 * 🛡️ NEXT.js 15 SYNCHRONOUS CONTEXT CAPTURE
 * Must be called at the very beginning of the action to ensure
 * headers are available for background 'after' tasks.
 */
async function captureContext(): Promise<UnifiedContext> {
    const list = await headers();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const host = list.get('host');
    const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
    
    return {
        ip: list.get('x-real-ip') || list.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1',
        ua: list.get('user-agent') || 'unknown',
        accept: list.get('accept-language') || 'en',
        referer: list.get('referer') || '',
        origin: `${protocol}://${host || new URL(siteUrl).host}`
    };
}

/**
 * 🏢 UNIFIED SIGN IN
 */
export async function signIn(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const nextRedirect = formData.get('next') as string;
  const signature = formData.get('next_sig') as string;
  const context = await captureContext();

  try {
    const supabase = await createClient();
    
    // Rate limit check
    const limit = await checkRateLimit(context.ip, 30, 60);
    if (!limit.allowed) throw new Error('Too many attempts. Please wait 60 seconds.');

    const { data: { user }, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) throw error;

    if (user) {
        // Sync profile synchronously to guarantee consistency for the dashboard
        await ensureUnifiedProfile(user.id, { 
            email: user.email!, 
            full_name: user.user_metadata?.full_name || 'User', 
            provider: 'email' 
        });
    }

    after(async () => {
      await logAuthEvent({ event_type: 'LOGIN_SUCCESS', email, context });
    });
    
    return redirect(isRedirectSafe(nextRedirect, context, signature));
  } catch (e: any) {
    if (e.message && e.message.includes('NEXT_REDIRECT')) throw e;
    
    const errorParams = new URLSearchParams();
    errorParams.set('error', mapAuthError(e));
    if (nextRedirect) errorParams.set('next', nextRedirect);
    if (signature) errorParams.set('next_sig', signature);
    
    return redirect(`/login?${errorParams.toString()}`);
  }
}

/**
 * 🏢 UNIFIED SIGN UP
 */
export async function signUp(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const context = await captureContext();

  try {
    const supabase = await createClient();
    
    const limit = await checkRateLimit(context.ip, 5, 3600); // Strict signup limit
    if (!limit.allowed) throw new Error('Registration limit reached. Try again in an hour.');

    const { data: { user }, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: email.split('@')[0], provider: 'email' } }
    });

    if (error) throw error;

    if (user) {
        await ensureUnifiedProfile(user.id, { 
            email: user.email!, 
            full_name: user.user_metadata?.full_name || 'User', 
            provider: 'email' 
        });
    }

    after(async () => {
      await logAuthEvent({ event_type: 'SIGNUP', email, context });
    });

    return redirect('/login?error=Please check your email to confirm your account.');
  } catch (e: any) {
    if (e.message && e.message.includes('NEXT_REDIRECT')) throw e;
    return redirect(`/login?error=${encodeURIComponent(mapAuthError(e))}`);
  }
}

/**
 * 🏢 UNIFIED LOGOUT
 */
export async function signOut() {
  const context = await captureContext();
  const supabase = await createClient();
  
  after(async () => {
    await logAuthEvent({ event_type: 'LOGOUT', context });
  });

  await supabase.auth.signOut();
  return redirect('/login');
}

