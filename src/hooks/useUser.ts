'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '../utils/supabase/client';
import { User } from '@supabase/supabase-js';
import { AUTH_BROADCAST_CHANNEL } from '@/lib/identity-service';

export type UserStatus = 'LOADING' | 'AUTHENTICATED' | 'UNAUTHENTICATED' | 'ERROR';

/**
 * 🛰️ HARDENED USER HOOK (V4)
 * Features real-time state synchronization across all browser tabs.
 */
export function useUser() {
    const [user, setUser] = useState<User | null>(null);
    const [status, setStatus] = useState<UserStatus>('LOADING');
    const [credits, setCredits] = useState<number>(0);

    const refreshSession = useCallback(async () => {
        const supabase = createClient();
        const { data: { user: supabaseUser }, error } = await supabase.auth.getUser();

        if (error || !supabaseUser) {
            setUser(null);
            setCredits(0);
            setStatus('UNAUTHENTICATED');
            return null;
        }

        // Fetch credits from the hardened user record
        const { data: userData } = await supabase
            .from('users')
            .select('credit_balance')
            .eq('id', supabaseUser.id)
            .single();

        setUser(supabaseUser);
        setCredits(userData?.credit_balance || 0);
        setStatus('AUTHENTICATED');
        return supabaseUser;
    }, []);

    useEffect(() => {
        refreshSession();

        // 🛡️ SYNC ACROSS TABS
        const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
        channel.onmessage = (event) => {
            if (event.data.type === 'AUTH_LOGOUT') {
                setUser(null);
                setStatus('UNAUTHENTICATED');
                setCredits(0);
            } else if (event.data.type === 'AUTH_REFRESH') {
                refreshSession();
            }
        };

        // 🛡️ SUPABASE REALTIME (Credits/Profile sync)
        const supabase = createClient();
        const authSubscription = supabase.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_IN') {
                refreshSession();
                channel.postMessage({ type: 'AUTH_REFRESH' });
            } else if (event === 'SIGNED_OUT') {
                setUser(null);
                setStatus('UNAUTHENTICATED');
                setCredits(0);
                channel.postMessage({ type: 'AUTH_LOGOUT' });
            }
        });

        return () => {
            authSubscription.data.subscription.unsubscribe();
            channel.close();
        };
    }, [refreshSession]);

    return { user, status, credits, refresh: refreshSession };
}
