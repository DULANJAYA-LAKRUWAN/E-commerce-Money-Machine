'use client';

import { useState } from 'react';

interface ImageUploaderProps {
  onUploadSuccess: (product: any) => void;
  onUploadError: (error: string) => void;
}

export function ImageUploader({ onUploadSuccess, onUploadError }: ImageUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show local preview
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const data = await response.json();
      onUploadSuccess(data.product);
    } catch (err: any) {
      onUploadError(err.message);
      setPreview(null);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-6">
      <h2 className="text-lg font-medium text-zinc-900 mb-4">Step 1: Upload Product</h2>
      
      {!preview ? (
        <div className="border-2 border-dashed border-zinc-300 rounded-lg p-10 text-center hover:bg-zinc-50 transition-colors cursor-pointer relative">
          <svg className="mx-auto h-12 w-12 text-zinc-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
            <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="mt-4 flex text-sm text-zinc-600 justify-center">
            <label className="relative cursor-pointer bg-white rounded-md font-medium text-black hover:text-zinc-700">
              <span>{isUploading ? 'Uploading...' : 'Click to upload a file'}</span>
              <input 
                type="file" 
                className="sr-only" 
                accept="image/*" 
                onChange={handleFileChange}
                disabled={isUploading}
              />
            </label>
          </div>
          <p className="text-xs text-zinc-400 mt-2">PNG, JPG up to 10MB</p>
        </div>
      ) : (
        <div className="relative aspect-square rounded-lg overflow-hidden border border-zinc-200 bg-zinc-50">
          <img src={preview} alt="Preview" className="w-full h-full object-contain" />
          <button 
             onClick={() => setPreview(null)}
             className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          
          {isUploading && (
            <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
               <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black"></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
