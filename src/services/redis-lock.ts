import { getRedisConnection } from './queue';
import { randomUUID } from 'crypto';

/**
 * 🔒 FAANG-Grade Distributed Locking Mechanism
 */
export class DistributedLock {
    private key: string;
    private ttlMs: number;
    private lockValue: string;
    private redis = getRedisConnection();

    constructor(resourceKey: string, ttlMs: number = 60000) {
        this.key = `lock:${resourceKey}`;
        this.ttlMs = ttlMs;
        this.lockValue = randomUUID();
    }

    /**
     * Attempts to acquire the distributed lock natively via Redis NX.
     */
    async acquire(): Promise<boolean> {
        const result = await this.redis.set(this.key, this.lockValue, 'PX', this.ttlMs, 'NX');
        return result === 'OK';
    }

    /**
     * Safely releases the lock ONLY if the current instance owns it (via Lua script).
     */
    async release(): Promise<boolean> {
        const script = `
            if redis.call("get", KEYS[1]) == ARGV[1] then
                return redis.call("del", KEYS[1])
            else
                return 0
            end
        `;
        const result = await this.redis.eval(script, 1, this.key, this.lockValue);
        return result === 1;
    }
}
