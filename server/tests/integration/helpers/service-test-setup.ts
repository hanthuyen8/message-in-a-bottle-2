import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';
import * as dotenv from 'dotenv';

import { Services, servicesInitialize, servicesShutdown } from '../../../src/services/ServicesInitializer';
import { Result } from 'neverthrow';
import { InitializationError } from '../../../src/types/Errors';

// Load environment variables
dotenv.config();

export class ServiceTestSetup {
    // Test UIDs start from 1000 to avoid conflicts with admin uid=1
    static readonly TEST_UID_START = 1000;
    
    private static services: Services | null = null;
    private static dbClient: Client | null = null;
    private static redisClient: RedisClientType | null = null;

    /**
     * Initialize all services with real database and Redis connections
     */
    static async initialize(): Promise<{
        services: Services;
        dbClient: Client;
        redisClient: RedisClientType;
    }> {
        if (this.services && this.dbClient && this.redisClient) {
            return {
                services: this.services,
                dbClient: this.dbClient,
                redisClient: this.redisClient
            };
        }

        // Validate environment variables
        const requiredEnvVars = [
            'POSTGRES_CONNECTION_STRING',
            'REDIS_CONNECTION_STRING',
            'XOR_KEY'
        ];

        for (const envVar of requiredEnvVars) {
            if (!process.env[envVar]) {
                throw new Error(`Missing required environment variable: ${envVar}`);
            }
        }

        // Initialize database client
        this.dbClient = new Client({
            connectionString: process.env.POSTGRES_CONNECTION_STRING!
        });
        await this.dbClient.connect();

        // Initialize Redis client
        this.redisClient = createClient({
            url: process.env.REDIS_CONNECTION_STRING!
        });
        await this.redisClient.connect();

        // Initialize services
        const servicesResult: Result<Services, InitializationError> = await servicesInitialize();
        if (servicesResult.isErr()) {
            throw new Error(`Failed to initialize services: ${servicesResult.error.message}`);
        }

        this.services = servicesResult.value;

        console.log('✅ Service test environment initialized');

        return {
            services: this.services,
            dbClient: this.dbClient,
            redisClient: this.redisClient
        };
    }

    /**
     * Clean up test data and close connections
     */
    static async cleanup(): Promise<void> {
        if (this.dbClient) {
            // Clean up test data (UIDs >= 1000)
            await this.cleanupTestData();
        }

        if (this.redisClient) {
            // Clear Redis test data
            await this.cleanupRedisData();
        }

        // Shutdown services
        if (this.services) {
            servicesShutdown();
        }

        // Close connections
        if (this.dbClient) {
            await this.dbClient.end();
            this.dbClient = null;
        }

        if (this.redisClient) {
            await this.redisClient.quit();
            this.redisClient = null;
        }

        this.services = null;

        console.log('✅ Service test cleanup completed');
    }

    /**
     * Clean up only test data (UIDs >= TEST_UID_START)
     */
    static async cleanupTestData(): Promise<void> {
        if (!this.dbClient) return;

        try {
            // Delete test messages
            await this.dbClient.query(`
                DELETE FROM user_message 
                WHERE uid >= $1
            `, [this.TEST_UID_START]);

            // Delete test bloom filters
            await this.dbClient.query(`
                DELETE FROM user_bloom_filters 
                WHERE user_id >= $1
            `, [this.TEST_UID_START]);

            // Delete test users
            await this.dbClient.query(`
                DELETE FROM user_account 
                WHERE uid >= $1
            `, [this.TEST_UID_START]);

        } catch (error) {
            console.error('Error cleaning up test data:', error);
            throw error;
        }
    }

    /**
     * Clean up Redis test data
     */
    static async cleanupRedisData(): Promise<void> {
        if (!this.redisClient) return;

        try {
            // Get all message pool keys
            const keys = await this.redisClient.keys('miab:message_pool');
            
            if (keys.length > 0) {
                // For each key, check if it contains test UIDs and clean only those
                for (const key of keys) {
                    const fields = await this.redisClient.hGetAll(key);
                    
                    for (const [field, value] of Object.entries(fields)) {
                        const uid = parseInt(field);
                        if (uid >= this.TEST_UID_START) {
                            await this.redisClient.hDel(key, field);
                        }
                    }
                }
            }

            // Clean up any rate limit keys for test users
            const rateLimitKeys = await this.redisClient.keys('miab:rate_limit:*');
            for (const key of rateLimitKeys) {
                const uid = parseInt(key.split(':')[2]);
                if (uid >= this.TEST_UID_START) {
                    await this.redisClient.del(key);
                }
            }

        } catch (error) {
            console.error('Error cleaning up Redis data:', error);
            throw error;
        }
    }

    /**
     * Check if environment is properly configured for testing
     */
    static validateTestEnvironment(): void {
        const requiredEnvVars = [
            'POSTGRES_CONNECTION_STRING',
            'REDIS_CONNECTION_STRING',
            'XOR_KEY'
        ];

        const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);
        
        if (missing.length > 0) {
            throw new Error(
                `Missing required environment variables for testing: ${missing.join(', ')}\n` +
                'Please ensure your .env file is properly configured.'
            );
        }

        // Validate XOR_KEY is a valid number
        const xorKey = parseInt(process.env.XOR_KEY!, 10);
        if (isNaN(xorKey) || xorKey < 0 || xorKey > 255) {
            throw new Error('XOR_KEY must be a number between 0 and 255');
        }
    }

    /**
     * Get the next available test UID
     */
    static getNextTestUid(): number {
        return this.TEST_UID_START + Math.floor(Math.random() * 9000); // 1000-9999 range
    }

    /**
     * Generate a range of test UIDs for a test suite
     */
    static getTestUidRange(count: number, offset: number = 0): number[] {
        const start = this.TEST_UID_START + offset;
        return Array.from({ length: count }, (_, i) => start + i);
    }
}