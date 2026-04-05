import { Redis } from '@upstash/redis'
import { Ratelimit } from '@upstash/ratelimit'

/**
 * 🛡️ ENTERPRISE RATE LIMITING (UPSTASH-SPECIFIC)
 * Rebuilt for Serverless (Next.js 15) to avoid connection pooling issues.
 */

// 🛡️ REVENUE-SAFE RATE LIMITING (Conditional for Local Dev)
const hasUpstash = !!(
  process.env.UPSTASH_REDIS_REST_URL && 
  process.env.UPSTASH_REDIS_REST_TOKEN && 
  process.env.UPSTASH_REDIS_REST_URL !== 'your-upstash-rest-url' &&
  process.env.UPSTASH_REDIS_REST_URL.startsWith('https')
);

// Internal helper for instantiation
const createLimiter = (tokens: number, window: string, prefix: string) => {
  if (!hasUpstash) return { limit: async () => ({ success: true }) } as any;
  return new Ratelimit({
    redis: new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    }),
    limiter: Ratelimit.slidingWindow(tokens, window as any),
    analytics: true,
    prefix,
  });
};

// 1️⃣ API RATE LIMITER (10 requests / 10 seconds per IP)
export const globalRateLimit = createLimiter(10, '10 s', 'rl:global');

// 2️⃣ GENERATION RATE LIMITER (2 requests per minute - Anti-Farming)
export const generationRateLimit = createLimiter(2, '1 m', 'rl:gen');

// 3️⃣ AUTH RATE LIMITER (5 attempts per minute)
export const authRateLimit = createLimiter(5, '1 m', 'rl:auth');

// Export dummy redis for type compatibility if needed elsewhere
export const redis = hasUpstash ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL!, token: process.env.UPSTASH_REDIS_REST_TOKEN! }) : null;
