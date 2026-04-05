import { createHash, randomBytes } from 'crypto';
import { Redis } from 'ioredis';
import { logger } from './logger';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const redis = new Redis(REDIS_URL);

export interface UnifiedContext {
    ip: string;
    ua: string;
    accept: string;
    referer: string;
    origin: string;
}

/**
 * 🛡️ AUTH RATE LIMITER
 */
export async function checkRateLimit(ip: string, limit: number = 20, windowSeconds: number = 60) {
    const key = `auth_rate:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, windowSeconds);
    
    return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count)
    };
}

/**
 * 🛡️ REDIRECT SIGNING (Anti-Open-Redirect)
 */
export function signRedirect(path: string | null): { next: string; signature: string } | null {
    if (!path) return null;
    const secret = process.env.AUTH_REDIRECT_SECRET || 'dev_secret';
    const signature = createHash('sha256')
        .update(`${path}:${secret}`)
        .digest('hex');
    return { next: path, signature };
}

/**
 * 🛡️ REDIRECT VALIDATION
 */
export function isRedirectSafe(path: string | null, context: UnifiedContext, signature?: string): string {
    const defaultRedirect = '/dashboard';
    if (!path) return defaultRedirect;
    
    // Only allow relative paths or paths matching our origin
    if (path.startsWith('http') && !path.startsWith(context.origin)) {
        return defaultRedirect;
    }

    // Signature check if one was provided/expected
    if (signature) {
        const secret = process.env.AUTH_REDIRECT_SECRET || 'dev_secret';
        const expected = createHash('sha256')
            .update(`${path}:${secret}`)
            .digest('hex');
        if (signature !== expected) return defaultRedirect;
    }

    return path;
}

/**
 * 🛡️ AUDIT LOGGING
 */
export async function logAuthEvent({
    event_type,
    user_id,
    email,
    metadata = {},
    context
}: {
    event_type: string;
    user_id?: string;
    email?: string;
    metadata?: any;
    context: UnifiedContext;
}) {
    // In a real system, we write this to a persistent DB (auth_audit_log table)
    logger.info({
        event: event_type,
        uid: user_id,
        email,
        ip: context.ip,
        ua: context.ua,
        ...metadata
    }, '[AUTH_AUDIT]');
}

/**
 * 🛡️ AUTH ERROR MAPPING
 */
export function mapAuthError(error: any): string {
    const msg = error?.message || '';
    if (msg.includes('Invalid login credentials')) return 'Invalid email or password.';
    if (msg.includes('Email not confirmed')) return 'Please check your email to confirm your account.';
    if (msg.includes('Rate limit')) return 'Too many attempts. Please try again later.';
    return 'Authentication failed. Please try again.';
}
