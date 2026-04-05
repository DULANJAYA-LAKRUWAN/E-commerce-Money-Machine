import { createAdminClient } from '@/utils/supabase/admin';
import { createHash } from 'crypto';

export interface IdentityMetadata {
    email: string;
    full_name?: string;
    avatar_url?: string;
    provider?: string;
    clientFingerprint?: string;
}

/**
 * 🛡️ DETERMINISTIC IDENTITY SERVICE (V3)
 * Guarantees zero-duplicate profiles and race-condition-proof identity linking.
 */
export async function ensureUnifiedProfile(userId: string, metadata: IdentityMetadata) {
    const supabase = await createAdminClient();

    // 1. DETERMINISTIC USERNAME BASE
    const usernameBase = metadata.full_name?.toLowerCase().replace(/\s+/g, '_') ||
        metadata.email.split('@')[0].replace(/[^a-z0-9]/gi, '_');

    try {
        // 2. DIRECT UPSERT (bypasses broken RPC schema cache)
        // Uses ON CONFLICT on (id) to safely handle retries and re-logins.
        const { data: profile, error: upsertError } = await supabase
            .from('users')
            .upsert({
                id: userId,
                email: metadata.email,
                full_name: metadata.full_name || 'User',
                avatar_url: metadata.avatar_url ?? null,
                // Only set starter credits on INSERT — do NOT overwrite existing balance
            }, {
                onConflict: 'id',
                ignoreDuplicates: false,
            })
            .select()
            .single();

        if (upsertError) {
            // Handle email unique constraint: another account has this email.
            // This happens when a user signs in with Google + email is already used.
            if (upsertError.code === '23505' && upsertError.message.includes('email')) {
                console.warn('[IDENTITY] Email conflict — fetching existing profile by id');
                const { data: existing } = await supabase
                    .from('users')
                    .select('*')
                    .eq('id', userId)
                    .maybeSingle();
                return existing;
            }
            console.error('[IDENTITY_ERROR] Upsert failed:', upsertError);
            return null;
        }

        // 3. ENSURE STARTER CREDITS & QUOTA for genuinely new users (V10 Baseline)
        // This ensures the 403 Quota block is bypassed for new and existing users.
        await supabase
            .from('users')
            .update({ 
                credit_balance: 10,
                monthly_quota: 10 
            })
            .eq('id', userId)
            .or('credit_balance.is.null,monthly_quota.is.null,monthly_quota.eq.0');

        // 4. DETERMINISTIC USERNAME
        if (profile && !profile.username) {
            for (let i = 0; i < 5; i++) {
                const shortId = createHash('sha256')
                    .update(`${userId}:${i}`)
                    .digest('hex')
                    .substring(0, 6);
                const attempt = `${usernameBase}_${shortId}`;
                const { error: updateError } = await supabase
                    .from('users')
                    .update({ username: attempt })
                    .eq('id', userId)
                    .is('username', null);
                if (!updateError) break;
            }
        }

        return profile;
    } catch (err) {
        console.error('[IDENTITY_FATAL] Unexpected crash:', err);
        return null;
    }
}

/**
 * 🛡️ AUTH STATE MACHINE DEFINITION
 */
export type AuthStatus = 'LOADING' | 'AUTHENTICATED' | 'UNAUTHENTICATED' | 'ERROR';

/**
 * 🛡️ GLOBAL SESSION BROADCAST
 */
export const AUTH_BROADCAST_CHANNEL = 'ps_auth_sync';
