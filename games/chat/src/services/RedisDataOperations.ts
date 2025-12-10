import { RedisClientType } from 'redis';
import { IRedisDataOperations } from '../interfaces/IRedisDataOperations';

export class RedisDataOperations implements IRedisDataOperations {
    constructor(private client: RedisClientType) {}

    // Hash operations

    async hashSet(key: string, field: string, value: string, ttlSeconds?: number): Promise<void> {
        await this.client.hSet(key, field, value);

        if (ttlSeconds && ttlSeconds > 0) {
            await this.client.expire(key, ttlSeconds);
        }
    }

    async hashGet(key: string, field: string): Promise<string | null> {
        const result = await this.client.hGet(key, field);
        return result || null;
    }

    async hashRemove(key: string, field: string): Promise<number> {
        return await this.client.hDel(key, field);
    }

    async hashGetAll(key: string): Promise<Record<string, string>> {
        const result = await this.client.hGetAll(key);
        return result || {};
    }

    async hashExists(key: string, field: string): Promise<boolean> {
        return await this.client.hExists(key, field);
    }

    // Set operations

    async setAdd(key: string, member: string, ttlSeconds?: number): Promise<number> {
        const result = await this.client.sAdd(key, member);

        if (ttlSeconds && ttlSeconds > 0) {
            await this.client.expire(key, ttlSeconds);
        }

        return result;
    }

    async setMembers(key: string): Promise<string[]> {
        return await this.client.sMembers(key);
    }

    async setRemove(key: string, member: string): Promise<number> {
        return await this.client.sRem(key, member);
    }

    async setExists(key: string, member: string): Promise<boolean> {
        return await this.client.sIsMember(key, member);
    }

    async setSize(key: string): Promise<number> {
        return await this.client.sCard(key);
    }

    // String operations

    async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
        if (ttlSeconds && ttlSeconds > 0) {
            await this.client.setEx(key, ttlSeconds, value);
        } else {
            await this.client.set(key, value);
        }
    }

    async get(key: string): Promise<string | null> {
        const result = await this.client.get(key);
        return result || null;
    }

    async delete(key: string): Promise<number> {
        return await this.client.del(key);
    }

    async exists(key: string): Promise<boolean> {
        const result = await this.client.exists(key);
        return result > 0;
    }

    // Additional utility methods

    /**
     * Set multiple hash fields at once
     */
    async hashSetMultiple(
        key: string,
        fieldValues: Record<string, string>,
        ttlSeconds?: number
    ): Promise<void> {
        if (Object.keys(fieldValues).length === 0) {
            return;
        }

        await this.client.hSet(key, fieldValues);

        if (ttlSeconds && ttlSeconds > 0) {
            await this.client.expire(key, ttlSeconds);
        }
    }

    /**
     * Get multiple hash fields at once
     */
    async hashGetMultiple(key: string, fields: string[]): Promise<(string | null)[]> {
        if (fields.length === 0) {
            return [];
        }

        return await this.client.hmGet(key, fields);
    }

    /**
     * Add multiple members to set at once
     */
    async setAddMultiple(key: string, members: string[], ttlSeconds?: number): Promise<number> {
        if (members.length === 0) {
            return 0;
        }

        const result = await this.client.sAdd(key, members);

        if (ttlSeconds && ttlSeconds > 0) {
            await this.client.expire(key, ttlSeconds);
        }

        return result;
    }

    /**
     * Remove multiple members from set at once
     */
    async setRemoveMultiple(key: string, members: string[]): Promise<number> {
        if (members.length === 0) {
            return 0;
        }

        return await this.client.sRem(key, members);
    }

    /**
     * Get TTL for a key
     */
    async getTTL(key: string): Promise<number> {
        return await this.client.ttl(key);
    }

    /**
     * Set TTL for existing key
     */
    async setTTL(key: string, ttlSeconds: number): Promise<boolean> {
        return await this.client.expire(key, ttlSeconds);
    }

    /**
     * Remove TTL from key (make it persistent)
     */
    async removeTTL(key: string): Promise<boolean> {
        return await this.client.persist(key);
    }
}