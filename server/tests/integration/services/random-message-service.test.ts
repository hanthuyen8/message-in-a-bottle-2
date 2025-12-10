import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';

import { ServiceTestSetup } from '../helpers/service-test-setup';
import { TestDataHelper, TestUser } from '../helpers/test-data-helper';
import { Services } from '../../../src/services/ServicesInitializer';
import IRandomMessageService from '../../../src/services/IRandomMessageService';

describe('RandomMessageService Integration Tests', () => {
    let services: Services;
    let dbClient: Client;
    let redisClient: RedisClientType;
    let testHelper: TestDataHelper;
    let randomMessageService: IRandomMessageService;

    // Test UIDs - using 1000+ range to avoid admin user conflicts
    const WALKER_UID = 1001;
    const WRITER1_UID = 1002;
    const WRITER2_UID = 1003;
    const WRITER3_UID = 1004;

    beforeAll(async () => {
        // Validate test environment
        ServiceTestSetup.validateTestEnvironment();

        // Initialize services with real connections
        const setup = await ServiceTestSetup.initialize();
        services = setup.services;
        dbClient = setup.dbClient;
        redisClient = setup.redisClient;

        // Initialize helpers
        const xorKey = parseInt(process.env.XOR_KEY!, 10);
        testHelper = new TestDataHelper(dbClient, xorKey);
        randomMessageService = services.randomMessageService;

        console.log('✅ RandomMessageService test environment initialized');
    });

    afterAll(async () => {
        await ServiceTestSetup.cleanup();
        console.log('✅ RandomMessageService test cleanup completed');
    });

    beforeEach(async () => {
        // Clean up any existing test data
        await testHelper.cleanupAllTestData();
        
        // Create fresh test users for each test
        await testHelper.createTestUserWithUid(WALKER_UID, 'test_walker', 'Test Walker');
        await testHelper.createTestUserWithUid(WRITER1_UID, 'test_writer1', 'Test Writer 1');
        await testHelper.createTestUserWithUid(WRITER2_UID, 'test_writer2', 'Test Writer 2');
        await testHelper.createTestUserWithUid(WRITER3_UID, 'test_writer3', 'Test Writer 3');
    });

    afterEach(async () => {
        // Clean up Redis pools after each test
        await ServiceTestSetup.cleanupRedisData();
    });

    describe('First-time User Flow', () => {
        test('should return a random message for first-time user', async () => {
            // Create messages from writers
            await testHelper.createTestMessages(WRITER1_UID, ['Message from writer 1']);
            await testHelper.createTestMessages(WRITER2_UID, ['Message from writer 2']);

            // Walker gets random message
            const result = await randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            expect(result.value).not.toBeNull();
            
            if (result.value) {
                expect(result.value.id).toBeTypeOf('number');
                expect(result.value.content).toBeTypeOf('string');
                expect(result.value.created_at).toBeTypeOf('string');
                
                // Should be one of the writer messages
                expect(['Message from writer 1', 'Message from writer 2'])
                    .toContain(result.value.content);
            }
        });

        test('should create bloom filter for first-time user', async () => {
            // Verify no bloom filter exists initially
            const hasBloomBefore = await testHelper.hasBloomFilter(WALKER_UID);
            expect(hasBloomBefore).toBe(false);

            // Create messages and get random message
            await testHelper.createTestMessages(WRITER1_UID, ['Test message for bloom']);
            await randomMessageService.getRandomMessage(WALKER_UID);

            // Verify bloom filter was created
            const hasBloomAfter = await testHelper.hasBloomFilter(WALKER_UID);
            expect(hasBloomAfter).toBe(true);

            const bloomData = await testHelper.getBloomFilterData(WALKER_UID);
            expect(bloomData).toBeDefined();
        });

        test('should create message pool in Redis', async () => {
            // Create messages
            await testHelper.createTestMessages(WRITER1_UID, testHelper.generateSampleMessages(10, 'Pool test'));

            const result = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(result.isOk()).toBe(true);

            // Check Redis pool was created
            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            expect(poolData).toBeTruthy();

            if (poolData) {
                const pool = JSON.parse(poolData);
                expect(pool.pool).toBeInstanceOf(Array);
                expect(pool.pool.length).toBeGreaterThan(0);
                expect(pool.lastRequest).toBeTypeOf('number');
            }
        });
    });

    describe('User Isolation', () => {
        test('should never return own messages', async () => {
            // Walker creates own messages
            await testHelper.createTestMessages(WALKER_UID, ['Walker own message 1', 'Walker own message 2']);
            
            // Writers create messages
            await testHelper.createTestMessages(WRITER1_UID, ['Writer1 message']);
            await testHelper.createTestMessages(WRITER2_UID, ['Writer2 message']);

            const result = await randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            if (result.value) {
                expect(result.value.content).not.toBe('Walker own message 1');
                expect(result.value.content).not.toBe('Walker own message 2');
                expect(['Writer1 message', 'Writer2 message']).toContain(result.value.content);
            }
        });

        test('should return null when only own messages exist', async () => {
            // Walker creates only own messages
            await testHelper.createTestMessages(WALKER_UID, ['Only my message']);

            const result = await randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            expect(result.value).toBeNull();
        });

        test('should handle user with no messages available', async () => {
            // No messages from any user
            const result = await randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            expect(result.value).toBeNull();
        });
    });

    describe('Rate Limiting', () => {
        test('should enforce 60-second rate limit', async () => {
            // Create messages
            await testHelper.createTestMessages(WRITER1_UID, ['Rate limit test message']);

            // First request should succeed
            const firstResult = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(firstResult.isOk()).toBe(true);
            expect(firstResult.value).not.toBeNull();

            // Immediate second request should be rate limited (return null)
            const secondResult = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(secondResult.isOk()).toBe(true);
            expect(secondResult.value).toBeNull();
        });

        test('should allow request after rate limit expires', async () => {
            // Create messages
            await testHelper.createTestMessages(WRITER1_UID, ['Rate limit expiry test']);
            await testHelper.createTestMessages(WRITER2_UID, ['Second message']);

            // First request
            const firstResult = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(firstResult.isOk()).toBe(true);

            // Manually set last request time to 61 seconds ago
            const poolKey = 'miab:message_pool';
            const fieldName = WALKER_UID.toString();
            const poolData = await redisClient.hGet(poolKey, fieldName);
            
            if (poolData) {
                const pool = JSON.parse(poolData);
                pool.lastRequest = Date.now() - 61000; // 61 seconds ago
                await redisClient.hSet(poolKey, fieldName, JSON.stringify(pool));
            }

            // Second request should now succeed
            const secondResult = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(secondResult.isOk()).toBe(true);
            expect(secondResult.value).not.toBeNull();
        });

        test('should update rate limit timestamp on each request', async () => {
            await testHelper.createTestMessages(WRITER1_UID, ['Timestamp test']);

            const timestampBefore = Date.now();
            await randomMessageService.getRandomMessage(WALKER_UID);

            // Check updated timestamp
            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            expect(poolData).toBeTruthy();

            if (poolData) {
                const pool = JSON.parse(poolData);
                expect(pool.lastRequest).toBeGreaterThanOrEqual(timestampBefore);
                expect(pool.lastRequest).toBeLessThanOrEqual(Date.now());
            }
        });
    });

    describe('Message Deduplication', () => {
        test('should never return the same message twice', async () => {
            // Create multiple messages
            const messages = testHelper.generateSampleMessages(10, 'Dedup test');
            await testHelper.createTestMessages(WRITER1_UID, messages.slice(0, 5));
            await testHelper.createTestMessages(WRITER2_UID, messages.slice(5, 10));

            const seenMessages = new Set<number>();

            // Get multiple messages
            for (let i = 0; i < 5; i++) {
                // Clear rate limit by manipulating Redis directly
                const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                if (poolData) {
                    const pool = JSON.parse(poolData);
                    pool.lastRequest = Date.now() - 61000;
                    await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                }

                const result = await randomMessageService.getRandomMessage(WALKER_UID);
                expect(result.isOk()).toBe(true);
                
                if (result.value) {
                    expect(seenMessages.has(result.value.id)).toBe(false);
                    seenMessages.add(result.value.id);
                }
            }

            expect(seenMessages.size).toBe(5);
        });

        test('should return null when all available messages have been seen', async () => {
            // Create only 2 messages
            await testHelper.createTestMessages(WRITER1_UID, ['Message 1', 'Message 2']);

            // Get both messages
            for (let i = 0; i < 2; i++) {
                if (i > 0) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                    }
                }
                
                const result = await randomMessageService.getRandomMessage(WALKER_UID);
                expect(result.isOk()).toBe(true);
                expect(result.value).not.toBeNull();
            }

            // Clear rate limit for third request
            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            if (poolData) {
                const pool = JSON.parse(poolData);
                pool.lastRequest = Date.now() - 61000;
                await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
            }

            // Third request should return null (no new messages)
            const thirdResult = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(thirdResult.isOk()).toBe(true);
            expect(thirdResult.value).toBeNull();
        });
    });

    describe('Pool Management', () => {
        test('should manage message pool correctly', async () => {
            // Create messages
            await testHelper.createTestMessages(WRITER1_UID, testHelper.generateSampleMessages(20, 'Pool mgmt'));

            // First request creates pool
            const result1 = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(result1.isOk()).toBe(true);

            const poolDataBefore = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            expect(poolDataBefore).toBeTruthy();

            const poolBefore = JSON.parse(poolDataBefore!);
            const poolSizeBefore = poolBefore.pool.length;

            // Clear rate limit and make another request
            poolBefore.lastRequest = Date.now() - 61000;
            await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(poolBefore));

            const result2 = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(result2.isOk()).toBe(true);

            const poolDataAfter = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            const poolAfter = JSON.parse(poolDataAfter!);

            // Pool size should decrease by 1
            expect(poolAfter.pool.length).toBe(poolSizeBefore - 1);
        });

        test('should rebuild pool when empty', async () => {
            // Create messages
            await testHelper.createTestMessages(WRITER1_UID, testHelper.generateSampleMessages(10, 'Rebuild test'));

            // Create empty pool
            await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify({
                pool: [],
                lastRequest: Date.now() - 61000
            }));

            const result = await randomMessageService.getRandomMessage(WALKER_UID);
            expect(result.isOk()).toBe(true);

            if (result.value) {
                expect(result.value).not.toBeNull();
                
                // Check that pool was rebuilt
                const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                expect(poolData).toBeTruthy();
                
                const pool = JSON.parse(poolData!);
                expect(pool.pool.length).toBeGreaterThan(0);
            }
        });
    });

    describe('Content Verification', () => {
        test('should properly decrypt message content', async () => {
            const originalMessage = 'Test message with special characters: éñ español 🌟';
            await testHelper.createTestMessages(WRITER1_UID, [originalMessage]);

            const result = await randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            if (result.value) {
                expect(result.value.content).toBe(originalMessage);
                expect(result.value.content).toBeTypeOf('string');
                expect(result.value.content.length).toBeGreaterThan(0);
            }
        });

        test('should include proper message metadata', async () => {
            await testHelper.createTestMessages(WRITER1_UID, ['Metadata test message']);

            const result = await randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            if (result.value) {
                expect(result.value.id).toBeTypeOf('number');
                expect(result.value.id).toBeGreaterThan(0);
                expect(result.value.created_at).toBeTypeOf('string');
                
                // Verify it's a valid ISO date string
                const createdAt = new Date(result.value.created_at);
                expect(createdAt).toBeInstanceOf(Date);
                expect(createdAt.getTime()).not.toBeNaN();
            }
        });
    });

    describe('Performance', () => {
        test('should handle moderate dataset efficiently', async () => {
            // Create 100 messages across multiple writers
            for (let i = 0; i < 4; i++) {
                const writerUid = WRITER1_UID + i;
                const messages = testHelper.generateSampleMessages(25, `Writer ${i}`);
                await testHelper.createTestMessages(writerUid, messages);
            }

            const startTime = Date.now();
            const result = await randomMessageService.getRandomMessage(WALKER_UID);
            const duration = Date.now() - startTime;

            expect(result.isOk()).toBe(true);
            expect(result.value).not.toBeNull();
            
            // Should complete within reasonable time (< 1 second)
            expect(duration).toBeLessThan(1000);
            
            console.log(`Query with 100 messages completed in ${duration}ms`);
        });
    });
});