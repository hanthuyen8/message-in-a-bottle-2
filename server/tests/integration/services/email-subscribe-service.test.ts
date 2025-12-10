import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { Client } from 'pg';
import { createClient, RedisClientType } from 'redis';

import { ServiceTestSetup } from '../helpers/service-test-setup';
import { TestDataHelper } from '../helpers/test-data-helper';
import { Services } from '../../../src/services/ServicesInitializer';

describe('EmailSubscribeService Integration Tests', () => {
    let services: Services;
    let dbClient: Client;
    let redisClient: RedisClientType;
    let testHelper: TestDataHelper;

    // Test UIDs - using 7000+ range for email tests
    const TEST_UID = 7001;
    const TEST_EMAIL = 'nhannh@gmail.com';

    beforeAll(async () => {
        // Validate test environment
        ServiceTestSetup.validateTestEnvironment();

        // Validate that RESEND_API_TOKEN exists for email testing
        if (!process.env.RESEND_API_TOKEN) {
            throw new Error('RESEND_API_TOKEN is required for email integration tests');
        }

        // Initialize services with real connections
        const setup = await ServiceTestSetup.initialize();
        services = setup.services;
        dbClient = setup.dbClient;
        redisClient = setup.redisClient;

        // Initialize helpers
        const xorKey = parseInt(process.env.XOR_KEY!, 10);
        testHelper = new TestDataHelper(dbClient, xorKey);

        console.log('✅ Email subscribe service test environment initialized');
    });

    afterAll(async () => {
        await ServiceTestSetup.cleanup();
        console.log('✅ Email subscribe service test cleanup completed');
    });

    beforeEach(async () => {
        // Clean up any existing test data
        await testHelper.cleanupAllTestData();
        await ServiceTestSetup.cleanupRedisData();

        // Create test user
        await testHelper.createTestUserWithUid(TEST_UID, 'email_test_user', 'Email Test User');
    });

    afterEach(async () => {
        // Clean up Redis and database after each test
        await ServiceTestSetup.cleanupRedisData();
        await testHelper.cleanupAllTestData();
    });

    describe('sendWelcomeEmail', () => {
        test('should send welcome email in English to mail', async () => {
            console.log('🔄 Testing sendWelcomeEmail with English template...');

            // Generate a unique unsubscribe token
            const unsubscribeToken = 'test-token-' + Date.now();

            // Send welcome email
            const result = await services.emailSubscribeService.sendWelcomeEmail(
                TEST_EMAIL,
                'en', // English
                unsubscribeToken
            );

            // Verify the operation was successful
            expect(result.isOk()).toBe(true);

            if (result.isOk()) {
                console.log('✅ English welcome email sent successfully to', TEST_EMAIL);
            } else {
                console.error('❌ Failed to send English welcome email:', result.error.message);
                throw new Error(`Failed to send welcome email: ${result.error.message}`);
            }
        });

        test('should send welcome email in Vietnamese to mail', async () => {
            console.log('🔄 Testing sendWelcomeEmail with Vietnamese template...');

            // Generate a unique unsubscribe token
            const unsubscribeToken = 'test-token-vi-' + Date.now();

            // Send welcome email
            const result = await services.emailSubscribeService.sendWelcomeEmail(
                TEST_EMAIL,
                'vi', // Vietnamese
                unsubscribeToken
            );

            // Verify the operation was successful
            expect(result.isOk()).toBe(true);

            if (result.isOk()) {
                console.log('✅ Vietnamese welcome email sent successfully to', TEST_EMAIL);
            } else {
                console.error('❌ Failed to send Vietnamese welcome email:', result.error.message);
                throw new Error(`Failed to send welcome email: ${result.error.message}`);
            }
        });

        test('should handle missing email templates gracefully', async () => {
            console.log('🔄 Testing sendWelcomeEmail with invalid language...');

            const unsubscribeToken = 'test-token-invalid-' + Date.now();

            // Try to send email with unsupported language (should default to English)
            const result = await services.emailSubscribeService.sendWelcomeEmail(
                TEST_EMAIL,
                'invalid-lang',
                unsubscribeToken
            );

            // Should still work (defaults to English template)
            expect(result.isOk()).toBe(true);

            if (result.isOk()) {
                console.log('✅ Email with invalid language handled successfully (defaulted to English)');
            }
        });

        test('should fail gracefully with invalid email address', async () => {
            console.log('🔄 Testing sendWelcomeEmail with invalid email address...');

            const unsubscribeToken = 'test-token-invalid-email-' + Date.now();

            // Try to send email to invalid address
            const result = await services.emailSubscribeService.sendWelcomeEmail(
                'invalid-email-address',
                'en',
                unsubscribeToken
            );

            // Should fail with API error
            expect(result.isErr()).toBe(true);

            if (result.isErr()) {
                console.log('✅ Invalid email address handled correctly:', result.error.message);
            }
        });
    });

    describe('Full subscription flow with email', () => {
        test('should complete subscription and send welcome email to mail', async () => {
            console.log('🔄 Testing complete subscription flow with email sending...');

            // Subscribe user with email
            const subscribeResult = await services.emailSubscribeService.subscribe(
                TEST_UID,
                TEST_EMAIL,
                'en'
            );

            // Verify subscription was successful
            expect(subscribeResult.isOk()).toBe(true);

            if (subscribeResult.isOk()) {
                console.log('✅ User subscription completed successfully');

                // Verify subscription was created in database
                const subscriptionResult = await services.emailSubscribeService.getSubscription(TEST_UID);
                expect(subscriptionResult.isOk()).toBe(true);

                if (subscriptionResult.isOk() && subscriptionResult.value) {
                    expect(subscriptionResult.value.email).toBe(TEST_EMAIL);
                    expect(subscriptionResult.value.active).toBe(true);
                    expect(subscriptionResult.value.language).toBe('en');
                    expect(subscriptionResult.value.unsubscribe_token).toBeTruthy();

                    console.log('✅ Subscription data verified in database');
                    console.log('✅ Welcome email should have been sent to', TEST_EMAIL);
                } else {
                    throw new Error('Failed to retrieve subscription data');
                }
            } else {
                throw new Error(`Subscription failed: ${subscribeResult.error.message}`);
            }
        });

        test('should handle subscription with Vietnamese email', async () => {
            console.log('🔄 Testing Vietnamese subscription flow...');

            const subscribeResult = await services.emailSubscribeService.subscribe(
                TEST_UID,
                TEST_EMAIL,
                'vi'
            );

            expect(subscribeResult.isOk()).toBe(true);

            if (subscribeResult.isOk()) {
                // Verify Vietnamese language was saved
                const subscriptionResult = await services.emailSubscribeService.getSubscription(TEST_UID);
                expect(subscriptionResult.isOk()).toBe(true);

                if (subscriptionResult.isOk() && subscriptionResult.value) {
                    expect(subscriptionResult.value.language).toBe('vi');
                    console.log('✅ Vietnamese subscription completed with welcome email');
                }
            }
        });
    });

    describe('Email template validation', () => {
        test('should verify email templates exist and are readable', async () => {
            console.log('🔄 Validating email template files...');

            // This test verifies the templates exist by attempting to send emails
            const testCases = [
                { language: 'en', description: 'English template' },
                { language: 'vi', description: 'Vietnamese template' }
            ];

            for (const testCase of testCases) {
                const unsubscribeToken = `test-template-${testCase.language}-${Date.now()}`;

                const result = await services.emailSubscribeService.sendWelcomeEmail(
                    TEST_EMAIL,
                    testCase.language,
                    unsubscribeToken
                );

                expect(result.isOk()).toBe(true);
                console.log(`✅ ${testCase.description} validated successfully`);
            }
        });
    });
});