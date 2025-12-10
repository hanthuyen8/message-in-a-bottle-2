import {RedisClientType} from 'redis';

const MAX_STREAM_LENGTH = 100;

export class RedisStreamProducer {
    private isEnabled = true;

    constructor(private client: RedisClientType) {
        // Enable/disable based on Redis connection health
        this.checkConnection();
    }

    private async checkConnection(): Promise<boolean> {
        try {
            if (!this.client.isReady) {
                this.isEnabled = false;
                return false;
            }
            this.isEnabled = true;
            return true;
        } catch (error) {
            console.error('Redis connection check failed:', error);
            this.isEnabled = false;
            return false;
        }
    }

    public async publishEvent(streamKey: string, eventData: Record<string, string>): Promise<void> {
        if (!this.isEnabled) {
            console.warn('Redis Stream Producer is disabled - skipping event:', eventData);
            return;
        }

        try {
            await this.checkConnection();
            if (!this.isEnabled) {
                console.warn('Redis not ready - skipping event:', eventData);
                return;
            }

            // Add event to stream with auto-trimming
            const messageId = await this.client.xAdd(
                streamKey,
                '*', // Auto-generate ID
                eventData,
                {
                    TRIM: {
                        strategy: 'MAXLEN',
                        strategyModifier: '~',
                        threshold: MAX_STREAM_LENGTH
                    }
                }
            );

            console.log(`Published event to Redis Stream: ${eventData.type}, ID: ${messageId}`);
        } catch (error) {
            console.error('Failed to publish event to Redis Stream:', error);
            console.error('Event data:', eventData);

            // Disable for this instance on persistent failures
            this.isEnabled = false;
        }
    }
}