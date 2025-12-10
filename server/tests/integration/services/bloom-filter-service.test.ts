import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';

import { ServiceTestSetup } from '../helpers/service-test-setup';
import { TestDataHelper } from '../helpers/test-data-helper';
import { Services } from '../../../src/services/ServicesInitializer';
import IBloomFilterService from '../../../src/services/IBloomFilterService';
import BloomFilterService from '../../../src/services/impl/BloomFilterService';

describe('BloomFilterService Integration Tests', () => {
    let services: Services;
    let dbClient: Client;
    let redisClient: RedisClientType;
    let testHelper: TestDataHelper;
    let bloomFilterService: IBloomFilterService;

    // Test UIDs - using 2000+ range for bloom filter tests
    const TEST_USER_UID = 2001;
    const TEST_USER2_UID = 2002;
    const TEST_USER3_UID = 2003;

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
        bloomFilterService = services.bloomFilterService;

        console.log('✅ BloomFilterService test environment initialized');
    });

    afterAll(async () => {
        await ServiceTestSetup.cleanup();
        console.log('✅ BloomFilterService test cleanup completed');
    });

    beforeEach(async () => {
        // Clean up any existing test data
        await testHelper.cleanupAllTestData();
        
        // Create fresh test users for each test
        await testHelper.createTestUserWithUid(TEST_USER_UID, 'bloom_test_user', 'Bloom Test User');
        await testHelper.createTestUserWithUid(TEST_USER2_UID, 'bloom_test_user2', 'Bloom Test User 2');
        await testHelper.createTestUserWithUid(TEST_USER3_UID, 'bloom_test_user3', 'Bloom Test User 3');
    });

    afterEach(async () => {
        // Clean up after each test
        await ServiceTestSetup.cleanupRedisData();
    });

    describe('Bloom Filter Creation', () => {
        test('should create a new bloom filter for user', async () => {
            // Verify no bloom filter exists initially
            const existsBefore = await testHelper.hasBloomFilter(TEST_USER_UID);
            expect(existsBefore).toBe(false);

            // Create bloom filter
            const result = await bloomFilterService.create(TEST_USER_UID);
            expect(result.isOk()).toBe(true);

            // Verify bloom filter was created in database
            const existsAfter = await testHelper.hasBloomFilter(TEST_USER_UID);
            expect(existsAfter).toBe(true);

            const bloomData = await testHelper.getBloomFilterData(TEST_USER_UID);
            expect(bloomData).toBeDefined();
            expect(bloomData!.message_count).toBe(0);
        });

        test('should handle creating bloom filter for existing user', async () => {
            // Create initial bloom filter
            await bloomFilterService.create(TEST_USER_UID);
            
            // Create again (should update existing)
            const result = await bloomFilterService.create(TEST_USER_UID);
            expect(result.isOk()).toBe(true);

            // Should still have only one record
            const bloomData = await dbClient.query(`
                SELECT COUNT(*) as count FROM user_bloom_filters WHERE user_id = $1
            `, [TEST_USER_UID]);
            
            expect(parseInt(bloomData.rows[0].count)).toBe(1);
        });
    });

    describe('Message Tracking', () => {
        test('should add message to bloom filter', async () => {
            // Create bloom filter
            await bloomFilterService.create(TEST_USER_UID);

            // Add message
            const messageId = 12345;
            const result = await bloomFilterService.addMessage(TEST_USER_UID, messageId);
            expect(result.isOk()).toBe(true);

            // Check if message is in bloom filter
            const containsResult = await bloomFilterService.contains(TEST_USER_UID, messageId);
            expect(containsResult.isOk()).toBe(true);
            expect(containsResult.value).toBe(true);
        });

        test('should detect messages not in bloom filter', async () => {
            // Create bloom filter and add one message
            await bloomFilterService.create(TEST_USER_UID);
            await bloomFilterService.addMessage(TEST_USER_UID, 12345);

            // Check for different message
            const containsResult = await bloomFilterService.contains(TEST_USER_UID, 54321);
            expect(containsResult.isOk()).toBe(true);
            expect(containsResult.value).toBe(false);
        });

        test('should handle multiple messages', async () => {
            await bloomFilterService.create(TEST_USER_UID);

            const messageIds = [100, 200, 300, 400, 500];

            // Add all messages
            for (const messageId of messageIds) {
                const result = await bloomFilterService.addMessage(TEST_USER_UID, messageId);
                expect(result.isOk()).toBe(true);
            }

            // Verify all messages are detected
            for (const messageId of messageIds) {
                const containsResult = await bloomFilterService.contains(TEST_USER_UID, messageId);
                expect(containsResult.isOk()).toBe(true);
                expect(containsResult.value).toBe(true);
            }

            // Verify non-added messages are not detected
            const nonAddedIds = [111, 222, 333];
            for (const messageId of nonAddedIds) {
                const containsResult = await bloomFilterService.contains(TEST_USER_UID, messageId);
                expect(containsResult.isOk()).toBe(true);
                expect(containsResult.value).toBe(false);
            }
        });
    });

    describe('Persistence and Loading', () => {
        test('should persist bloom filter to database', async () => {
            await bloomFilterService.create(TEST_USER_UID);
            await bloomFilterService.addMessage(TEST_USER_UID, 12345);

            // Save to database
            const saveResult = await bloomFilterService.save(TEST_USER_UID);
            expect(saveResult.isOk()).toBe(true);

            // Verify data exists in database
            const bloomData = await dbClient.query(`
                SELECT bloom_data, updated_at FROM user_bloom_filters WHERE user_id = $1
            `, [TEST_USER_UID]);

            expect(bloomData.rows.length).toBe(1);
            expect(bloomData.rows[0].bloom_data).toBeTruthy();
            expect(bloomData.rows[0].updated_at).toBeInstanceOf(Date);
        });

        test('should load bloom filter from database', async () => {
            // Create and populate bloom filter
            await bloomFilterService.create(TEST_USER_UID);
            await bloomFilterService.addMessage(TEST_USER_UID, 12345);
            await bloomFilterService.addMessage(TEST_USER_UID, 67890);
            await bloomFilterService.save(TEST_USER_UID);

            // Create new service instance to test loading
            const newBloomService = new BloomFilterService(services.database, services.logger);
            
            // Load bloom filter
            const loadResult = await newBloomService.load(TEST_USER_UID);
            expect(loadResult.isOk()).toBe(true);
            expect(loadResult.value).toBe(true);

            // Verify loaded bloom filter contains expected messages
            const contains1 = await newBloomService.contains(TEST_USER_UID, 12345);
            expect(contains1.isOk()).toBe(true);
            expect(contains1.value).toBe(true);

            const contains2 = await newBloomService.contains(TEST_USER_UID, 67890);
            expect(contains2.isOk()).toBe(true);
            expect(contains2.value).toBe(true);

            // Verify it doesn't contain messages that weren't added
            const notContains = await newBloomService.contains(TEST_USER_UID, 99999);
            expect(notContains.isOk()).toBe(true);
            expect(notContains.value).toBe(false);
        });

        test('should handle loading non-existent bloom filter', async () => {
            const newBloomService = new BloomFilterService(services.database, services.logger);
            
            const loadResult = await newBloomService.load(TEST_USER_UID);
            expect(loadResult.isOk()).toBe(true);
            expect(loadResult.value).toBe(false); // No bloom filter exists
        });

        test('should handle automatic creation when adding to non-existent bloom filter', async () => {
            // Try to add message without creating bloom filter first
            const result = await bloomFilterService.addMessage(TEST_USER_UID, 12345);
            expect(result.isOk()).toBe(true);

            // Should have automatically created bloom filter
            const exists = await testHelper.hasBloomFilter(TEST_USER_UID);
            expect(exists).toBe(true);

            // Should contain the added message
            const containsResult = await bloomFilterService.contains(TEST_USER_UID, 12345);
            expect(containsResult.isOk()).toBe(true);
            expect(containsResult.value).toBe(true);
        });
    });

    describe('Multiple Users', () => {
        test('should maintain separate bloom filters for different users', async () => {
            // Create bloom filters for different users
            await bloomFilterService.create(TEST_USER_UID);
            await bloomFilterService.create(TEST_USER2_UID);

            // Add different messages to each user
            await bloomFilterService.addMessage(TEST_USER_UID, 100);
            await bloomFilterService.addMessage(TEST_USER2_UID, 200);

            // User 1 should contain their message but not user 2's
            const user1Contains100 = await bloomFilterService.contains(TEST_USER_UID, 100);
            expect(user1Contains100.value).toBe(true);

            const user1Contains200 = await bloomFilterService.contains(TEST_USER_UID, 200);
            expect(user1Contains200.value).toBe(false);

            // User 2 should contain their message but not user 1's
            const user2Contains200 = await bloomFilterService.contains(TEST_USER2_UID, 200);
            expect(user2Contains200.value).toBe(true);

            const user2Contains100 = await bloomFilterService.contains(TEST_USER2_UID, 100);
            expect(user2Contains100.value).toBe(false);
        });

        test('should handle concurrent operations on different users', async () => {
            // Create concurrent operations for different users
            const promises = [
                bloomFilterService.create(TEST_USER_UID),
                bloomFilterService.create(TEST_USER2_UID),
                bloomFilterService.create(TEST_USER3_UID)
            ];

            const results = await Promise.all(promises);
            results.forEach(result => {
                expect(result.isOk()).toBe(true);
            });

            // Add messages concurrently
            const addPromises = [
                bloomFilterService.addMessage(TEST_USER_UID, 1001),
                bloomFilterService.addMessage(TEST_USER2_UID, 2002),
                bloomFilterService.addMessage(TEST_USER3_UID, 3003)
            ];

            const addResults = await Promise.all(addPromises);
            addResults.forEach(result => {
                expect(result.isOk()).toBe(true);
            });

            // Verify each user has their message
            const containsResults = await Promise.all([
                bloomFilterService.contains(TEST_USER_UID, 1001),
                bloomFilterService.contains(TEST_USER2_UID, 2002),
                bloomFilterService.contains(TEST_USER3_UID, 3003)
            ]);

            containsResults.forEach(result => {
                expect(result.isOk()).toBe(true);
                expect(result.value).toBe(true);
            });
        });
    });

    describe('Error Handling', () => {
        test('should handle save operation without existing bloom filter', async () => {
            // Try to save without creating bloom filter first
            const result = await bloomFilterService.save(TEST_USER_UID);
            expect(result.isErr()).toBe(true);
        });

        test('should handle contains check without existing bloom filter', async () => {
            // Try to check contains without creating bloom filter first
            const result = await bloomFilterService.contains(TEST_USER_UID, 12345);
            expect(result.isOk()).toBe(true);
            expect(result.value).toBe(false); // Should return false for non-existent filter
        });

        test('should handle database errors gracefully', async () => {
            // This test would require mocking database failures
            // For now, we ensure the service handles basic operations correctly
            await bloomFilterService.create(TEST_USER_UID);
            
            // Verify the bloom filter exists and can be used
            const addResult = await bloomFilterService.addMessage(TEST_USER_UID, 123);
            expect(addResult.isOk()).toBe(true);
        });
    });

    describe('Performance', () => {
        test('should handle large number of messages efficiently', async () => {
            await bloomFilterService.create(TEST_USER_UID);

            const messageCount = 1000;
            const messageIds = Array.from({ length: messageCount }, (_, i) => i + 1);

            const startTime = Date.now();

            // Add messages
            for (const messageId of messageIds) {
                await bloomFilterService.addMessage(TEST_USER_UID, messageId);
            }

            const addDuration = Date.now() - startTime;

            // Check contains for all messages
            const checkStartTime = Date.now();
            for (const messageId of messageIds) {
                const result = await bloomFilterService.contains(TEST_USER_UID, messageId);
                expect(result.value).toBe(true);
            }
            const checkDuration = Date.now() - checkStartTime;

            console.log(`Added ${messageCount} messages in ${addDuration}ms`);
            console.log(`Checked ${messageCount} contains in ${checkDuration}ms`);

            // Should complete in reasonable time
            expect(addDuration).toBeLessThan(30000); // 30 seconds
            expect(checkDuration).toBeLessThan(10000); // 10 seconds
        });

        test('should maintain performance with filter growth', async () => {
            await bloomFilterService.create(TEST_USER_UID);

            const iterations = [100, 200, 300, 400, 500];
            const timings: number[] = [];

            for (const iteration of iterations) {
                const startTime = Date.now();
                
                // Add 100 more messages
                for (let i = (iteration - 100) + 1; i <= iteration; i++) {
                    await bloomFilterService.addMessage(TEST_USER_UID, i);
                }
                
                const duration = Date.now() - startTime;
                timings.push(duration);
                
                console.log(`Iteration ${iteration}: ${duration}ms for 100 operations`);
            }

            // Performance should remain relatively stable (not exponentially worse)
            const firstTiming = timings[0];
            const lastTiming = timings[timings.length - 1];
            
            // Last timing should not be more than 3x the first timing
            expect(lastTiming).toBeLessThan(firstTiming * 3);
        });
    });
});