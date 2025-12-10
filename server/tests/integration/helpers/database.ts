import { Client } from 'pg';
import { encryptContent } from '../../../src/utils/Encryption';

export interface TestUser {
    uid: number;
    username: string;
    clientSecret: string;
}

export interface TestMessage {
    id: number;
    uid: number;
    content: string;
}

export class DatabaseTestHelper {
    constructor(
        private readonly client: Client,
        private readonly xorKey: number
    ) {}

    /**
     * Create a test user in the database
     */
    async createTestUser(username: string, nickname?: string): Promise<TestUser> {
        const clientSecret = Math.random().toString(36).substring(2, 66); // 64 chars
        
        const result = await this.client.query(`
            INSERT INTO user_account (username, nick_name, client_secret, ip_address, device_info)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING uid, username, client_secret
        `, [username, nickname || `Test ${username}`, clientSecret, '127.0.0.1', 'test-device']);

        return result.rows[0];
    }

    /**
     * Create multiple test messages for a user
     */
    async createTestMessages(uid: number, messages: string[]): Promise<TestMessage[]> {
        const results: TestMessage[] = [];
        
        for (const content of messages) {
            const encryptedContent = encryptContent(content, this.xorKey);
            const result = await this.client.query(`
                INSERT INTO user_message (uid, content)
                VALUES ($1, $2)
                RETURNING id, uid, content
            `, [uid, encryptedContent]);
            
            results.push({
                id: result.rows[0].id,
                uid: result.rows[0].uid,
                content: content // Store original content for comparison
            });
        }
        
        return results;
    }

    /**
     * Get user by username
     */
    async getUserByUsername(username: string): Promise<TestUser | null> {
        const result = await this.client.query(`
            SELECT uid, username, client_secret
            FROM user_account
            WHERE username = $1
        `, [username]);

        return result.rows[0] || null;
    }

    /**
     * Get all messages for a user
     */
    async getUserMessages(uid: number): Promise<TestMessage[]> {
        const result = await this.client.query(`
            SELECT id, uid, content
            FROM user_message
            WHERE uid = $1
            ORDER BY id
        `, [uid]);

        return result.rows.map(row => ({
            id: row.id,
            uid: row.uid,
            content: row.content // This will be encrypted
        }));
    }

    /**
     * Get message count for a user
     */
    async getMessageCount(uid?: number): Promise<number> {
        let query = 'SELECT COUNT(*) as count FROM user_message';
        const params: any[] = [];
        
        if (uid) {
            query += ' WHERE uid = $1';
            params.push(uid);
        }
        
        const result = await this.client.query(query, params);
        return parseInt(result.rows[0].count);
    }

    /**
     * Check if bloom filter exists for user
     */
    async hasBloomFilter(uid: number): Promise<boolean> {
        const result = await this.client.query(`
            SELECT 1 FROM user_bloom_filters
            WHERE user_id = $1
        `, [uid]);

        return result.rows.length > 0;
    }

    /**
     * Get bloom filter data for user
     */
    async getBloomFilterData(uid: number): Promise<{ message_count: number; updated_at: Date } | null> {
        const result = await this.client.query(`
            SELECT message_count, updated_at
            FROM user_bloom_filters
            WHERE user_id = $1
        `, [uid]);

        return result.rows[0] || null;
    }

    /**
     * Delete all test data with specific prefix
     */
    async cleanupTestData(usernamePrefix: string = 'test_'): Promise<void> {
        // Delete messages from test users
        await this.client.query(`
            DELETE FROM user_message 
            WHERE uid IN (
                SELECT uid FROM user_account 
                WHERE username LIKE $1
            )
        `, [`${usernamePrefix}%`]);

        // Delete bloom filters for test users
        await this.client.query(`
            DELETE FROM user_bloom_filters 
            WHERE user_id IN (
                SELECT uid FROM user_account 
                WHERE username LIKE $1
            )
        `, [`${usernamePrefix}%`]);

        // Delete test users
        await this.client.query(`
            DELETE FROM user_account 
            WHERE username LIKE $1
        `, [`${usernamePrefix}%`]);
    }

    /**
     * Delete specific user and their data
     */
    async deleteUser(username: string): Promise<void> {
        const user = await this.getUserByUsername(username);
        if (!user) return;

        // Delete messages
        await this.client.query('DELETE FROM user_message WHERE uid = $1', [user.uid]);
        
        // Delete bloom filter
        await this.client.query('DELETE FROM user_bloom_filters WHERE user_id = $1', [user.uid]);
        
        // Delete user
        await this.client.query('DELETE FROM user_account WHERE uid = $1', [user.uid]);
    }

    /**
     * Create many test messages for load testing
     */
    async createManyTestMessages(uid: number, count: number, prefix: string = 'Test message'): Promise<void> {
        const batchSize = 100;
        
        for (let i = 0; i < count; i += batchSize) {
            const batch = Math.min(batchSize, count - i);
            const values: string[] = [];
            const params: any[] = [];
            
            for (let j = 0; j < batch; j++) {
                const messageNum = i + j + 1;
                const content = `${prefix} ${messageNum} - ${Math.random().toString(36)}`;
                const encryptedContent = encryptContent(content, this.xorKey);
                
                values.push(`($${params.length + 1}, $${params.length + 2})`);
                params.push(uid, encryptedContent);
            }
            
            await this.client.query(`
                INSERT INTO user_message (uid, content)
                VALUES ${values.join(', ')}
            `, params);
        }
    }
}