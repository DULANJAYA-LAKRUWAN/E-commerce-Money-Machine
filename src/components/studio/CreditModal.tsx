'use client';

import { useState } from 'react';

const PACKAGES = [
  { id: 'starter', credits: 10, amount: 19, label: 'Starter', description: 'Perfect for a single product set.' },
  { id: 'pro', credits: 50, amount: 49, label: 'Pro', description: 'Best for small Shopify stores.', popular: true },
  { id: 'agency', credits: 200, amount: 149, label: 'Agency', description: 'For batch processing large catalogs.' },
];

export function CreditModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [loading, setLoading] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePurchase = async (pkg: typeof PACKAGES[0]) => {
    setLoading(pkg.id);
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: pkg.amount,
          credits: pkg.credits,
        }),
      });

      const data = await response.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || 'Failed to start checkout');
      }
    } catch (err) {
      console.error(err);
      alert('Something went wrong');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center px-8 py-6 border-b border-zinc-100">
          <div>
            <h2 className="text-2xl font-bold text-zinc-900 leading-tight">Top Up Credits</h2>
            <p className="text-zinc-500 text-sm mt-1">Unlock professional AI photography for your products.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-full text-zinc-400 hover:text-zinc-900 transition-all">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-6 bg-zinc-50/50">
          {PACKAGES.map((pkg) => (
            <div 
              key={pkg.id} 
              className={`
                relative bg-white rounded-2xl p-6 border flex flex-col transition-all duration-300
                ${pkg.popular ? 'border-zinc-900 shadow-xl scale-105 ring-1 ring-zinc-900/5' : 'border-zinc-200 hover:border-zinc-400 shadow-sm'}
              `}
            >
              {pkg.popular && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-zinc-900 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full shadow-lg">
                   Most Popular
                </div>
              )}
              
              <div className="mb-4">
                <h3 className="font-bold text-lg text-zinc-900">{pkg.label}</h3>
                <p className="text-zinc-400 text-xs mt-1 min-h-[32px]">{pkg.description}</p>
              </div>

              <div className="mb-8">
                <span className="text-4xl font-black text-zinc-900">${pkg.amount}</span>
                <span className="text-zinc-500 text-sm ml-1 font-medium">/{pkg.credits} credits</span>
                <p className="text-[10px] text-zinc-400 mt-1 uppercase font-bold tracking-tight">~ ${(pkg.amount/pkg.credits).toFixed(2)} per shot</p>
              </div>

              <button 
                onClick={() => handlePurchase(pkg)}
                disabled={loading !== null}
                className={`
                  w-full py-3 rounded-xl font-bold text-sm transition-all duration-300
                  ${pkg.popular 
                     ? 'bg-zinc-900 text-white hover:bg-black hover:shadow-lg active:scale-[0.98]' 
                     : 'bg-white border border-zinc-200 text-zinc-900 hover:border-zinc-900 hover:bg-zinc-50 active:scale-[0.98]'
                  }
                  ${loading === pkg.id ? 'opacity-50 cursor-not-allowed' : ''}
                  flex items-center justify-center gap-2
                `}
              >
                {loading === pkg.id ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/20 border-t-white"></div>
                ) : 'Select Package'}
              </button>
              
              <ul className="mt-6 space-y-2">
                 {['Fast generation', 'Professional lighting', 'Background removal', 'Commercial rights'].map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-xs text-zinc-600">
                        <svg className="w-4 h-4 text-zinc-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                        </svg>
                        {feature}
                    </li>
                 ))}
              </ul>
            </div>
          ))}
        </div>
        
        <div className="p-6 bg-white border-t border-zinc-100 flex items-center justify-center gap-4 text-xs font-medium text-zinc-400">
          <div className="flex items-center gap-1">
             <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
             Safe & Secure with Stripe
          </div>
          <div className="h-1 w-1 bg-zinc-200 rounded-full"></div>
          <div>Instant credit top-up</div>
          <div className="h-1 w-1 bg-zinc-200 rounded-full"></div>
          <div>No hidden fees</div>
        </div>
      </div>
    </div>
  );
}
