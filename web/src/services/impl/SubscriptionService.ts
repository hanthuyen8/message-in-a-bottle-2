import { ServerApiCall } from "./ServerApiCall.ts";
import ILogger from "../ILogger.ts";
import IStorageService from "../IStorageService.ts";
import ISubscriptionService, { ResData } from "../ISubscriptionService.ts";

export default class SubscriptionService implements ISubscriptionService {
    private readonly STORAGE_KEY = 'subscription_status';

    constructor(
        private readonly logger: ILogger,
        private readonly serverApiCall: ServerApiCall,
        private readonly storageService: IStorageService,
    ) {
    }

    async initialize(): Promise<void> {
        this.logger.log('SubscriptionService initialized');
    }

    destroy(): void {
        // No cleanup needed for this service
    }

    async subscribe(email: string, language: 'vi' | 'en'): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail('Not authenticated, please register first.');
        }

        try {
            // Base64 encode the email before sending
            const response = await this.serverApiCall.post('subscribe/subscribe', {
                email: email,
                language: language
            });

            if (!response.success) {
                return sendFail(response.error?.message || response.error?.code || 'Subscription failed');
            }

            // Save subscription status to storage
            this.setSubscriptionStatus(true);
            this.logger.log(`Successfully subscribed email: ${email}`);
            
            return sendSuccess(undefined);
        } catch (error) {
            this.logger.errors('Failed to subscribe', error);
            return sendFail('Failed to subscribe. Please try again.');
        }
    }

    async unsubscribe(): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail('Not authenticated, please register first.');
        }

        try {
            // Based on the API spec, unsubscribe has empty body payload
            const response = await this.serverApiCall.post('subscribe/unsubscribe', {});

            if (!response.success) {
                return sendFail(response.error?.message || response.error?.code || 'Unsubscribe failed');
            }

            // Update subscription status in storage
            this.setSubscriptionStatus(false);
            this.logger.log('Successfully unsubscribed');
            
            return sendSuccess(undefined);
        } catch (error) {
            this.logger.errors('Failed to unsubscribe', error);
            return sendFail('Failed to unsubscribe. Please try again.');
        }
    }

    async getSubscriptionStatus(): Promise<boolean> {
        try {
            const status = await this.storageService.getObject<boolean>(this.STORAGE_KEY);
            return status || false; // Default to not subscribed
        } catch (error) {
            this.logger.errors('Failed to get subscription status', error);
            return false;
        }
    }

    setSubscriptionStatus(isSubscribed: boolean): void {
        try {
            this.storageService.setObject(this.STORAGE_KEY, isSubscribed);
            this.logger.log(`Subscription status set to: ${isSubscribed}`);
        } catch (error) {
            this.logger.errors('Failed to set subscription status', error);
        }
    }
}

function sendFail<T>(err: string): ResData<T> {
    return {
        success: false,
        error: err,
        data: undefined as T,
    };
}

function sendSuccess<T>(data: T): ResData<T> {
    return {
        success: true,
        error: '',
        data: data,
    };
}