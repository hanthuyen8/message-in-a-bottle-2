import { Client } from 'pg';
import { encryptContent } from '../../../src/utils/Encryption';
import { ServiceTestSetup } from './service-test-setup';

export interface TestUser {
    uid: number;
    username: string;
    clientSecret: string;
}

export interface TestMessage {
    id: number;
    uid: number;
    content: string;
    encrypted_content: string;
}

export class TestDataHelper {
    private testUidCounter: number;

    constructor(
        private readonly dbClient: Client,
        private readonly xorKey: number
    ) {
        // Start from a random offset within test range to avoid conflicts
        this.testUidCounter = ServiceTestSetup.TEST_UID_START + Math.floor(Math.random() * 1000);
    }

    /**
     * Create a test user with the next available UID
     */
    async createTestUser(username: string, nickname?: string): Promise<TestUser> {
        const uid = this.testUidCounter++;
        const clientSecret = this.generateClientSecret();
        
        const result = await this.dbClient.query(`
            INSERT INTO user_account (uid, username, nick_name, client_secret, ip_address, device_info)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING uid, username, client_secret
        `, [
            uid,
            username,
            nickname || `Test ${username}`,
            clientSecret,
            '127.0.0.1',
            'test-device'
        ]);

        return result.rows[0];
    }

    /**
     * Create a test user with a specific UID
     */
    async createTestUserWithUid(uid: number, username: string, nickname?: string): Promise<TestUser> {
        if (uid < ServiceTestSetup.TEST_UID_START) {
            throw new Error(`Test UID must be >= ${ServiceTestSetup.TEST_UID_START} to avoid conflicts`);
        }

        const clientSecret = this.generateClientSecret();
        
        const result = await this.dbClient.query(`
            INSERT INTO user_account (uid, username, nick_name, client_secret, ip_address, device_info)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING uid, username, client_secret
        `, [
            uid,
            username,
            nickname || `Test ${username}`,
            clientSecret,
            '127.0.0.1',
            'test-device'
        ]);

        return result.rows[0];
    }

    /**
     * Create multiple test messages for a user
     */
    async createTestMessages(uid: number, messages: string[]): Promise<TestMessage[]> {
        const results: TestMessage[] = [];
        
        for (const content of messages) {
            const encryptedContent = encryptContent(content, this.xorKey);
            const result = await this.dbClient.query(`
                INSERT INTO user_message (uid, content)
                VALUES ($1, $2)
                RETURNING id, uid, content
            `, [uid, encryptedContent]);
            
            results.push({
                id: result.rows[0].id,
                uid: result.rows[0].uid,
                content: content, // Store original content for test verification
                encrypted_content: result.rows[0].content
            });
        }
        
        return results;
    }

    /**
     * Create many test messages efficiently (for performance testing)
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
            
            await this.dbClient.query(`
                INSERT INTO user_message (uid, content)
                VALUES ${values.join(', ')}
            `, params);
        }
    }

    /**
     * Get test user by UID
     */
    async getTestUserByUid(uid: number): Promise<TestUser | null> {
        const result = await this.dbClient.query(`
            SELECT uid, username, client_secret
            FROM user_account
            WHERE uid = $1
        `, [uid]);

        return result.rows[0] || null;
    }

    /**
     * Get test user by username
     */
    async getTestUserByUsername(username: string): Promise<TestUser | null> {
        const result = await this.dbClient.query(`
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
        const result = await this.dbClient.query(`
            SELECT id, uid, content
            FROM user_message
            WHERE uid = $1
            ORDER BY id
        `, [uid]);

        return result.rows.map(row => ({
            id: row.id,
            uid: row.uid,
            content: row.content, // This will be encrypted
            encrypted_content: row.content
        }));
    }

    /**
     * Get message count for a user or total
     */
    async getMessageCount(uid?: number): Promise<number> {
        let query = 'SELECT COUNT(*) as count FROM user_message';
        const params: any[] = [];
        
        if (uid) {
            query += ' WHERE uid = $1';
            params.push(uid);
        }
        
        const result = await this.dbClient.query(query, params);
        return parseInt(result.rows[0].count);
    }

    /**
     * Get total message count in database
     */
    async getTotalMessageCount(): Promise<number> {
        const result = await this.dbClient.query('SELECT COUNT(*) as count FROM user_message');
        return parseInt(result.rows[0].count);
    }

    /**
     * Check if bloom filter exists for user
     */
    async hasBloomFilter(uid: number): Promise<boolean> {
        const result = await this.dbClient.query(`
            SELECT 1 FROM user_bloom_filters
            WHERE user_id = $1
        `, [uid]);

        return result.rows.length > 0;
    }

    /**
     * Get bloom filter data for user
     */
    async getBloomFilterData(uid: number): Promise<{ message_count: number; updated_at: Date } | null> {
        const result = await this.dbClient.query(`
            SELECT message_count, updated_at
            FROM user_bloom_filters
            WHERE user_id = $1
        `, [uid]);

        return result.rows[0] || null;
    }

    /**
     * Clean up all test data
     */
    async cleanupAllTestData(): Promise<void> {
        await ServiceTestSetup.cleanupTestData();
    }

    /**
     * Delete specific test user and their data
     */
    async deleteTestUser(uid: number): Promise<void> {
        if (uid < ServiceTestSetup.TEST_UID_START) {
            throw new Error(`Cannot delete non-test user (uid=${uid}). Test UIDs must be >= ${ServiceTestSetup.TEST_UID_START}`);
        }

        // Delete messages
        await this.dbClient.query('DELETE FROM user_message WHERE uid = $1', [uid]);
        
        // Delete bloom filter
        await this.dbClient.query('DELETE FROM user_bloom_filters WHERE user_id = $1', [uid]);
        
        // Delete user
        await this.dbClient.query('DELETE FROM user_account WHERE uid = $1', [uid]);
    }

    /**
     * Generate sample messages for testing
     */
    generateSampleMessages(count: number, prefix: string = 'Sample message'): string[] {
        return Array.from({ length: count }, (_, i) => 
            `${prefix} ${i + 1}: ${this.generateRandomText()}`
        );
    }

    /**
     * Generate emotional messages similar to production data
     */
    generateEmotionalMessages(count: number): string[] {
        const templates = [
            "I hope tomorrow brings better days",
            "The sunset reminded me that beauty exists everywhere",
            "Sometimes the best therapy is a long walk",
            "I'm grateful for the small moments",
            "Change is scary, but it leads to growth",
            "I wish I could tell my younger self it works out",
            "The kindness of strangers amazes me",
            "I'm learning to be patient with healing",
            "Today I chose happiness over perfection",
            "The ocean puts everything in perspective"
        ];

        return Array.from({ length: count }, (_, i) => {
            const template = templates[i % templates.length];
            return `${template} - ${this.generateRandomText()}`;
        });
    }

    /**
     * Generate random text for message uniqueness
     */
    private generateRandomText(): string {
        return Math.random().toString(36).substring(2, 15);
    }

    /**
     * Generate a client secret for test users
     */
    private generateClientSecret(): string {
        return Math.random().toString(36).substring(2, 66); // 64 characters
    }

    /**
     * Get the current test UID counter value
     */
    getCurrentTestUid(): number {
        return this.testUidCounter;
    }

    /**
     * Set the test UID counter to a specific value
     */
    setTestUidCounter(uid: number): void {
        if (uid < ServiceTestSetup.TEST_UID_START) {
            throw new Error(`Test UID must be >= ${ServiceTestSetup.TEST_UID_START}`);
        }
        this.testUidCounter = uid;
    }
}