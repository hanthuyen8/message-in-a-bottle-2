import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';

import { ServiceTestSetup } from '../helpers/service-test-setup';
import { TestDataHelper } from '../helpers/test-data-helper';
import { Services } from '../../../src/services/ServicesInitializer';
import IMessagePoolService, { MessagePool } from '../../../src/services/IMessagePoolService';

describe('MessagePoolService Integration Tests', () => {
    let services: Services;
    let dbClient: Client;
    let redisClient: RedisClientType;
    let testHelper: TestDataHelper;
    let messagePoolService: IMessagePoolService;

    // Test UIDs - using 3000+ range for pool tests
    const TEST_USER_UID = 3001;
    const TEST_USER2_UID = 3002;
    const TEST_USER3_UID = 3003;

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
        messagePoolService = services.messagePoolService;

        console.log('✅ MessagePoolService test environment initialized');
    });

    afterAll(async () => {
        await ServiceTestSetup.cleanup();
        console.log('✅ MessagePoolService test cleanup completed');
    });

    beforeEach(async () => {
        // Clean up any existing test data
        await testHelper.cleanupAllTestData();
        await ServiceTestSetup.cleanupRedisData();
        
        // Create fresh test users for each test
        await testHelper.createTestUserWithUid(TEST_USER_UID, 'pool_test_user', 'Pool Test User');
        await testHelper.createTestUserWithUid(TEST_USER2_UID, 'pool_test_user2', 'Pool Test User 2');
        await testHelper.createTestUserWithUid(TEST_USER3_UID, 'pool_test_user3', 'Pool Test User 3');
    });

    afterEach(async () => {
        // Clean up Redis after each test
        await ServiceTestSetup.cleanupRedisData();
    });

    describe('Pool Management', () => {
        test('should create and retrieve message pool', async () => {
            const messageIds = [100, 200, 300, 400, 500];

            // Update pool
            const updateResult = await messagePoolService.updatePool(TEST_USER_UID, messageIds);
            expect(updateResult.isOk()).toBe(true);

            // Retrieve pool
            const getResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(getResult.isOk()).toBe(true);
            expect(getResult.value).not.toBeNull();

            if (getResult.value) {
                expect(getResult.value.pool).toEqual(messageIds);
                expect(getResult.value.lastRequest).toBeTypeOf('number');
            }
        });

        test('should return null for non-existent pool', async () => {
            const result = await messagePoolService.getPool(TEST_USER_UID);
            expect(result.isOk()).toBe(true);
            expect(result.value).toBeNull();
        });

        test('should update existing pool', async () => {
            // Create initial pool
            await messagePoolService.updatePool(TEST_USER_UID, [100, 200, 300]);

            // Update with new pool
            const newMessageIds = [400, 500, 600, 700];
            const updateResult = await messagePoolService.updatePool(TEST_USER_UID, newMessageIds);
            expect(updateResult.isOk()).toBe(true);

            // Verify update
            const getResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(getResult.isOk()).toBe(true);
            expect(getResult.value?.pool).toEqual(newMessageIds);
        });

        test('should preserve lastRequest timestamp when updating pool', async () => {
            // Create initial pool
            await messagePoolService.updatePool(TEST_USER_UID, [100, 200]);
            
            const initialGet = await messagePoolService.getPool(TEST_USER_UID);
            const initialTimestamp = initialGet.value?.lastRequest;

            // Wait a bit and update pool
            await new Promise(resolve => setTimeout(resolve, 10));
            await messagePoolService.updatePool(TEST_USER_UID, [300, 400]);

            const updatedGet = await messagePoolService.getPool(TEST_USER_UID);
            
            // lastRequest should be preserved from initial creation
            expect(updatedGet.value?.lastRequest).toBe(initialTimestamp);
        });
    });

    describe('Pick Random Functionality', () => {
        test('should pick random message from pool', () => {
            const pool = [100, 200, 300, 400, 500];
            const originalLength = pool.length;

            const pickedR = messagePoolService.pickRandom(pool);
            const picked = pickedR._unsafeUnwrap();

            // Should return a valid message ID
            expect(picked).toBeTypeOf('number');
            expect([100, 200, 300, 400, 500]).toContain(picked);

            // Pool should be reduced by 1
            expect(pool.length).toBe(originalLength - 1);

            // Picked message should no longer be in pool
            expect(pool).not.toContain(picked);
        });

        test('should handle single message pool', () => {
            const pool = [123];
            const picked = messagePoolService.pickRandom(pool);

            expect(picked._unsafeUnwrap()).toBe(123);
            expect(pool.length).toBe(0);
        });

        test('should throw error for empty pool', () => {
            const pool: number[] = [];

            const result = messagePoolService.pickRandom(pool);
            expect(result.isErr()).toBe(true);
        });

        test('should provide good randomness distribution', () => {
            const messageIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
            const pickCounts = new Map<number, number>();

            // Initialize counts
            messageIds.forEach(id => pickCounts.set(id, 0));

            // Pick many times
            const iterations = 1000;
            for (let i = 0; i < iterations; i++) {
                const pool = [...messageIds]; // Fresh copy each time
                const pickedR = messagePoolService.pickRandom(pool);
                const picked = pickedR._unsafeUnwrap();
                pickCounts.set(picked, pickCounts.get(picked)! + 1);
            }

            // Each message should be picked at least some times (rough distribution check)
            const minExpected = iterations * 0.05; // At least 5% of the time
            pickCounts.forEach((count, messageId) => {
                expect(count).toBeGreaterThan(minExpected);
            });

            console.log('Pick distribution:', Object.fromEntries(pickCounts));
        });
    });

    describe('Rate Limiting', () => {
        test('should detect rate limit when requests are too frequent', async () => {
            // Update last request to now
            await messagePoolService.updateLastRequest(TEST_USER_UID);

            // Check rate limit immediately
            const result = await messagePoolService.checkRateLimit(TEST_USER_UID);
            expect(result.isOk()).toBe(true);
            expect(result.value).toBe(false); // Should be rate limited
        });

        test('should allow request after rate limit period', async () => {
            // Create pool with old timestamp
            const oldTimestamp = Date.now() - 61000; // 61 seconds ago
            const pool: MessagePool = {
                pool: [100, 200, 300],
                lastRequest: oldTimestamp
            };

            await redisClient.hSet('miab:message_pool', TEST_USER_UID.toString(), JSON.stringify(pool));

            // Check rate limit
            const result = await messagePoolService.checkRateLimit(TEST_USER_UID);
            expect(result.isOk()).toBe(true);
            expect(result.value).toBe(true); // Should be allowed
        });

        test('should return true for user with no previous requests', async () => {
            // No pool exists for this user
            const result = await messagePoolService.checkRateLimit(TEST_USER_UID);
            expect(result.isOk()).toBe(true);
            expect(result.value).toBe(true); // Should be allowed
        });

        test('should update last request timestamp', async () => {
            const timestampBefore = Date.now();

            const result = await messagePoolService.updateLastRequest(TEST_USER_UID);
            expect(result.isOk()).toBe(true);

            // Verify timestamp was updated
            const poolResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(poolResult.isOk()).toBe(true);
            expect(poolResult.value).not.toBeNull();

            if (poolResult.value) {
                expect(poolResult.value.lastRequest).toBeGreaterThanOrEqual(timestampBefore);
                expect(poolResult.value.lastRequest).toBeLessThanOrEqual(Date.now());
            }
        });

        test('should preserve pool when updating last request', async () => {
            // Create initial pool
            const initialPool = [100, 200, 300];
            await messagePoolService.updatePool(TEST_USER_UID, initialPool);

            // Update last request
            await messagePoolService.updateLastRequest(TEST_USER_UID);

            // Verify pool is preserved
            const poolResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(poolResult.value?.pool).toEqual(initialPool);
        });
    });

    describe('Multiple Users', () => {
        test('should maintain separate pools for different users', async () => {
            // Create different pools for different users
            await messagePoolService.updatePool(TEST_USER_UID, [100, 200]);
            await messagePoolService.updatePool(TEST_USER2_UID, [300, 400]);
            await messagePoolService.updatePool(TEST_USER3_UID, [500, 600]);

            // Verify each user has their own pool
            const pool1 = await messagePoolService.getPool(TEST_USER_UID);
            const pool2 = await messagePoolService.getPool(TEST_USER2_UID);
            const pool3 = await messagePoolService.getPool(TEST_USER3_UID);

            expect(pool1.value?.pool).toEqual([100, 200]);
            expect(pool2.value?.pool).toEqual([300, 400]);
            expect(pool3.value?.pool).toEqual([500, 600]);
        });

        test('should maintain separate rate limits for different users', async () => {
            // Update last request for one user
            await messagePoolService.updateLastRequest(TEST_USER_UID);

            // Check rate limits
            const rateLimited = await messagePoolService.checkRateLimit(TEST_USER_UID);
            const notRateLimited = await messagePoolService.checkRateLimit(TEST_USER2_UID);

            expect(rateLimited.value).toBe(false); // Should be rate limited
            expect(notRateLimited.value).toBe(true); // Should not be rate limited
        });

        test('should handle concurrent operations on different users', async () => {
            const promises = [
                messagePoolService.updatePool(TEST_USER_UID, [100, 101, 102]),
                messagePoolService.updatePool(TEST_USER2_UID, [200, 201, 202]),
                messagePoolService.updatePool(TEST_USER3_UID, [300, 301, 302])
            ];

            const results = await Promise.all(promises);
            results.forEach(result => {
                expect(result.isOk()).toBe(true);
            });

            // Verify all pools were created correctly
            const getPools = await Promise.all([
                messagePoolService.getPool(TEST_USER_UID),
                messagePoolService.getPool(TEST_USER2_UID),
                messagePoolService.getPool(TEST_USER3_UID)
            ]);

            expect(getPools[0].value?.pool).toEqual([100, 101, 102]);
            expect(getPools[1].value?.pool).toEqual([200, 201, 202]);
            expect(getPools[2].value?.pool).toEqual([300, 301, 302]);
        });
    });

    describe('Redis Data Integrity', () => {
        test('should handle Redis hash structure correctly', async () => {
            await messagePoolService.updatePool(TEST_USER_UID, [100, 200, 300]);

            // Check Redis data directly
            const redisData = await redisClient.hGet('miab:message_pool', TEST_USER_UID.toString());
            expect(redisData).toBeTruthy();

            if (redisData) {
                const parsed = JSON.parse(redisData);
                expect(parsed.pool).toEqual([100, 200, 300]);
                expect(parsed.lastRequest).toBeTypeOf('number');
            }
        });

        test('should handle corrupted Redis data gracefully', async () => {
            // Insert invalid JSON into Redis
            await redisClient.hSet('miab:message_pool', TEST_USER_UID.toString(), 'invalid-json');

            // Should handle gracefully
            const result = await messagePoolService.getPool(TEST_USER_UID);
            expect(result.isErr()).toBe(true);
        });

        test('should handle empty Redis data', async () => {
            // Insert empty string
            await redisClient.hSet('miab:message_pool', TEST_USER_UID.toString(), '');

            const result = await messagePoolService.getPool(TEST_USER_UID);
            expect(result.value).toBe(null);
        });
    });

    describe('Edge Cases', () => {
        test('should handle empty pool', async () => {
            const result = await messagePoolService.updatePool(TEST_USER_UID, []);
            expect(result.isOk()).toBe(true);

            const getResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(getResult.value?.pool).toEqual([]);
        });

        test('should handle large pools', async () => {
            const largePool = Array.from({ length: 1000 }, (_, i) => i + 1);

            const updateResult = await messagePoolService.updatePool(TEST_USER_UID, largePool);
            expect(updateResult.isOk()).toBe(true);

            const getResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(getResult.value?.pool).toEqual(largePool);
        });

        test('should handle negative message IDs', async () => {
            const poolWithNegative = [-1, -2, 0, 1, 2];

            const result = await messagePoolService.updatePool(TEST_USER_UID, poolWithNegative);
            expect(result.isOk()).toBe(true);

            const getResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(getResult.value?.pool).toEqual(poolWithNegative);
        });

        test('should handle duplicate message IDs', async () => {
            const poolWithDuplicates = [1, 2, 2, 3, 3, 3];

            const result = await messagePoolService.updatePool(TEST_USER_UID, poolWithDuplicates);
            expect(result.isOk()).toBe(true);

            const getResult = await messagePoolService.getPool(TEST_USER_UID);
            expect(getResult.value?.pool).toEqual(poolWithDuplicates);
        });
    });

    describe('Performance', () => {
        test('should handle rapid pool operations efficiently', async () => {
            const operationCount = 100;
            const startTime = Date.now();

            // Rapid updates
            for (let i = 0; i < operationCount; i++) {
                const pool = Array.from({ length: 10 }, (_, j) => i * 10 + j);
                await messagePoolService.updatePool(TEST_USER_UID, pool);
            }

            const updateDuration = Date.now() - startTime;

            // Rapid retrievals
            const retrievalStartTime = Date.now();
            for (let i = 0; i < operationCount; i++) {
                await messagePoolService.getPool(TEST_USER_UID);
            }
            const retrievalDuration = Date.now() - retrievalStartTime;

            console.log(`${operationCount} updates completed in ${updateDuration}ms`);
            console.log(`${operationCount} retrievals completed in ${retrievalDuration}ms`);

            // Should complete in reasonable time
            expect(updateDuration).toBeLessThan(5000); // 5 seconds
            expect(retrievalDuration).toBeLessThan(2000); // 2 seconds
        });

        test('should handle multiple concurrent users efficiently', async () => {
            const userCount = 50;
            const userIds = Array.from({ length: userCount }, (_, i) => 4000 + i);

            const startTime = Date.now();

            // Concurrent operations for different users
            const promises = userIds.map(uid => 
                messagePoolService.updatePool(uid, [uid * 10, uid * 10 + 1, uid * 10 + 2])
            );

            await Promise.all(promises);

            const duration = Date.now() - startTime;
            console.log(`${userCount} concurrent pool updates completed in ${duration}ms`);

            // Should handle concurrent operations efficiently
            expect(duration).toBeLessThan(3000); // 3 seconds

            // Verify all pools were created correctly
            const getPromises = userIds.map(uid => messagePoolService.getPool(uid));
            const results = await Promise.all(getPromises);

            results.forEach((result, index) => {
                const uid = userIds[index];
                expect(result.value?.pool).toEqual([uid * 10, uid * 10 + 1, uid * 10 + 2]);
            });
        });
    });
});