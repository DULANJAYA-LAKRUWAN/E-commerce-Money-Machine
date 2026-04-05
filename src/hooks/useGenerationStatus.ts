import { useState, useEffect, useCallback } from 'react';
import { createClient } from '../utils/supabase/client';

export type GenerationStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

interface UseGenerationStatusProps {
  generationId: string | null; // This is the generation_hash
  onSuccess?: (url: string) => void;
  onError?: (error: string) => void;
}

/**
 * 🛰️ DETERMINISTIC STATUS HOOK (V6 - Enterprise)
 * Uses Supabase Realtime 'postgres_changes' scoped via RLS, with interval polling as a fallback proxy buffer.
 */
export function useGenerationStatus({ 
  generationId: generationHash, 
  onSuccess, 
  onError 
}: UseGenerationStatusProps) {
  const [status, setStatus] = useState<GenerationStatus | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const handleCompletion = useCallback(async (data: any) => {
    if (data.status === 'COMPLETED') {
      // The API Route might securely presign it as 'resultUrl'
      if (data.resultUrl) {
        setResultUrl(data.resultUrl);
        if (onSuccess) onSuccess(data.resultUrl);
        return;
      }

      // If we got here via raw WebSocket (postgres_changes), we only have 'result_image_url'
      // We must self-sign it using the client.
      const rawPath = data.result_image_url;
      if (rawPath) {
        const { data: signedData, error: signError } = await supabase.storage
          .from('generations')
          .createSignedUrl(rawPath, 60 * 60);

        if (!signError && signedData) {
          setResultUrl(signedData.signedUrl);
          if (onSuccess) onSuccess(signedData.signedUrl);
        } else {
          const err = 'Failed to resolve high-res image URL (Storage Sync Error)';
          setError(err);
          if (onError) onError(err);
        }
      }
    } else if (data.status === 'FAILED') {
      const msg = data.error_message || 'The AI generator pipeline encountered a critical failure.';
      setError(msg);
      if (onError) onError(msg);
    }
  }, [onSuccess, onError, supabase.storage]);

  useEffect(() => {
    if (!generationHash) return;

    let isFinished = status === 'COMPLETED' || status === 'FAILED';

    const fetchStatus = async () => {
      try {
        const res = await fetch(`/api/status/${generationHash}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        
        if (data.status && data.status !== status) {
           setStatus(data.status);
           if (data.status === 'COMPLETED' || data.status === 'FAILED') {
               // Use resultUrl, fall back to rawPath if signed URL failed
               const resolvedData = {
                   ...data,
                   resultUrl: data.resultUrl || data.rawPath || null
               };
               handleCompletion(resolvedData);
           }
        }
      } catch (err) {
        console.error("Fetch status error:", err);
      }
    };

    if (!isFinished) fetchStatus();

    // 1. 📡 REALTIME SUBSCRIPTION (Low Latency)
    const channel = supabase
      .channel(`generation_${generationHash}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'generations',
          filter: `generation_hash=eq.${generationHash}`
        },
        (payload) => {
          const newData = payload.new;
          setStatus(newData.status as GenerationStatus);
          if (newData.status === 'COMPLETED' || newData.status === 'FAILED') {
            isFinished = true;
            handleCompletion(newData);
          }
        }
      )
      .subscribe();

    // 2. 📡 FALLBACK POLLING BUFFER (Fault Tolerance)
    // Ensures status resolves even if WebSocket drops silently.
    const intervalId = setInterval(() => {
       if (!isFinished && document.visibilityState === 'visible') fetchStatus();
    }, 4000); 

    return () => {
        clearInterval(intervalId);
        supabase.removeChannel(channel);
    };
  }, [generationHash, status, supabase, handleCompletion]);

  return { status, resultUrl, error };
}
