'use client';

import { useState, useEffect } from 'react';
import { signIn, signUp } from '@/app/auth/actions';
import { createClient } from '@/utils/supabase/client';

export function LoginForm({ error: initialError, next, signature }: { error?: string, next?: string, signature?: string }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | undefined>(initialError);

  // Sync initial error to local state
  useEffect(() => {
    if (initialError) {
      setLocalError(initialError);
      setLoading(false);
    }
  }, [initialError]);

  // Handle URL cleaning on FIRST interaction or after a delay
  useEffect(() => {
    if (initialError) {
      const timeout = setTimeout(() => {
        const url = new URL(window.location.href);
        url.searchParams.delete('error');
        window.history.replaceState({}, '', url.toString());
      }, 1000);
      return () => clearTimeout(timeout);
    }
  }, [initialError]);

  const handleOAuth = async (provider: 'google' | 'github') => {
    try {
      setLoading(true);
      setLocalError(undefined);
      const supabase = createClient();
      const origin = window.location.origin;
      const callbackUrl = new URL(`${origin}/auth/callback`);
      if (next) callbackUrl.searchParams.set('next', next);

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (error) {
        setLocalError(error.message);
        setLoading(false);
      }
      // On success, the browser is redirected by Supabase automatically
    } catch (e: any) {
      setLocalError(e?.message || 'OAuth sign-in failed.');
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setMode(prev => prev === 'signin' ? 'signup' : 'signin');
    setLocalError(undefined);
  };

  return (
    <div key={mode} className="space-y-8 animate-in fade-in duration-700">
      {localError && (
          <div className="p-4 bg-red-50 text-red-700 border border-red-100 rounded-2xl text-xs font-bold text-center animate-in slide-in-from-top-2 duration-300">
            {localError}
          </div>
      )}

      <form 
        action={mode === 'signin' ? signIn : signUp} 
        onSubmit={(e) => {
            if (loading) {
                e.preventDefault();
                return;
            }
            setLoading(true);
            setLocalError(undefined);

            // 🛡️ Safety fallback: If redirection doesn't happen within 10s, 
            // allow user to try again (e.g. if network timed out silently)
            setTimeout(() => setLoading(false), 10000);
        }}
      >
        <input type="hidden" name="next" value={next || ''} />
        <input type="hidden" name="next_sig" value={signature || ''} />
        
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-1">Email Address</label>
            <input 
              type="email" 
              name="email" 
              required
              className="w-full px-5 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-black transition-all"
              placeholder="name@company.com"
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-1">Password</label>
            <input 
              type="password" 
              name="password" 
              required
              className="w-full px-5 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-black transition-all"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-black text-white rounded-2xl font-black text-sm hover:bg-zinc-800 hover:shadow-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="h-4 w-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                Processing...
              </span>
            ) : (
                mode === 'signin' ? 'Sign In' : 'Create Account'
            )}
          </button>
        </div>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-zinc-100"></div>
        </div>
        <div className="relative flex justify-center text-[10px] font-black uppercase tracking-widest">
          <span className="bg-white px-4 text-zinc-400">Or continue with</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button 
          type="button"
          disabled={loading}
          onClick={() => handleOAuth('google')}
          className="w-full py-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm flex items-center justify-center hover:bg-zinc-50 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
        >
            <svg className="w-5 h-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
        </button>
        <button 
           type="button"
           disabled={loading}
           onClick={() => handleOAuth('github')}
           className="w-full py-3.5 bg-zinc-900 border border-zinc-800 rounded-xl shadow-lg flex items-center justify-center hover:bg-black transition-all active:scale-95 text-white cursor-pointer disabled:opacity-50"
        >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
            </svg>
        </button>
      </div>

      <div className="pt-4 text-center">
          <p className="text-sm font-medium text-zinc-500">
              {mode === 'signin' ? "Don't have an account?" : "Already have an account?"}
              <button 
                type="button"
                onClick={toggleMode}
                className="ml-2 font-black text-zinc-900 border-b-2 border-zinc-100 hover:border-zinc-900 transition-all"
              >
                  {mode === 'signin' ? "Sign Up Free" : "Sign In"}
              </button>
          </p>
      </div>
    </div>
  );
}
