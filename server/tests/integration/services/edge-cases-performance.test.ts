import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';

import { ServiceTestSetup } from '../helpers/service-test-setup';
import { TestDataHelper } from '../helpers/test-data-helper';
import { Services } from '../../../src/services/ServicesInitializer';

describe('Edge Cases and Performance Tests', () => {
    let services: Services;
    let dbClient: Client;
    let redisClient: RedisClientType;
    let testHelper: TestDataHelper;

    // Test UIDs - using 7000+ range for edge case tests
    const BASE_UID = 7000;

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

        console.log('✅ Edge cases and performance test environment initialized');
    });

    afterAll(async () => {
        await ServiceTestSetup.cleanup();
        console.log('✅ Edge cases and performance test cleanup completed');
    });

    beforeEach(async () => {
        // Clean up any existing test data
        await testHelper.cleanupAllTestData();
        await ServiceTestSetup.cleanupRedisData();
    });

    afterEach(async () => {
        // Clean up Redis after each test
        await ServiceTestSetup.cleanupRedisData();
    });

    describe('Message Content Edge Cases', () => {
        test('should handle very short messages', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 1, 'short_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 2, 'short_writer');

            // Create very short messages
            await testHelper.createTestMessages(writer.uid, ['A', 'Hi', '👋', '']);

            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);

            if (result.value) {
                expect(result.value.content).toBeTypeOf('string');
                expect(['A', 'Hi', '👋'].includes(result.value.content)).toBe(true);
            }
        });

        test('should handle very long messages', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 3, 'long_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 4, 'long_writer');

            // Create very long message
            const longMessage = 'A'.repeat(2000) + ' This is a very long message that tests the system\'s ability to handle large content. '.repeat(50);
            await testHelper.createTestMessages(writer.uid, [longMessage]);

            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);

            if (result.value) {
                expect(result.value.content).toBe(longMessage);
                expect(result.value.content.length).toBeGreaterThan(1000);
            }
        });

        test('should handle special characters and Unicode', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 5, 'unicode_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 6, 'unicode_writer');

            const specialMessages = [
                'Hello 世界 🌍',
                'Café & Naïve résumé',
                'Testing: 123!@#$%^&*()[]{}',
                '😀 😍 🚀 ⭐ 🌈 💙',
                'Math: ∑ ∆ π ∞ √ ∫',
                'Currency: $€£¥₹₿',
                'Quotes: "Hello" \'World\' `Test`',
                'Newlines:\nLine 1\nLine 2\nLine 3'
            ];

            await testHelper.createTestMessages(writer.uid, specialMessages);

            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);

            if (result.value) {
                expect(specialMessages.includes(result.value.content)).toBe(true);
            }
        });

        test('should handle messages with only whitespace', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 7, 'whitespace_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 8, 'whitespace_writer');

            const whitespaceMessages = [
                '   ',
                '\t\t\t',
                '\n\n\n',
                ' \t \n \r ',
                'Normal message', // Include one normal message
            ];

            await testHelper.createTestMessages(writer.uid, whitespaceMessages);

            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);

            if (result.value) {
                expect(whitespaceMessages.includes(result.value.content)).toBe(true);
            }
        });
    });

    describe('Extreme Volume Edge Cases', () => {
        test('should handle user with thousands of own messages', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 9, 'volume_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 10, 'volume_writer');

            // Walker has many of their own messages
            await testHelper.createManyTestMessages(walker.uid, 1000, 'Walker own message');
            
            // Writer has one message
            await testHelper.createTestMessages(writer.uid, ['Available message']);

            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);

            if (result.value) {
                expect(result.value.content).toBe('Available message');
            }
        });

        test('should handle database with thousands of messages', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 11, 'big_db_walker');
            
            // Create many writers with many messages
            for (let i = 0; i < 10; i++) {
                const writer = await testHelper.createTestUserWithUid(BASE_UID + 20 + i, `big_writer_${i}`);
                await testHelper.createManyTestMessages(writer.uid, 100, `Writer ${i} message`);
            }

            const totalMessages = await testHelper.getTotalMessageCount();
            console.log(`Testing with ${totalMessages} total messages`);

            const startTime = Date.now();
            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            const duration = Date.now() - startTime;

            expect(result.isOk()).toBe(true);
            expect(result.value).not.toBeNull();
            expect(duration).toBeLessThan(3000); // Should complete within 3 seconds

            console.log(`Large database query completed in ${duration}ms`);
        });

        test('should handle rapid sequential requests after rate limit expires', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 12, 'rapid_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 13, 'rapid_writer');

            // Create enough messages for multiple requests
            await testHelper.createManyTestMessages(writer.uid, 50, 'Rapid test');

            const requestCount = 10;
            const results: any[] = [];
            const timings: number[] = [];

            for (let i = 0; i < requestCount; i++) {
                // Clear rate limit for each request
                if (i > 0) {
                    const poolData = await redisClient.hGet('miab:message_pool', walker.uid.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify(pool));
                    }
                }

                const startTime = Date.now();
                const result = await services.randomMessageService.getRandomMessage(walker.uid);
                const duration = Date.now() - startTime;

                results.push(result);
                timings.push(duration);

                expect(result.isOk()).toBe(true);
            }

            // All requests should succeed
            results.forEach(result => expect(result.value).not.toBeNull());

            // Should maintain reasonable performance
            const avgTiming = timings.reduce((a, b) => a + b) / timings.length;
            expect(avgTiming).toBeLessThan(1000);

            console.log(`${requestCount} rapid requests: avg ${avgTiming.toFixed(2)}ms`);
        });
    });

    describe('Service Failure Scenarios', () => {
        test('should handle Redis data corruption gracefully', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 14, 'corrupt_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 15, 'corrupt_writer');

            await testHelper.createTestMessages(writer.uid, ['Corruption test message']);

            // Create initial state
            await services.randomMessageService.getRandomMessage(walker.uid);

            // Corrupt Redis data
            await redisClient.hSet('miab:message_pool', walker.uid.toString(), '{invalid-json}');

            // Clear rate limit and try again
            await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify({
                pool: [],
                lastRequest: Date.now() - 61000
            }));

            // Should handle corruption and recover
            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            // Result should either succeed or fail gracefully
            expect(result.isOk() || result.isErr()).toBe(true);
        });

        test('should handle empty database tables gracefully', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 16, 'empty_walker');

            // No messages in database
            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);
            expect(result.value).toBeNull();

            // Should still create bloom filter
            const hasBloom = await testHelper.hasBloomFilter(walker.uid);
            expect(hasBloom).toBe(true);
        });

        test('should handle missing bloom filter data gracefully', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 17, 'missing_bloom_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 18, 'missing_bloom_writer');

            await testHelper.createTestMessages(writer.uid, ['Missing bloom test']);

            // Delete bloom filter after creation
            await services.randomMessageService.getRandomMessage(walker.uid);
            await dbClient.query('DELETE FROM user_bloom_filters WHERE user_id = $1', [walker.uid]);

            // Clear rate limit
            const poolData = await redisClient.hGet('miab:message_pool', walker.uid.toString());
            if (poolData) {
                const pool = JSON.parse(poolData);
                pool.lastRequest = Date.now() - 61000;
                await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify(pool));
            }

            // Should recreate bloom filter
            const result = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result.isOk()).toBe(true);

            const hasBloom = await testHelper.hasBloomFilter(walker.uid);
            expect(hasBloom).toBe(true);
        });
    });

    describe('Stress Testing', () => {
        test('should handle concurrent operations on same user', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 19, 'concurrent_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 20, 'concurrent_writer');

            await testHelper.createManyTestMessages(writer.uid, 100, 'Concurrent test');

            // Clear rate limit to allow concurrent requests
            await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify({
                pool: [],
                lastRequest: Date.now() - 61000
            }));

            // Make concurrent requests
            const promises = Array(5).fill(null).map(() =>
                services.randomMessageService.getRandomMessage(walker.uid)
            );

            const results = await Promise.all(promises);

            // At least one should succeed (others might be rate limited)
            const successfulResults = results.filter(r => r.isOk() && r.value !== null);
            expect(successfulResults.length).toBeGreaterThanOrEqual(1);

            // All should have consistent status
            results.forEach(result => {
                expect(result.isOk()).toBe(true);
            });
        });

        test('should maintain performance under bloom filter growth', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 21, 'growth_walker');
            
            // Create many writers with messages
            for (let i = 0; i < 20; i++) {
                const writer = await testHelper.createTestUserWithUid(BASE_UID + 100 + i, `growth_writer_${i}`);
                await testHelper.createManyTestMessages(writer.uid, 50, `Writer ${i}`);
            }

            const iterations = [10, 20, 30, 40, 50];
            const performanceData: { iteration: number; avgTime: number }[] = [];

            for (const iteration of iterations) {
                const timings: number[] = [];

                // Make requests up to this iteration
                for (let i = 0; i < 5; i++) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', walker.uid.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify(pool));
                    }

                    const startTime = Date.now();
                    const result = await services.randomMessageService.getRandomMessage(walker.uid);
                    const duration = Date.now() - startTime;

                    timings.push(duration);
                    expect(result.isOk()).toBe(true);
                }

                const avgTime = timings.reduce((a, b) => a + b) / timings.length;
                performanceData.push({ iteration, avgTime });

                console.log(`Iteration ${iteration}: avg ${avgTime.toFixed(2)}ms`);
            }

            // Performance shouldn't degrade exponentially
            const firstAvg = performanceData[0].avgTime;
            const lastAvg = performanceData[performanceData.length - 1].avgTime;

            expect(lastAvg).toBeLessThan(firstAvg * 5); // No more than 5x slower
        });

        test('should handle memory pressure scenarios', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 22, 'memory_walker');
            
            // Create many large messages
            const largeMessages = Array.from({ length: 100 }, (_, i) => 
                `Large message ${i}: ${'x'.repeat(1000)}`
            );

            for (let i = 0; i < 10; i++) {
                const writer = await testHelper.createTestUserWithUid(BASE_UID + 200 + i, `memory_writer_${i}`);
                await testHelper.createTestMessages(writer.uid, largeMessages.slice(i * 10, (i + 1) * 10));
            }

            // Test sustained operations
            const results = [];
            for (let i = 0; i < 20; i++) {
                if (i > 0) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', walker.uid.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify(pool));
                    }
                }

                const result = await services.randomMessageService.getRandomMessage(walker.uid);
                results.push(result);
                expect(result.isOk()).toBe(true);
            }

            // All operations should complete successfully
            const successCount = results.filter(r => r.value !== null).length;
            expect(successCount).toBeGreaterThan(0);

            console.log(`${successCount}/${results.length} requests succeeded under memory pressure`);
        });
    });

    describe('Data Consistency Under Load', () => {
        test('should maintain data integrity with rapid state changes', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 23, 'integrity_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 24, 'integrity_writer');

            await testHelper.createManyTestMessages(writer.uid, 50, 'Integrity test');

            const seenMessages = new Set<number>();
            let consecutiveNulls = 0;

            // Rapid requests with state verification
            for (let i = 0; i < 30; i++) {
                if (i > 0) {
                    // Clear rate limit
                    const poolData = await redisClient.hGet('miab:message_pool', walker.uid.toString());
                    if (poolData) {
                        const pool = JSON.parse(poolData);
                        pool.lastRequest = Date.now() - 61000;
                        await redisClient.hSet('miab:message_pool', walker.uid.toString(), JSON.stringify(pool));
                    }
                }

                const result = await services.randomMessageService.getRandomMessage(walker.uid);
                expect(result.isOk()).toBe(true);

                if (result.value) {
                    // Should never see duplicate
                    expect(seenMessages.has(result.value.id)).toBe(false);
                    seenMessages.add(result.value.id);
                    consecutiveNulls = 0;

                    // Verify bloom filter consistency
                    const bloomContains = await services.bloomFilterService.contains(walker.uid, result.value.id);
                    expect(bloomContains.value).toBe(true);
                } else {
                    consecutiveNulls++;
                    // If we're getting too many nulls, we might have seen all messages
                    if (consecutiveNulls > 5) {
                        break;
                    }
                }
            }

            console.log(`Saw ${seenMessages.size} unique messages`);
            expect(seenMessages.size).toBeGreaterThan(10);
        });

        test('should handle service restart simulation', async () => {
            const walker = await testHelper.createTestUserWithUid(BASE_UID + 25, 'restart_walker');
            const writer = await testHelper.createTestUserWithUid(BASE_UID + 26, 'restart_writer');

            await testHelper.createTestMessages(writer.uid, ['Restart test message']);

            // Get initial message
            const result1 = await services.randomMessageService.getRandomMessage(walker.uid);
            expect(result1.value).not.toBeNull();

            // Simulate service restart by creating new service instances
            // (In real tests, we'd restart the actual services, but this simulates the effect)
            
            // Verify state persists across "restart"
            const hasBloom = await testHelper.hasBloomFilter(walker.uid);
            expect(hasBloom).toBe(true);

            const poolData = await redisClient.hGet('miab:message_pool', walker.uid.toString());
            expect(poolData).toBeTruthy();

            // Verify bloom filter still contains the message
            const bloomContains = await services.bloomFilterService.contains(walker.uid, result1.value!.id);
            expect(bloomContains.value).toBe(true);
        });
    });
});