'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CreditModal } from '../studio/CreditModal';
import { signOut } from '@/app/auth/actions';
import { useUser } from '@/hooks/useUser';

export function Navbar() {
  const { user, credits, status } = useUser();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSignoutLoading, setIsSignoutLoading] = useState(false);

  const handleSignout = async () => {
    if (isSignoutLoading) return;
    setIsSignoutLoading(true);
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    } finally {
      setIsSignoutLoading(false);
    }
  };

  if (status === 'LOADING') return (
    <nav className="h-16 border-b border-zinc-100 bg-white/50 animate-pulse" />
  );

  return (
    <>
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-200/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-3 group transition-transform active:scale-95">
                <div className="h-10 w-10 bg-black text-white flex items-center justify-center rounded-xl font-black text-lg shadow-xl shadow-black/10 group-hover:rotate-3 transition-all">
                  PS
                </div>
                <span className="font-black text-xl tracking-tighter text-zinc-900 hidden sm:block">ProductShot AI</span>
              </Link>
              <div className="hidden md:flex items-center space-x-1">
                <Link href="/dashboard" className="px-4 py-2 hover:bg-zinc-100/80 text-zinc-900 rounded-xl text-sm font-bold transition-all">
                  Studio
                </Link>
                <Link href="/gallery" className="px-4 py-2 text-zinc-500 hover:text-zinc-900 rounded-xl text-sm font-bold transition-all">
                  Gallery
                </Link>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setIsModalOpen(true)}
                className="group relative"
              >
                <div className="bg-zinc-100/50 hover:bg-zinc-200/50 px-4 py-2 rounded-xl border border-zinc-200/50 flex items-center gap-2.5 shadow-sm text-sm font-black text-zinc-900 transition-all active:scale-95">
                   <span className="text-amber-500 drop-shadow-sm">✨</span>
                   {credits} <span className="opacity-40">/</span> {credits === 1 ? 'Credit' : 'Credits'}
                </div>
              </button>
              
              <div className="h-8 w-px bg-zinc-200 mx-1 hidden sm:block" />

              <div className="flex items-center gap-4">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 hidden lg:block max-w-[120px] truncate">
                    {user?.email}
                  </span>
                  <button 
                    onClick={handleSignout}
                    disabled={isSignoutLoading}
                    className="h-10 px-4 rounded-xl border border-zinc-200 bg-white shadow-sm hover:bg-red-50 hover:text-red-600 hover:border-red-100 flex items-center justify-center font-black text-xs transition-all active:scale-95 disabled:opacity-50"
                  >
                      {isSignoutLoading ? '...' : 'Exit'}
                  </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <CreditModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
}
