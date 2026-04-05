import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-zinc-900 selection:bg-black selection:text-white overflow-hidden">
      {/* Dynamic Background */}
      <div className="fixed inset-0 z-0 opacity-[0.03] pointer-events-none" 
           style={{backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px'}}>
      </div>

      {/* Nav */}
      <nav className="relative z-10 max-w-7xl mx-auto px-6 py-8 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-black text-white flex items-center justify-center rounded-xl font-black text-xl shadow-lg ring-4 ring-black/5">
            PS
          </div>
          <span className="font-extrabold text-2xl tracking-tighter">ProductShot AI</span>
        </div>
        <Link href="/login" className="px-6 py-2.5 bg-black text-white rounded-full font-bold text-sm hover:scale-105 active:scale-95 transition-all shadow-xl shadow-black/10">
          Sign In
        </Link>
      </nav>

      {/* Hero */}
      <main className="relative z-10 max-w-5xl mx-auto px-6 pt-24 pb-32 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-widest mb-10 animate-fade-in">
           <span className="text-amber-500 font-bold">New</span>
           Powered by Flux Pro 1.1
        </div>
        
        <h1 className="text-6xl md:text-8xl font-black tracking-tight leading-[0.9] mb-8">
           Professional <br />
           <span className="text-zinc-400">images in </span>
           seconds.
        </h1>
        
        <p className="text-xl md:text-2xl text-zinc-500 font-medium max-w-2xl mx-auto mb-12 leading-relaxed">
           Transform raw product photos into studio-quality marketing assets. Background removal, cinematic lighting, and 8K backgrounds included.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
           <Link href="/login" className="w-full sm:w-auto px-10 py-5 bg-black text-white rounded-2xl font-black text-lg hover:bg-zinc-800 hover:shadow-2xl hover:-translate-y-1 transition-all active:translate-y-0">
             Try For Free
           </Link>
           <Link href="#how-it-works" className="w-full sm:w-auto px-10 py-5 bg-white border border-zinc-200 text-zinc-900 rounded-2xl font-black text-lg hover:bg-zinc-50 transition-all">
             Watch Demo
           </Link>
        </div>

        {/* Studio Preview Visual Mockup */}
        <div className="mt-24 relative group">
           <div className="absolute -inset-4 bg-gradient-to-r from-zinc-200 via-zinc-100 to-zinc-200 rounded-[3rem] blur-2xl opacity-20 group-hover:opacity-40 transition-opacity duration-700"></div>
           <div className="relative bg-zinc-50 border border-zinc-200 rounded-[2.5rem] p-4 shadow-2xl overflow-hidden aspect-[16/10] max-w-4xl mx-auto">
                <div className="w-full h-full bg-white rounded-[2rem] border border-zinc-100 p-8 flex items-center justify-center relative overflow-hidden">
                   {/* Abstract representation of UI */}
                   <div className="absolute inset-0 bg-zinc-50 flex items-center justify-center text-zinc-200">
                       <svg className="w-32 h-32" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                       </svg>
                   </div>
                   
                   <div className="relative z-10 w-full flex justify-between h-full">
                       <div className="w-1/4 h-full border-r border-zinc-100 pr-6 space-y-4">
                           {[1,2,3,4].map(i => <div key={i} className="h-10 w-full bg-zinc-50 rounded-xl"></div>)}
                       </div>
                       <div className="flex-1 px-8 py-2 relative h-full">
                           <div className="w-full h-full bg-zinc-100 rounded-3xl animate-pulse"></div>
                           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-6 py-3 bg-white rounded-full shadow-2xl text-xs font-black uppercase tracking-widest border border-zinc-100">
                               Generating masterpiece...
                           </div>
                       </div>
                   </div>
                </div>
           </div>
        </div>
      </main>

      {/* Pricing Section */}
      <section className="py-32 bg-zinc-50/50 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
           <div className="text-center mb-20">
              <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-4">Simple, transparent pricing.</h2>
              <p className="text-zinc-500 font-medium">No subscriptions. Pay only for what you generate.</p>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {[
                { name: 'Starter', price: '19', credits: '10', desc: '10 professional shots' },
                { name: 'Pro', price: '49', credits: '50', desc: '50 professional shots', popular: true },
                { name: 'Agency', price: '149', credits: '200', desc: '200 professional shots' }
              ].map((plan) => (
                <div key={plan.name} className={`bg-white rounded-[2.5rem] p-10 border ${plan.popular ? 'border-zinc-900 shadow-2xl relative' : 'border-zinc-200'}`}>
                  {plan.popular && (
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black text-white text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest">
                         Most Popular
                      </div>
                  )}
                  <h3 className="text-xl font-black mb-1">{plan.name}</h3>
                  <p className="text-zinc-400 text-sm font-medium mb-8">{plan.desc}</p>
                  
                  <div className="mb-10">
                     <span className="text-5xl font-black">${plan.price}</span>
                     <span className="text-zinc-400 font-bold ml-2">USD</span>
                  </div>
                  
                  <Link href="/login" className={`w-full block text-center py-4 rounded-2xl font-black text-sm transition-all ${plan.popular ? 'bg-black text-white hover:bg-zinc-800' : 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200'}`}>
                     Get Started
                  </Link>
                </div>
              ))}
           </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-100 py-20 bg-zinc-50/50">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-10">
          <div className="flex items-center gap-3">
             <div className="h-8 w-8 bg-black text-white flex items-center justify-center rounded-lg font-black text-sm">PS</div>
             <span className="font-bold text-xl tracking-tighter">ProductShot AI</span>
          </div>
          <div className="flex gap-8 text-sm font-bold text-zinc-400">
            <Link href="#" className="hover:text-zinc-900 transition-colors">Twitter</Link>
            <Link href="#" className="hover:text-zinc-900 transition-colors">Privacy</Link>
            <Link href="#" className="hover:text-zinc-900 transition-colors">Terms</Link>
          </div>
          <p className="text-xs text-zinc-400 font-medium">© 2026 ProductShot AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
