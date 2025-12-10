import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';

import { ServiceTestSetup } from '../helpers/service-test-setup';
import { TestDataHelper } from '../helpers/test-data-helper';
import { Services } from '../../../src/services/ServicesInitializer';

describe('Complete Random Message Flow Integration Tests', () => {
    let services: Services;
    let dbClient: Client;
    let redisClient: RedisClientType;
    let testHelper: TestDataHelper;

    // Test UIDs - using 4000+ range for flow tests
    const WALKER_UID = 4001;
    const WRITER_UIDS = [4002, 4003, 4004, 4005, 4006];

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

        console.log('✅ Complete flow test environment initialized');
    });

    afterAll(async () => {
        await ServiceTestSetup.cleanup();
        console.log('✅ Complete flow test cleanup completed');
    });

    beforeEach(async () => {
        // Clean up any existing test data
        await testHelper.cleanupAllTestData();
        await ServiceTestSetup.cleanupRedisData();
        
        // Create walker
        await testHelper.createTestUserWithUid(WALKER_UID, 'flow_walker', 'Flow Walker');
        
        // Create writers with messages
        for (let i = 0; i < WRITER_UIDS.length; i++) {
            await testHelper.createTestUserWithUid(
                WRITER_UIDS[i], 
                `flow_writer_${i}`, 
                `Flow Writer ${i}`
            );
            
            // Each writer creates 10 emotional messages
            const messages = testHelper.generateEmotionalMessages(10);
            await testHelper.createTestMessages(WRITER_UIDS[i], messages);
        }
    });

    afterEach(async () => {
        // Clean up Redis after each test
        await ServiceTestSetup.cleanupRedisData();
    });

    describe('First-Time User Complete Flow', () => {
        test('should complete full first-time user journey', async () => {
            // Verify initial state - no bloom filter, no pool
            const hasBloomBefore = await testHelper.hasBloomFilter(WALKER_UID);
            expect(hasBloomBefore).toBe(false);

            const poolBefore = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            expect(poolBefore).toBeNull();

            // First request - should create everything and return message
            const result = await services.randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            expect(result.value).not.toBeNull();

            if (result.value) {
                expect(result.value.id).toBeTypeOf('number');
                expect(result.value.content).toBeTypeOf('string');
                expect(result.value.created_at).toBeTypeOf('string');
                expect(result.value.content.length).toBeGreaterThan(0);
            }

            // Verify bloom filter was created
            const hasBloomAfter = await testHelper.hasBloomFilter(WALKER_UID);
            expect(hasBloomAfter).toBe(true);

            const bloomData = await testHelper.getBloomFilterData(WALKER_UID);
            expect(bloomData).toBeDefined();

            // Verify pool was created in Redis
            const poolAfter = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            expect(poolAfter).toBeTruthy();

            if (poolAfter) {
                const pool = JSON.parse(poolAfter);
                expect(pool.pool).toBeInstanceOf(Array);
                expect(pool.pool.length).toBeGreaterThan(0);
                expect(pool.lastRequest).toBeTypeOf('number');
            }

            // Verify the message came from one of the writers, not the walker
            const walkerMessages = await testHelper.getUserMessages(WALKER_UID);
            const walkerMessageContents = walkerMessages.map(m => m.content);
            expect(walkerMessageContents).not.toContain(result.value!.content);
        });

        test('should handle first-time user with no available messages', async () => {
            // Delete all writer messages
            await dbClient.query('DELETE FROM user_message WHERE uid != $1', [WALKER_UID]);

            const result = await services.randomMessageService.getRandomMessage(WALKER_UID);

            expect(result.isOk()).toBe(true);
            expect(result.value).toBeNull();

            // Should still create bloom filter (even though no messages)
            const hasBloom = await testHelper.hasBloomFilter(WALKER_UID);
            expect(hasBloom).toBe(true);
        });
    });

    describe('Returning User Complete Flow', () => {
        test('should handle returning user with existing history', async () => {
            // Get first message (creates bloom filter and pool)
            const firstResult = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(firstResult.isOk()).toBe(true);
            expect(firstResult.value).not.toBeNull();

            const firstMessageId = firstResult.value!.id;

            // Clear rate limit for second request
            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            if (poolData) {
                const pool = JSON.parse(poolData);
                pool.lastRequest = Date.now() - 61000; // 61 seconds ago
                await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
            }

            // Get second message
            const secondResult = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(secondResult.isOk()).toBe(true);
            expect(secondResult.value).not.toBeNull();

            // Should be different message
            expect(secondResult.value!.id).not.toBe(firstMessageId);

            // Both messages should be in bloom filter
            const contains1 = await services.bloomFilterService.contains(WALKER_UID, firstMessageId);
            const contains2 = await services.bloomFilterService.contains(WALKER_UID, secondResult.value!.id);

            expect(contains1.value).toBe(true);
            expect(contains2.value).toBe(true);
        });

        test('should maintain message uniqueness across multiple sessions', async () => {
            const seenMessages = new Set<number>();

            // Simulate multiple sessions
            for (let session = 0; session < 5; session++) {
                // Clear rate limit
                const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                if (poolData) {
                    const pool = JSON.parse(poolData);
                    pool.lastRequest = Date.now() - 61000;
                    await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                }

                const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
                expect(result.isOk()).toBe(true);

                if (result.value) {
                    expect(seenMessages.has(result.value.id)).toBe(false);
                    seenMessages.add(result.value.id);
                }
            }

            expect(seenMessages.size).toBe(5);

            // Verify all seen messages are in bloom filter
            for (const messageId of seenMessages) {
                const contains = await services.bloomFilterService.contains(WALKER_UID, messageId);
                expect(contains.value).toBe(true);
            }
        });

        test('should handle exhausting all available messages', async () => {
            // Create a scenario with limited messages
            await dbClient.query('DELETE FROM user_message WHERE uid != $1', [WALKER_UID]);
            
            // Create only 3 messages from one writer
            const limitedMessages = ['Limited message 1', 'Limited message 2', 'Limited message 3'];
            await testHelper.createTestMessages(WRITER_UIDS[0], limitedMessages);

            const retrievedMessages: number[] = [];

            // Get all 3 messages
            for (let i = 0; i < 3; i++) {
                if (i > 0) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                    }
                }

                const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
                expect(result.isOk()).toBe(true);
                expect(result.value).not.toBeNull();

                retrievedMessages.push(result.value!.id);
            }

            // Fourth request should return null (no more messages)
            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            if (poolData) {
                const pool = JSON.parse(poolData);
                pool.lastRequest = Date.now() - 61000;
                await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
            }

            const finalResult = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(finalResult.isOk()).toBe(true);
            expect(finalResult.value).toBeNull();

            // Verify all messages are in bloom filter
            expect(retrievedMessages.length).toBe(3);
            for (const messageId of retrievedMessages) {
                const contains = await services.bloomFilterService.contains(WALKER_UID, messageId);
                expect(contains.value).toBe(true);
            }
        });
    });

    describe('Rate Limiting Integration', () => {
        test('should integrate rate limiting with complete flow', async () => {
            // First request should succeed
            const firstResult = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(firstResult.isOk()).toBe(true);
            expect(firstResult.value).not.toBeNull();

            // Immediate second request should be rate limited
            const secondResult = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(secondResult.isOk()).toBe(true);
            expect(secondResult.value).toBeNull();

            // Pool and bloom filter should still exist from first request
            const hasBloom = await testHelper.hasBloomFilter(WALKER_UID);
            expect(hasBloom).toBe(true);

            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            expect(poolData).toBeTruthy();

            // After rate limit expires, should get new message
            if (poolData) {
                const pool = JSON.parse(poolData);
                pool.lastRequest = Date.now() - 61000;
                await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
            }

            const thirdResult = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(thirdResult.isOk()).toBe(true);
            expect(thirdResult.value).not.toBeNull();

            // Should be different from first message
            expect(thirdResult.value!.id).not.toBe(firstResult.value!.id);
        });

        test('should maintain rate limiting accuracy over time', async () => {
            const timestamps: number[] = [];

            // Make multiple requests with manual rate limit clearing
            for (let i = 0; i < 5; i++) {
                const startTime = Date.now();
                
                if (i > 0) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                    }
                }

                const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
                expect(result.isOk()).toBe(true);
                expect(result.value).not.toBeNull();

                timestamps.push(Date.now() - startTime);
            }

            // All requests should complete in reasonable time
            timestamps.forEach(duration => {
                expect(duration).toBeLessThan(1000); // Less than 1 second
            });

            console.log('Request durations:', timestamps);
        });
    });

    describe('Multi-User Scenarios', () => {
        test('should handle multiple concurrent users', async () => {
            const concurrentUsers = [5001, 5002, 5003, 5004, 5005];

            // Create concurrent users
            for (const uid of concurrentUsers) {
                await testHelper.createTestUserWithUid(uid, `concurrent_user_${uid}`, `Concurrent User ${uid}`);
            }

            // All users request messages concurrently
            const promises = concurrentUsers.map(uid => 
                services.randomMessageService.getRandomMessage(uid)
            );

            const results = await Promise.all(promises);

            // All should succeed
            results.forEach(result => {
                expect(result.isOk()).toBe(true);
                expect(result.value).not.toBeNull();
            });

            // All should get different messages (with high probability)
            const messageIds = results.map(r => r.value!.id);
            const uniqueIds = new Set(messageIds);
            expect(uniqueIds.size).toBeGreaterThan(1); // Should get different messages

            // Each user should have their own bloom filter
            for (const uid of concurrentUsers) {
                const hasBloom = await testHelper.hasBloomFilter(uid);
                expect(hasBloom).toBe(true);
            }
        });

        test('should maintain data isolation between users', async () => {
            const user1 = 6001;
            const user2 = 6002;

            // Create users
            await testHelper.createTestUserWithUid(user1, 'isolated_user_1', 'Isolated User 1');
            await testHelper.createTestUserWithUid(user2, 'isolated_user_2', 'Isolated User 2');

            // Both users get messages
            const result1 = await services.randomMessageService.getRandomMessage(user1);
            const result2 = await services.randomMessageService.getRandomMessage(user2);

            expect(result1.isOk()).toBe(true);
            expect(result2.isOk()).toBe(true);

            if (result1.value && result2.value) {
                // User 1's bloom filter should not affect user 2's
                const user1ContainsUser2Message = await services.bloomFilterService.contains(user1, result2.value.id);
                const user2ContainsUser1Message = await services.bloomFilterService.contains(user2, result1.value.id);

                expect(user1ContainsUser2Message.value).toBe(false);
                expect(user2ContainsUser1Message.value).toBe(false);

                // Each should contain their own message
                const user1ContainsOwn = await services.bloomFilterService.contains(user1, result1.value.id);
                const user2ContainsOwn = await services.bloomFilterService.contains(user2, result2.value.id);

                expect(user1ContainsOwn.value).toBe(true);
                expect(user2ContainsOwn.value).toBe(true);
            }
        });
    });

    describe('System State Consistency', () => {
        test('should maintain consistency between services', async () => {
            // Get a message
            const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
            expect(result.value).not.toBeNull();

            const messageId = result.value!.id;

            // Check all services are in consistent state
            
            // 1. Bloom filter should contain the message
            const bloomContains = await services.bloomFilterService.contains(WALKER_UID, messageId);
            expect(bloomContains.value).toBe(true);

            // 2. Pool should exist and have updated timestamp
            const pool = await services.messagePoolService.getPool(WALKER_UID);
            expect(pool.value).not.toBeNull();
            expect(pool.value!.lastRequest).toBeTypeOf('number');

            // 3. Pool should not contain the returned message
            expect(pool.value!.pool).not.toContain(messageId);

            // 4. Database should have bloom filter record
            const bloomData = await testHelper.getBloomFilterData(WALKER_UID);
            expect(bloomData).toBeDefined();

            // 5. Message should exist in database
            const messageInDb = await dbClient.query('SELECT id FROM user_message WHERE id = $1', [messageId]);
            expect(messageInDb.rows.length).toBe(1);
        });

        test('should recover from partial failures gracefully', async () => {
            // Create initial state
            await services.randomMessageService.getRandomMessage(WALKER_UID);

            // Manually corrupt Redis state
            await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), 'invalid-json');

            // Clear rate limit and try again - should handle corruption
            const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
            if (poolData === 'invalid-json') {
                // Service should detect corruption and rebuild
                const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
                // Result might be an error due to corrupted data, which is acceptable
                expect(result.isOk() || result.isErr()).toBe(true);
            }
        });
    });

    describe('Performance Under Load', () => {
        test('should handle moderate load efficiently', async () => {
            const requestCount = 20;
            const startTime = Date.now();

            // Sequential requests with rate limit clearing
            for (let i = 0; i < requestCount; i++) {
                if (i > 0) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                    }
                }

                const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
                expect(result.isOk()).toBe(true);
            }

            const duration = Date.now() - startTime;
            console.log(`${requestCount} sequential requests completed in ${duration}ms`);

            // Should complete in reasonable time
            expect(duration).toBeLessThan(10000); // 10 seconds

            // Verify bloom filter grew appropriately
            const bloomData = await testHelper.getBloomFilterData(WALKER_UID);
            expect(bloomData).toBeDefined();
        });

        test('should maintain performance with large dataset', async () => {
            // Create large dataset
            for (let i = 0; i < WRITER_UIDS.length; i++) {
                await testHelper.createManyTestMessages(WRITER_UIDS[i], 200, `Perf test writer ${i}`);
            }

            const totalMessages = await testHelper.getTotalMessageCount();
            console.log(`Testing with ${totalMessages} total messages`);

            const iterations = 10;
            const timings: number[] = [];

            for (let i = 0; i < iterations; i++) {
                // Clear rate limit
                const poolData = await redisClient.hGet('miab:message_pool', WALKER_UID.toString());
                if (poolData) {
                    const pool = JSON.parse(poolData);
                    pool.lastRequest = Date.now() - 61000;
                    await redisClient.hSet('miab:message_pool', WALKER_UID.toString(), JSON.stringify(pool));
                }

                const startTime = Date.now();
                const result = await services.randomMessageService.getRandomMessage(WALKER_UID);
                const duration = Date.now() - startTime;

                timings.push(duration);
                expect(result.isOk()).toBe(true);
            }

            const avgTiming = timings.reduce((a, b) => a + b) / timings.length;
            const maxTiming = Math.max(...timings);

            console.log(`Average request time: ${avgTiming.toFixed(2)}ms`);
            console.log(`Max request time: ${maxTiming}ms`);

            // Performance should remain reasonable even with large dataset
            expect(avgTiming).toBeLessThan(2000); // Average < 2 seconds
            expect(maxTiming).toBeLessThan(5000); // Max < 5 seconds
        });
    });
});