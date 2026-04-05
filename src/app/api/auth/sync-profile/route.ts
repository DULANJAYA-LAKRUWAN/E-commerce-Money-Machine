import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { ensureUnifiedProfile } from '@/lib/identity-service';
import { logAuthEvent } from '@/lib/auth-security';

/**
 * POST /api/auth/sync-profile
 *
 * Called by the client-side /auth/callback page after a successful
 * OAuth code exchange. Syncs the user profile and logs the auth event.
 * This is fire-and-forget from the client perspective.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await ensureUnifiedProfile(user.id, {
      email: user.email!,
      full_name: user.user_metadata?.full_name || user.user_metadata?.name || user.email!.split('@')[0],
      avatar_url: user.user_metadata?.avatar_url,
      provider: user.app_metadata?.provider || 'oauth',
    });

    // Fire-and-forget auth event logging
    logAuthEvent({
      event_type: 'LOGIN_SUCCESS',
      user_id: user.id,
      email: user.email,
      metadata: { provider: user.app_metadata?.provider || 'oauth', source: 'oauth_callback' },
      context: {
        ip: request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1',
        ua: request.headers.get('user-agent') || 'unknown',
        accept: request.headers.get('accept-language') || 'en',
        referer: request.headers.get('referer') || '',
        origin: new URL(request.url).origin,
      },
    }).catch(err => console.error('[SYNC_PROFILE] Log error (non-fatal):', err));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[SYNC_PROFILE] Error:', err);
    // Always return 200 — profile sync failure must never break auth
    return NextResponse.json({ ok: true, warning: 'profile_sync_failed' });
  }
}
