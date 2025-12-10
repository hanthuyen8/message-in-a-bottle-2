import { RedisClientType, commandOptions } from 'redis';
import {
    IRedisStreamOperations,
    StreamCallback,
    StreamMessage,
    StreamSubscriptionOptions
} from '../interfaces/IRedisStreamOperations';

interface ActiveSubscription {
    id: string;
    type: 'blocking' | 'non-blocking';
    streamKeys: string[];
    callback: StreamCallback;
    client: RedisClientType;
    cancelled: boolean;
    isRunning: boolean;
    lastIds: Map<string, string>;
    pollingInterval?: NodeJS.Timeout;
    blockingPromise?: Promise<void>;
    options: Required<StreamSubscriptionOptions>;
}

export class RedisStreamOperations implements IRedisStreamOperations {
    private subscriptions = new Map<string, ActiveSubscription>();
    private nextSubscriptionId = 1;

    subscribeNonBlocking(
        client: RedisClientType,
        streamKeys: string[],
        callback: StreamCallback,
        options: StreamSubscriptionOptions = {}
    ): string {
        const subscriptionId = `non_blocking_${this.nextSubscriptionId++}`;

        const resolvedOptions: Required<StreamSubscriptionOptions> = {
            startId: options.startId || '$',
            pollingMs: options.pollingMs || 100,
            blockMs: options.blockMs || 5000
        };

        const subscription: ActiveSubscription = {
            id: subscriptionId,
            type: 'non-blocking',
            streamKeys: [...streamKeys],
            callback,
            client,
            cancelled: false,
            isRunning: false,
            lastIds: new Map(),
            options: resolvedOptions
        };

        // Initialize last IDs for each stream
        streamKeys.forEach(key => {
            subscription.lastIds.set(key, resolvedOptions.startId);
        });

        this.subscriptions.set(subscriptionId, subscription);
        this.startNonBlockingSubscription(subscription);

        console.log(`Started non-blocking subscription ${subscriptionId} for streams: ${streamKeys.join(', ')}`);
        return subscriptionId;
    }

    subscribeBlocking(
        client: RedisClientType,
        streamKeys: string[],
        callback: StreamCallback,
        options: StreamSubscriptionOptions = {}
    ): string {
        const subscriptionId = `blocking_${this.nextSubscriptionId++}`;

        const resolvedOptions: Required<StreamSubscriptionOptions> = {
            startId: options.startId || '$',
            pollingMs: options.pollingMs || 100,
            blockMs: options.blockMs || 5000
        };

        const subscription: ActiveSubscription = {
            id: subscriptionId,
            type: 'blocking',
            streamKeys: [...streamKeys],
            callback,
            client,
            cancelled: false,
            isRunning: false,
            lastIds: new Map(),
            options: resolvedOptions
        };

        // Initialize last IDs for each stream
        streamKeys.forEach(key => {
            subscription.lastIds.set(key, resolvedOptions.startId);
        });

        this.subscriptions.set(subscriptionId, subscription);
        subscription.blockingPromise = this.startBlockingSubscription(subscription);

        console.log(`Started blocking subscription ${subscriptionId} for streams: ${streamKeys.join(', ')}`);
        return subscriptionId;
    }

    unsubscribe(subscriptionId: string): void {
        const subscription = this.subscriptions.get(subscriptionId);
        if (!subscription) {
            console.warn(`Subscription ${subscriptionId} not found`);
            return;
        }

        subscription.cancelled = true;

        if (subscription.type === 'non-blocking' && subscription.pollingInterval) {
            clearInterval(subscription.pollingInterval);
        }

        this.subscriptions.delete(subscriptionId);
        console.log(`Unsubscribed from ${subscriptionId}`);
    }

    getActiveSubscriptions(): Array<{
        id: string;
        type: 'blocking' | 'non-blocking';
        streamKeys: string[];
        isRunning: boolean;
    }> {
        return Array.from(this.subscriptions.values()).map(sub => ({
            id: sub.id,
            type: sub.type,
            streamKeys: [...sub.streamKeys],
            isRunning: sub.isRunning
        }));
    }

    private startNonBlockingSubscription(subscription: ActiveSubscription): void {
        subscription.pollingInterval = setInterval(async () => {
            if (subscription.cancelled) {
                return;
            }

            try {
                subscription.isRunning = true;
                await this.pollStreams(subscription);
            } catch (error) {
                console.error(`Non-blocking subscription ${subscription.id} error:`, error);
                // Continue polling despite errors
            } finally {
                subscription.isRunning = false;
            }
        }, subscription.options.pollingMs);
    }

    private async startBlockingSubscription(subscription: ActiveSubscription): Promise<void> {
        while (!subscription.cancelled) {
            try {
                subscription.isRunning = true;

                const streamInputs = subscription.streamKeys.map(key => ({
                    key,
                    id: subscription.lastIds.get(key) || subscription.options.startId
                }));

                const streams = await subscription.client.xRead(
                    commandOptions({ isolated: true }),
                    streamInputs,
                    { BLOCK: subscription.options.blockMs }
                );

                if (streams && streams.length > 0) {
                    for (const stream of streams) {
                        const messages: StreamMessage[] = stream.messages.map(msg => ({
                            id: msg.id,
                            message: msg.message as Record<string, string>
                        }));

                        if (messages.length > 0) {
                            // Update last ID for this stream
                            const lastMessageId = messages[messages.length - 1].id;
                            subscription.lastIds.set(stream.name, lastMessageId);

                            // Call the callback
                            try {
                                subscription.callback(stream.name, messages);
                            } catch (callbackError) {
                                console.error(`Callback error for subscription ${subscription.id}:`, callbackError);
                            }
                        }
                    }
                }
            } catch (error) {
                if (!subscription.cancelled) {
                    console.error(`Blocking subscription ${subscription.id} error:`, error);
                    // Wait before retrying to avoid tight error loops
                    await this.sleep(1000);
                }
            } finally {
                subscription.isRunning = false;
            }
        }
    }

    private async pollStreams(subscription: ActiveSubscription): Promise<void> {
        const streamInputs = subscription.streamKeys.map(key => ({
            key,
            id: subscription.lastIds.get(key) || subscription.options.startId
        }));

        const streams = await subscription.client.xRead(
            commandOptions({ isolated: true }),
            streamInputs
            // No BLOCK parameter = non-blocking
        );

        if (streams && streams.length > 0) {
            for (const stream of streams) {
                const messages: StreamMessage[] = stream.messages.map(msg => ({
                    id: msg.id,
                    message: msg.message as Record<string, string>
                }));

                if (messages.length > 0) {
                    // Update last ID for this stream
                    const lastMessageId = messages[messages.length - 1].id;
                    subscription.lastIds.set(stream.name, lastMessageId);

                    // Call the callback
                    try {
                        subscription.callback(stream.name, messages);
                    } catch (callbackError) {
                        console.error(`Callback error for subscription ${subscription.id}:`, callbackError);
                    }
                }
            }
        }
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Cleanup all subscriptions (useful for shutdown)
     */
    destroy(): void {
        const subscriptionIds = Array.from(this.subscriptions.keys());
        for (const id of subscriptionIds) {
            this.unsubscribe(id);
        }
        console.log('RedisStreamOperations destroyed, all subscriptions cancelled');
    }
}