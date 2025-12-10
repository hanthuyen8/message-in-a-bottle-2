import { RedisClientType } from 'redis';

export interface StreamMessage {
    id: string;
    message: Record<string, string>;
}

export interface StreamSubscriptionOptions {
    startId?: string;      // default: '$' (new messages only)
    pollingMs?: number;    // default: 100 (for non-blocking)
    blockMs?: number;      // default: 5000 (for blocking)
}

export type StreamCallback = (streamKey: string, messages: StreamMessage[]) => void;

export interface IRedisStreamOperations {
    /**
     * Subscribe to streams using non-blocking polling approach.
     * Polls streams at specified intervals for new messages.
     *
     * @param client Redis client to use for operations
     * @param streamKeys Array of stream keys to subscribe to
     * @param callback Function called when new messages arrive
     * @param options Optional configuration
     * @returns Subscription ID for unsubscribing
     */
    subscribeNonBlocking(
        client: RedisClientType,
        streamKeys: string[],
        callback: StreamCallback,
        options?: StreamSubscriptionOptions
    ): string;

    /**
     * Subscribe to streams using blocking XREAD approach.
     * Uses continuous XREAD BLOCK calls for immediate message delivery.
     *
     * @param client Redis client to use for operations (should be dedicated)
     * @param streamKeys Array of stream keys to subscribe to
     * @param callback Function called when new messages arrive
     * @param options Optional configuration
     * @returns Subscription ID for unsubscribing
     */
    subscribeBlocking(
        client: RedisClientType,
        streamKeys: string[],
        callback: StreamCallback,
        options?: StreamSubscriptionOptions
    ): string;

    /**
     * Unsubscribe from a stream subscription.
     * Works for both blocking and non-blocking subscriptions.
     *
     * @param subscriptionId ID returned from subscribe methods
     */
    unsubscribe(subscriptionId: string): void;

    /**
     * Get information about active subscriptions
     */
    getActiveSubscriptions(): Array<{
        id: string;
        type: 'blocking' | 'non-blocking';
        streamKeys: string[];
        isRunning: boolean;
    }>;
}