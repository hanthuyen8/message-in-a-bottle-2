import { createClient, RedisClientType } from 'redis';
import { MessagePool } from '../../../src/services/IMessagePoolService';

export class RedisTestHelper {
    constructor(private readonly client: RedisClientType) {}

    /**
     * Get message pool for a user
     */
    async getMessagePool(uid: number): Promise<MessagePool | null> {
        const key = 'miab:message_pool';
        const fieldName = uid.toString();
        
        const data = await this.client.hGet(key, fieldName);
        if (!data) return null;
        
        try {
            return JSON.parse(data) as MessagePool;
        } catch {
            return null;
        }
    }

    /**
     * Set message pool for a user
     */
    async setMessagePool(uid: number, pool: MessagePool): Promise<void> {
        const key = 'miab:message_pool';
        const fieldName = uid.toString();
        
        await this.client.hSet(key, fieldName, JSON.stringify(pool));
    }

    /**
     * Delete message pool for a user
     */
    async deleteMessagePool(uid: number): Promise<void> {
        const key = 'miab:message_pool';
        const fieldName = uid.toString();
        
        await this.client.hDel(key, fieldName);
    }

    /**
     * Clear all message pools
     */
    async clearAllMessagePools(): Promise<void> {
        const key = 'miab:message_pool';
        await this.client.del(key);
    }

    /**
     * Get rate limit data for a user
     */
    async getRateLimitData(uid: number): Promise<{ lastRequest: number; pool: number[] } | null> {
        const pool = await this.getMessagePool(uid);
        return pool;
    }

    /**
     * Set rate limit timestamp for a user
     */
    async setLastRequestTime(uid: number, timestamp: number): Promise<void> {
        const existingPool = await this.getMessagePool(uid);
        const pool: MessagePool = {
            pool: existingPool?.pool || [],
            lastRequest: timestamp
        };
        
        await this.setMessagePool(uid, pool);
    }

    /**
     * Clear all test-related Redis data
     */
    async cleanupTestData(): Promise<void> {
        // Clear message pools
        await this.clearAllMessagePools();
        
        // Clear any rate limit keys that might exist
        const rateLimitPattern = 'miab:rate_limit:*';
        const keys = await this.client.keys(rateLimitPattern);
        
        if (keys.length > 0) {
            await this.client.del(keys);
        }
    }

    /**
     * Get all Redis keys with a pattern
     */
    async getKeys(pattern: string = 'miab:*'): Promise<string[]> {
        return await this.client.keys(pattern);
    }

    /**
     * Get pool size for a user
     */
    async getPoolSize(uid: number): Promise<number> {
        const pool = await this.getMessagePool(uid);
        return pool?.pool.length || 0;
    }

    /**
     * Check if user has hit rate limit
     */
    async isRateLimited(uid: number, limitSeconds: number = 60): Promise<boolean> {
        const pool = await this.getMessagePool(uid);
        if (!pool || !pool.lastRequest) return false;
        
        const timeSinceLastRequest = (Date.now() - pool.lastRequest) / 1000;
        return timeSinceLastRequest < limitSeconds;
    }

    /**
     * Simulate old request for rate limit testing
     */
    async simulateOldRequest(uid: number, secondsAgo: number): Promise<void> {
        const timestamp = Date.now() - (secondsAgo * 1000);
        await this.setLastRequestTime(uid, timestamp);
    }

    /**
     * Force rate limit for testing
     */
    async forceRateLimit(uid: number): Promise<void> {
        const timestamp = Date.now();
        await this.setLastRequestTime(uid, timestamp);
    }

    /**
     * Check Redis connection
     */
    async ping(): Promise<string> {
        return await this.client.ping();
    }

    /**
     * Get Redis info
     */
    async getInfo(): Promise<string> {
        return await this.client.info();
    }

    /**
     * Flush all Redis data (use with caution!)
     */
    async flushAll(): Promise<void> {
        await this.client.flushAll();
    }

    /**
     * Get memory usage
     */
    async getMemoryUsage(): Promise<{ used: string; peak: string }> {
        const info = await this.client.info('memory');
        const lines = info.split('\r\n');
        
        const used = lines.find(line => line.startsWith('used_memory_human:'))?.split(':')[1] || '0';
        const peak = lines.find(line => line.startsWith('used_memory_peak_human:'))?.split(':')[1] || '0';
        
        return { used, peak };
    }
}