import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/shared/Navbar';
import { GalleryGrid } from '@/components/gallery/GalleryGrid';

export default async function GalleryPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch credits for navbar singleton
  const { data: userData } = await supabase
    .from('users')
    .select('credit_balance')
    .eq('id', user.id)
    .single();

  const credits = userData?.credit_balance || 0;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-7xl mx-auto py-20 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-end gap-6 mb-16">
           <div>
             <h1 className="text-5xl font-black text-zinc-900 tracking-tighter leading-none mb-3">Creative Gallery</h1>
             <p className="text-zinc-500 font-medium text-lg leading-relaxed max-w-lg">
                Your portfolio of AI-generated product shots. High resolution, high fidelity, 100% unique to your brand.
             </p>
           </div>
           
           <div className="flex gap-3">
              <button className="bg-zinc-100 text-zinc-900 border border-zinc-200 px-6 py-3 rounded-2xl text-sm font-black hover:bg-white transition-all shadow-sm">
                 Export All
              </button>
           </div>
        </div>
        
        <GalleryGrid />
      </main>

      {/* Persistent Grid Pattern */}
      <div className="fixed inset-0 z-[-1] opacity-[0.03] pointer-events-none" 
           style={{backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px'}}>
      </div>
    </div>
  );
}
