'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/utils/supabase/client';

export function GalleryGrid() {
  const [images, setImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchImages = async () => {
    try {
      const response = await fetch('/api/images');
      const data = await response.json();
      setImages(data);
    } catch (error) {
      console.error('Failed to fetch gallery:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this creation?')) return;
    
    try {
      const response = await fetch(`/api/images?id=${id}`, { method: 'DELETE' });
      if (response.ok) {
        setImages(images.filter(img => img.id !== id));
      }
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  useEffect(() => {
    fetchImages();

    // 🛡️ REALTIME L2 RE-SYNC
    // Listen for new images appearing in the gallery (from background worker)
    const supabase = createClient();
    const channel = supabase
      .channel('gallery_changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'images'
        },
        () => {
          // New creation finished? Re-sync with signed URLs.
          fetchImages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="aspect-square bg-white border border-zinc-200 rounded-3xl overflow-hidden shadow-sm animate-pulse">
            <div className="w-full h-full bg-zinc-50"></div>
          </div>
        ))}
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="text-center py-32 bg-white rounded-[3rem] border border-dashed border-zinc-200 animate-in fade-in zoom-in-95 duration-700">
        <div className="h-20 w-20 bg-zinc-50 rounded-full flex items-center justify-center mx-auto text-zinc-300 mb-8">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
        </div>
        <h3 className="text-2xl font-black text-zinc-900 tracking-tight">Your gallery is empty</h3>
        <p className="text-zinc-500 text-sm mt-2 max-w-xs mx-auto font-medium">Capture your first product shot in the Studio to see it appear here.</p>
        <a href="/dashboard" className="mt-10 inline-block bg-black text-white px-8 py-4 rounded-2xl font-black text-sm hover:scale-105 active:scale-95 transition-all shadow-xl shadow-black/10">
            Go to Studio
        </a>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
      {images.map((image) => (
        <div 
            key={image.id} 
            className="group relative bg-white rounded-[2.5rem] p-3 border border-zinc-200 shadow-sm hover:shadow-2xl hover:border-zinc-300 transition-all duration-500 hover:-translate-y-2"
        >
          <div className="aspect-square bg-zinc-50 rounded-[2rem] relative overflow-hidden">
            <img src={image.image_url} alt="Generated" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
            
            {/* Action Overlay */}
            <div className="absolute inset-x-4 bottom-4 flex justify-between gap-2 opacity-0 group-hover:opacity-100 translate-y-4 group-hover:translate-y-0 transition-all duration-300">
               <a 
                href={image.image_url} 
                className="flex-1 bg-white/90 backdrop-blur-md text-zinc-900 font-bold text-xs py-3 rounded-xl shadow-lg border border-white flex items-center justify-center gap-2 hover:bg-white transition-colors"
                target="_blank"
                rel="noreferrer"
               >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download
               </a>
            </div>
          </div>
          
          <div className="px-3 py-4 flex justify-between items-end">
            <div>
                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">{image.generations?.prompt_template?.replace('-', ' ')}</p>
                <p className="text-xs text-zinc-500 mt-1 font-bold">{new Date(image.created_at).toLocaleDateString()}</p>
            </div>
            
            <button 
                onClick={() => handleDelete(image.id)}
                className="h-8 w-8 rounded-lg text-zinc-300 hover:text-red-500 hover:bg-red-50 transition-all flex items-center justify-center"
            >
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                 </svg>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
