import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { StudioWorkspace } from '@/components/studio/StudioWorkspace';
import { Navbar } from '@/components/shared/Navbar';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return redirect('/login');
  }

  // Note: Credits are now handled client-side via the hardened useUser hook in Navbar
  // for real-time accuracy across multiple tabs.

  return (
    <div className="min-h-screen bg-zinc-50/50">
      <Navbar />

      <main className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center md:text-left space-y-2">
           <h1 className="text-4xl font-black text-zinc-900 tracking-tighter">AI Product Studio</h1>
           <p className="text-zinc-500 text-lg font-medium opacity-80">Cinematic lighting and backgrounds for your products.</p>
        </div>
        
        <StudioWorkspace />
      </main>

      {/* Premium Texture Overlay */}
      <div className="fixed inset-0 z-[-1] opacity-[0.03] pointer-events-none" 
           style={{backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px'}}>
      </div>
    </div>
  );
}
