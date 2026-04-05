'use client';

import { useState, useEffect } from 'react';
import { ImageUploader } from './ImageUploader';
import { TemplateList } from './TemplateList';
import { useGenerationStatus } from '@/hooks/useGenerationStatus';
import { TemplateId } from '@/lib/ai/prompts/templates';

export function StudioWorkspace() {
  const [product, setProduct] = useState<any>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('white-studio');
  const [customPrompt, setCustomPrompt] = useState('');
  const [generationHash, setGenerationHash] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isGenerating) {
      if (resultUrl) setProgress(100);
      return;
    }
    const interval = setInterval(() => {
      setProgress(p => {
        if (p < 50) return p + Math.random() * 8;
        if (p < 85) return p + Math.random() * 3;
        if (p < 95) return p + Math.random() * 0.5;
        return p; // Cap at 95 — only jumps to 100 on COMPLETED
      });
    }, 800);
    return () => clearInterval(interval);
  }, [isGenerating, resultUrl]);

  const { status, resultUrl: genResultUrl, error: genError } = useGenerationStatus({
    generationId: generationHash, // Pass the hash, NOT the UUID
    onSuccess: (url) => {
      setResultUrl(url);
      setIsGenerating(false);
      setProgress(100);
    },
    onError: (err) => {
      setIsGenerating(false);
      setError(err);
    }
  });

  // ✅ SAFETY NET: Always stop spinner when status resolves
  // This fires even if onSuccess/onError fails (e.g. signed URL creation error)
  useEffect(() => {
    if (status === 'COMPLETED') {
      setIsGenerating(false);
      setProgress(100);
      // Use whichever URL we have
      if (genResultUrl) setResultUrl(genResultUrl);
    } else if (status === 'FAILED') {
      setIsGenerating(false);
      setProgress(0);
      if (!error) setError(genError || 'Generation failed. Please try again.');
    }
  }, [status, genResultUrl, genError]);

  const handleStartGeneration = async () => {
    if (!product) return;

    setIsGenerating(true);
    setError(null);
    setGenerationHash(null);
    setResultUrl(null);
    setProgress(0);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          templateId: selectedTemplate,
          customPrompt: selectedTemplate === 'custom' ? customPrompt : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to start generation');
      }

      // ✅ CRITICAL FIX: Use the hash for status polling, NOT the UUID
      setGenerationHash(data.hash);
    } catch (err: any) {
      setError(err.message);
      setIsGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
      {/* Studio Sidebar (Left) */}
      <div className="md:col-span-1 space-y-6">
        <ImageUploader 
            onUploadSuccess={(p) => { setProduct(p); setError(null); }} 
            onUploadError={(e) => setError(e)} 
        />
        
        <TemplateList 
            selectedTemplate={selectedTemplate} 
            onSelectTemplate={setSelectedTemplate}
            customPrompt={customPrompt}
            onCustomPromptChange={setCustomPrompt}
            disabled={isGenerating}
        />

        <button 
          onClick={handleStartGeneration}
          disabled={!product || isGenerating || (selectedTemplate === 'custom' && !customPrompt.trim())}
          className={`
            w-full py-4 rounded-xl font-bold text-sm shadow-lg transition-all duration-300
            ${(!product || isGenerating || (selectedTemplate === 'custom' && !customPrompt.trim()))
               ? 'bg-zinc-200 text-zinc-500 cursor-not-allowed shadow-none' 
               : 'bg-black text-white hover:bg-zinc-800 hover:scale-[1.02] active:scale-[0.98]'
            }
            flex items-center justify-center gap-2
          `}
        >
          {isGenerating ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/20 border-t-white"></div>
              {status === 'PROCESSING' ? 'AI is Working...' : 'Starting Job...'}
            </>
          ) : (
            'Generate Magic Shot (1 Credit)'
          )}
        </button>

        {error && (
            <p className="text-red-500 text-xs text-center font-medium px-4">{error}</p>
        )}
      </div>

      {/* Output Display (Right) */}
      <div className="md:col-span-2">
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-8 min-h-[600px] flex flex-col items-center justify-center relative overflow-hidden group">
          
          {/* Default State */}
          {!isGenerating && !resultUrl && !error && (
            <div className="text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="h-20 w-20 bg-zinc-50 rounded-full flex items-center justify-center mx-auto text-zinc-300 border border-zinc-100 mb-8 relative">
                    <div className="absolute inset-0 bg-zinc-200/20 rounded-full animate-ping"></div>
                    <svg className="w-10 h-10 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                </div>
                <h3 className="text-2xl font-black text-zinc-900 tracking-tight">Product Canvas</h3>
                <p className="text-zinc-500 text-sm max-w-xs mx-auto leading-relaxed font-medium">
                    Select a style template on the left and see the magic happen in high fidelity.
                </p>
                <div className="flex items-center justify-center gap-4 pt-4">
                   <div className="flex -space-x-2">
                       {[1,2,3].map(i => <div key={i} className="h-8 w-8 rounded-full border-2 border-white bg-zinc-100"></div>)}
                   </div>
                   <span className="text-[10px] uppercase font-black text-zinc-400 tracking-widest">Trusted by 500+ sellers</span>
                </div>
            </div>
          )}

          {/* Processing State */}
          {isGenerating && !resultUrl && (
            <div className="flex flex-col items-center justify-center space-y-10 animate-in fade-in duration-500 relative z-10 text-center">
                <div className="relative h-40 w-40 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/5 rounded-full animate-ping duration-[3000ms]"></div>
                    <div className="absolute inset-8 bg-zinc-900 border-4 border-white text-white rounded-3xl flex items-center justify-center shadow-2xl animate-pulse">
                        <svg className="w-12 h-12 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                    </div>
                </div>
                <div className="space-y-3">
                    <h3 className="text-3xl font-black text-zinc-900 tracking-tight">
                        {status === 'PROCESSING' ? 'Elevating Textures' : 'Consulting AI'}
                    </h3>
                    <p className="text-zinc-400 text-sm font-bold uppercase tracking-widest animate-pulse">Crafting high-fidelity shadows...</p>
                </div>
                
                <div className="w-64 h-2 bg-zinc-100 rounded-full overflow-hidden relative">
                    <div 
                      className="h-full bg-black transition-all duration-500 ease-out absolute left-0 top-0" 
                      style={{ width: `${Math.min(99, progress)}%` }}
                    ></div>
                </div>
                <div className="text-zinc-500 text-xs font-extrabold tracking-widest">{Math.floor(Math.min(99, progress))}%</div>
            </div>
          )}

          {/* Result State */}
          {resultUrl && (
            <div className="w-full h-full relative animate-in zoom-in-95 duration-500">
               <div className="absolute top-4 right-4 flex gap-2 z-20">
                  <a href={resultUrl} download target="_blank" className="p-2.5 bg-white/90 backdrop-blur-sm rounded-full shadow-lg text-black hover:bg-white transition-all">
                     <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                     </svg>
                  </a>
                  <button onClick={() => { setGenerationHash(null); setResultUrl(null); setIsGenerating(false); }} className="p-2.5 bg-white/90 backdrop-blur-sm rounded-full shadow-lg text-red-600 hover:bg-white transition-all">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                  </button>
               </div>
               <img src={resultUrl ?? genResultUrl ?? ''} alt="AI Generated Product Shot" className="w-full h-full object-contain rounded-lg" />
            </div>
          )}

          {/* Grid/Premium texture in background */}
          <div className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none" 
               style={{backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '30px 30px'}}>
          </div>
        </div>
      </div>
    </div>
  );
}
