import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { LoginForm } from '../../components/auth/LoginForm';
import { signRedirect } from '@/lib/auth-security';

export default async function LoginPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ error?: string; next?: string }> 
}) {
  const { error, next } = await searchParams;
  const signed = signRedirect(next || null);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    return redirect('/dashboard');
  }

  return (
    <div className="flex h-screen items-center justify-center bg-white relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none" 
           style={{backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px'}}>
      </div>
      
      <div className="relative z-10 w-full max-w-md p-10 bg-white border border-zinc-200 rounded-[2.5rem] shadow-2xl shadow-zinc-200/50">
        <div className="flex flex-col items-center mb-10">
          <div className="h-16 w-16 bg-black text-white flex items-center justify-center rounded-2xl font-black text-2xl mb-6 shadow-xl ring-8 ring-black/5">
            PS
          </div>
          <h1 className="text-3xl font-black text-center text-zinc-900 tracking-tight">Welcome Back</h1>
          <p className="text-zinc-500 mt-2 text-sm text-center font-medium">Continue to your creative studio</p>
        </div>
        
        <LoginForm error={error} next={next} signature={signed?.signature} />
        
        <p className="mt-10 text-center text-[10px] text-zinc-400 font-bold uppercase tracking-widest px-8 leading-loose">
          By signing in, you agree to our <span className="text-zinc-900">Terms of Service</span> and <span className="text-zinc-900">Privacy Policy</span>.
        </p>
      </div>
    </div>
  );
}
