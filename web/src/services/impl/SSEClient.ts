import type ILogger from "../ILogger.ts";
import type {default as ISSEService, SSEEvent, SSEEventHandlers} from "../ISSEService.ts";

export default class SSEClient implements ISSEService {
    private eventSource: EventSource | null = null;
    private reconnectAttempts = 0;
    private readonly maxReconnectAttempts = 10;
    private readonly minReconnectDelay = 1000; // 1 second
    private readonly maxReconnectDelay = 120000; // 2 minutes
    private handlers: SSEEventHandlers = {};

    constructor(
        private readonly logger: ILogger,
        private readonly baseUrl: string,
        private readonly getAuthHeaders: () => Promise<{ 'x-signature': string; 'x-username': string; 'x-timestamp': string }>
    ) {
    }

    async initialize(): Promise<void> {
        // Nothing to initialize for SSE client
    }

    async connect(): Promise<void> {
        if (this.eventSource?.readyState === EventSource.OPEN) {
            this.logger.log('SSE already connected');
            return;
        }

        try {
            const headers = await this.getAuthHeaders();
            const queryParams = new URLSearchParams({
                's': headers['x-signature'],
                'u': headers['x-username'],
                't': headers['x-timestamp']
            });

            // EventSource doesn't support custom headers, pass as query params
            const url = `${this.baseUrl}/api/events/stream?${queryParams}`;

            this.eventSource = new EventSource(url);

            this.eventSource.onopen = () => {
                this.logger.log('SSE connected');
                this.reconnectAttempts = 0;
            };

            this.eventSource.onmessage = (event) => {
                try {
                    const data: SSEEvent = JSON.parse(event.data);
                    this.handleEvent(data);
                } catch (error) {
                    this.logger.errors(`Failed to parse SSE event`, error);
                }
            };

            this.eventSource.onerror = (error) => {
                this.logger.errors(`SSE error`, error);
                if (this.eventSource) {
                    this.eventSource.close();
                }
                this.reconnect();
            };
        } catch (error) {
            this.logger.errors(`Failed to connect SSE`, error);
            this.reconnect();
        }
    }

    disconnect(): void {
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
            this.logger.log('SSE disconnected');
        }
    }

    isConnected(): boolean {
        return this.eventSource?.readyState === EventSource.OPEN;
    }

    setEventHandlers(handlers: SSEEventHandlers): void {
        this.handlers = {...this.handlers, ...handlers};
    }

    private handleEvent(event: SSEEvent): void {
        this.logger.log(`SSE event received: ${event.type}`);

        switch (event.type) {
            case 'connected':
                this.logger.log(`Connected with ID: ${event.connectionId}`);
                this.handlers.onConnected?.(event.connectionId || '');
                break;

            case 'heartbeat':
                // Keep-alive signal, no action needed
                break;

            case 'bottle:floating':
                // New message available in the sea (empty data)
                this.handlers.onNewBottle?.();
                break;

            case 'bottle:picked':
                // A bottle was picked up (empty data)
                this.handlers.onBottlePicked?.();
                break;

            case 'system:announcement':
                // System message
                this.handlers.onSystemMessage?.(event.data);
                break;

            case 'mailbox:new':
                // New mailbox item received
                this.handlers.onMailboxNew?.();
                break;

            default:
                this.logger.warn(`Unknown SSE event type: ${event.type}`);
        }
    }

    private reconnect(): void {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            this.logger.error('Max reconnection attempts reached');
            return;
        }

        this.reconnectAttempts++;
        const exponentialDelay = this.minReconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
        const delay = Math.min(exponentialDelay, this.maxReconnectDelay);

        setTimeout(async () => {
            this.logger.log(`Reconnecting SSE... (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}) - delay: ${delay}ms`);
            await this.connect();
        }, delay);
    }

    destroy(): void {
        this.disconnect();
        this.handlers = {};
    }
}