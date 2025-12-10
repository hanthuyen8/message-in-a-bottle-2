import {createClient, RedisClientType} from 'redis';
import envConfig from '../config/EnvConfig';

class RedisService {
    private clients: RedisClientType[] = [];

    /**
     * Create a new Redis client with auto-reconnection and error handling configured
     * @param clientName Optional name for logging purposes
     * @returns A configured RedisClientType (not connected yet)
     */
    createClient(clientName: string = 'Custom'): RedisClientType {
        const client = createClient({
            url: envConfig.redisConnectionString,
            socket: {
                reconnectStrategy: (retries) => Math.min(retries * 100, 30000)
            }
        }) as RedisClientType;

        // Set up error handlers
        client.on('error', (err) => {
            console.error(`Redis ${clientName} Client Error:`, err);
        });

        // Set up reconnect handlers
        client.on('reconnecting', () => {
            console.log(`Redis ${clientName} Client reconnecting...`);
        });

        // Set up connection handlers for better monitoring
        client.on('connect', () => {
            console.log(`Redis ${clientName} Client connected`);
        });

        client.on('ready', () => {
            console.log(`Redis ${clientName} Client ready`);
        });

        client.on('end', () => {
            console.log(`Redis ${clientName} Client connection ended`);
        });

        this.clients.push(client);
        return client;
    }

    /**
     * Create and connect a new Redis client with auto-reconnection
     * @param clientName Optional name for logging purposes
     * @returns A connected RedisClientType
     */
    async createAndConnectClient(clientName: string = 'Custom'): Promise<RedisClientType> {
        const client = this.createClient(clientName);
        await client.connect();
        return client;
    }

    disconnect() {
        this.clients.forEach(client => {
            try {
                if (client.isReady) {
                    client.disconnect().then();
                }
            } catch {
                // ignore
            }
        });
        this.clients = [];
    }
}

// Export singleton instance
export const redisService = new RedisService();
export default redisService;