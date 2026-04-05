import { logger } from '../logger';

export async function validateAiImage(url: string) {
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
        throw new Error(`Image URL is unreachable: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type');
    const validMimes = ['image/jpeg', 'image/png', 'image/webp'];
    
    if (!contentType || !validMimes.includes(contentType.toLowerCase())) {
        throw new Error('URL does not point to a whitelisted secure image format (JPEG/PNG/WEBP)');
    }

    // Convert to ArrayBuffer
    const buffer = await response.arrayBuffer();
    
    const contentLength = buffer.byteLength;
    if (contentLength < 5120) { // Less than 5KB is likely a corrupted generation
        throw new Error('Image file seems corrupted or too small (under 5KB threshold)');
    }

    // Magic Bytes Validation
    const bytes = new Uint8Array(buffer.slice(0, 4));
    const headerHex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();

    const isJPEG = headerHex.startsWith('FFD8FF');
    const isPNG = headerHex === '89504E47';
    // RIFF...WEBP (8-12: WEBP)
    const isWEBP = headerHex.startsWith('5249') && 
                   Array.from(new Uint8Array(buffer.slice(8, 12)))
                   .map(b => b.toString(16).padStart(2, '0'))
                   .join('').toUpperCase() === '57454250';

    if (!isJPEG && !isPNG && !isWEBP) {
        throw new Error('Invalid Magic Bytes: Corrupted image stream detected');
    }

    return { isValid: true, buffer };
  } catch (error: any) {
    logger.warn({ err: error, url }, "AI Output Integrity Validation Failed");
    return { isValid: false, error: error.message };
  }
}
