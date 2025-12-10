import IChatService, {ChatRoom, ChatRoomMessage} from '../IChatService';
import type ILogger from '../ILogger';
import type {
    ChatHistoryResponse,
    ChatMessage,
    ClientRequest,
    ConnectionStatus,
    JoinChatResponse,
    MemberEventBroadcast,
    NewMessageBroadcast,
    ServerBroadcast,
    ServerResponse
} from '../../types/chat';
import {EnvConfig} from "../EnvConfig.ts";
import {IServerApiCall} from "./IServerApiCall.ts";

const Commands = {
    JoinChat: 'join-chat',
    GetChatHistory: 'get-chat-history',
    SendChat: 'send-chat-msg',
    SendAction: 'send-action',
};

const BroadCastCommands = {
    NewChatMessage: 'new-chat-msg',
    MemberEvent: 'member-event',
}

type ResponseType = {
    rId?: number;
    data: unknown;
};

export class ChatService implements IChatService {
    private ws: WebSocket | null = null;
    private authorId: number | null = null;
    private requestId = 1;
    private reconnectAttempts = 0;
    private maxReconnectAttempts = 5;
    private sendingMessage = false;
    private reconnectTimer: number | null = null;
    private pendingRequests = new Map<number, {
        resolve: (response: ServerResponse) => void,
        reject: (error: Error) => void,
        timer: number
    }>();

    private messages: Map<ChatRoom, ChatMessage[]> = new Map([
        ['main', []],
        ['crab', []],
    ]);
    private memberCount = 0;

    private messagesUpdateCallbacks: ((messages: ChatRoomMessage) => void)[] = [];
    private memberCountUpdateCallbacks: ((count: number) => void)[] = [];
    private connectionStatusCallbacks: ((status: ConnectionStatus) => void)[] = [];
    private errorCallbacks: ((error: string) => void)[] = [];

    constructor(
        private readonly logger: ILogger,
        private readonly serverApi: IServerApiCall,
        private readonly serverUrl = EnvConfig.wsHost()
    ) {
    }

    async initialize(): Promise<void> {
        this.logger.log('ChatService: Initializing...');
        this.connect();
    }

    connect(): void {
        if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
            return;
        }

        this.logger.log('ChatService: Connecting to server...');
        this.updateConnectionStatus({connected: false, reconnecting: true, attemptNumber: this.reconnectAttempts});

        try {
            this.ws = new WebSocket(this.serverUrl);

            this.ws.onopen = () => {
                this.logger.log('ChatService: Connected to server');
                this.reconnectAttempts = 0;
                this.updateConnectionStatus({
                    connected: true,
                    reconnecting: false,
                    authorId: this.authorId || undefined
                });
                this.joinChat();
            };

            this.ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                this.handleMessage(data);
            };

            this.ws.onclose = () => {
                this.logger.log('ChatService: Disconnected from server');
                this.handleDisconnection();
            };

            this.ws.onerror = (error) => {
                this.logger.errors('ChatService: WebSocket error', error);
                this.notifyError('Connection error occurred');
            };

        } catch (error) {
            this.logger.errors('ChatService: Failed to create WebSocket', error);
            this.notifyError('Failed to connect to chat server');
            this.handleDisconnection();
        }
    }

    disconnect(): void {
        this.logger.log('ChatService: Disconnecting...');

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        // Reject all pending requests
        this.rejectAllPendingRequests(new Error('Connection disconnected'));

        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }

        this.authorId = null;
        this.updateConnectionStatus({connected: false, reconnecting: false});
    }

    async sendMessage(room: ChatRoom, content: string): Promise<void> {
        if (!this.authorId || this.sendingMessage) {
            this.logger.log('ChatService: Cannot send message - not connected or already sending');
            return;
        }

        const trimmedContent = content.trim();
        if (!trimmedContent) {
            this.logger.log('ChatService: Cannot send empty message');
            return;
        }

        this.sendingMessage = true;

        try {
            const request: ClientRequest = {
                rId: this.requestId++,
                cmd: Commands.SendChat,
                data: {room: room, content: trimmedContent}
            };

            await this.sendRequest(request);
            this.logger.log('ChatService: Message sent successfully');
        } catch (error) {
            this.logger.errors('ChatService: Failed to send message', error);
            this.notifyError(`Failed to send message: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
            this.sendingMessage = false;
        }
    }

    async sendAction(room: ChatRoom, action: string): Promise<void> {
        if (!this.authorId || this.sendingMessage) {
            this.logger.log('ChatService: Cannot send action - not connected or already sending');
            return;
        }

        const trimmedAction = action.trim();
        if (!room || !trimmedAction) {
            this.logger.log('ChatService: Cannot send empty room or action');
            return;
        }

        this.sendingMessage = true;

        try {
            const request: ClientRequest = {
                rId: this.requestId++,
                cmd: Commands.SendAction,
                data: {
                    room: room,
                    action: trimmedAction
                }
            };

            await this.sendRequest(request);
            this.logger.log('ChatService: Action sent successfully');
        } catch (error) {
            this.logger.errors('ChatService: Failed to send action', error);
            this.notifyError(`Failed to send action: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
            this.sendingMessage = false;
        }
    }

    isConnected(): boolean {
        return this.ws?.readyState === WebSocket.OPEN && !!this.authorId;
    }

    isSending(): boolean {
        return this.sendingMessage;
    }

    getCurrentMessages(room: ChatRoom): ChatMessage[] {
        return this.messages.get(room) || [];
    }

    getCurrentMemberCount(): number {
        return this.memberCount;
    }

    private async joinChat(): Promise<void> {
        try {
            await this.serverApi.waitToAuthenticated();
            const signature = await this.serverApi.getAuthHeaders();


            const request: ClientRequest = {
                rId: this.requestId++,
                cmd: Commands.JoinChat,
                data: {
                    s: signature["x-signature"],
                    t: signature["x-timestamp"],
                    u: signature["x-username"],
                },
            };

            const response = await this.sendRequest(request);
            this.handleJoinResponse(response.data);
        } catch (error) {
            this.logger.errors('ChatService: Failed to join chat', error);
            this.notifyError(`Failed to join chat: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    private async getChatHistory(room: ChatRoom): Promise<void> {
        if (!this.authorId) return;

        try {
            const request: ClientRequest = {
                rId: this.requestId++,
                cmd: Commands.GetChatHistory,
                data: {
                    room: room,
                }
            };

            const response = await this.sendRequest(request);
            this.handleChatHistory(response.data);
        } catch (error) {
            this.logger.errors('ChatService: Failed to get chat history', error);
            this.notifyError(`Failed to get chat history: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    private sendRequest(request: ClientRequest): Promise<ServerResponse> {
        return new Promise((resolve, reject) => {
            if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
                reject(new Error('Not connected to server'));
                return;
            }

            // Set up timeout timer (2 minutes)
            const timer = window.setTimeout(() => {
                this.pendingRequests.delete(request.rId);
                reject(new Error('Request timeout after 2 minutes'));
            }, 120000);

            // Store promise handlers
            this.pendingRequests.set(request.rId, {resolve, reject, timer});

            // Send the request
            this.ws.send(JSON.stringify(request));
        });
    }

    private handleMessage(data: ResponseType): void {
        if (data.rId) {
            this.handleResponse(data as ServerResponse);
        } else {
            this.handleBroadcast(data as unknown as ServerBroadcast);
        }
    }

    private handleResponse(response: ServerResponse): void {
        // Handle special responses that need additional processing
        if (!response.success && response.error === '401') {
            this.handleSessionInvalid();
            return;
        }

        // Look up pending request
        const pending = this.pendingRequests.get(response.rId);
        if (pending) {
            // Clear timeout timer
            clearTimeout(pending.timer);
            this.pendingRequests.delete(response.rId);

            // Resolve or reject the promise
            if (response.success) {
                pending.resolve(response);
            } else {
                pending.reject(new Error(response.error || 'Unknown server error'));
            }
        }
    }

    private handleBroadcast(broadcast: ServerBroadcast): void {
        switch (broadcast.cmd) {
            case BroadCastCommands.NewChatMessage:
                this.handleNewMessage(broadcast.data as NewMessageBroadcast);
                break;
            case BroadCastCommands.MemberEvent:
                this.handleMemberEvent(broadcast.data as MemberEventBroadcast);
                break;
            default:
                this.logger.log(`ChatService: Unknown broadcast: ${broadcast.cmd}`);
        }
    }

    private handleJoinResponse(data: JoinChatResponse): void {
        this.authorId = data.authorId;
        this.memberCount = data.totalMember;

        this.logger.log(`ChatService: Joined as User${this.authorId}`);

        this.updateConnectionStatus({
            connected: true,
            reconnecting: false,
            authorId: this.authorId
        });

        this.notifyMemberCountUpdate(this.memberCount);
        this.getChatHistory('crab');
        this.getChatHistory('main');
    }

    private handleChatHistory(data: ChatHistoryResponse): void {
        let messages = this.messages.get(data.room);
        if (!messages) return;

        messages = [...data.messages].sort((a, b) => a.id - b.id);
        this.messages.set(data.room, messages);
        this.memberCount = data.totalMember;

        this.notifyMessagesUpdate(data.room, messages);
        this.notifyMemberCountUpdate(this.memberCount);
    }

    private handleNewMessage(data: NewMessageBroadcast): void {
        if (!data.messages || data.messages.length === 0) return;

        const room = data.room;
        const messages = this.messages.get(data.room);
        if (!messages) {
            return;
        }

        data.messages.forEach(message => {
            if (!messages.find(m => m.id === message.id)) {
                messages.push(message);
            }
        });

        messages.sort((a, b) => a.id - b.id);

        let slicedMessages = messages;
        // Maintain 100 message limit
        if (messages.length > 100) {
            slicedMessages = messages.slice(-100);
            this.messages.set(room, slicedMessages);
        }
        this.notifyMessagesUpdate(room, slicedMessages);
    }

    private handleMemberEvent(data: MemberEventBroadcast): void {
        this.memberCount = data.totalMember;
        this.notifyMemberCountUpdate(this.memberCount);
    }

    private handleSessionInvalid(): void {
        this.logger.log('ChatService: Session invalid, rejoining...');
        this.authorId = null;
        this.sendingMessage = false;

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.joinChat();
        }
    }

    private handleDisconnection(): void {
        this.authorId = null;
        this.sendingMessage = false;

        // Reject all pending requests
        this.rejectAllPendingRequests(new Error('Connection lost'));

        this.updateConnectionStatus({connected: false, reconnecting: false});

        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            const delay = Math.pow(2, this.reconnectAttempts) * 1000; // 1s, 2s, 4s, 8s, 16s
            this.reconnectAttempts++;

            this.logger.log(`ChatService: Reconnecting in ${delay / 1000}s... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

            this.updateConnectionStatus({
                connected: false,
                reconnecting: true,
                attemptNumber: this.reconnectAttempts
            });

            this.reconnectTimer = window.setTimeout(() => {
                this.connect();
            }, delay);
        } else {
            this.logger.log('ChatService: Max reconnection attempts reached');
            this.notifyError('Connection lost. Please refresh to reconnect.');
        }
    }

    private rejectAllPendingRequests(error: Error): void {
        this.pendingRequests.forEach((pending) => {
            clearTimeout(pending.timer);
            pending.reject(error);
        });
        this.pendingRequests.clear();
    }

    private updateConnectionStatus(status: ConnectionStatus): void {
        this.connectionStatusCallbacks.forEach(callback => {
            try {
                callback(status);
            } catch (error) {
                this.logger.errors('ChatService: Error in connection status callback', error);
            }
        });
    }

    private notifyMessagesUpdate(room: ChatRoom, messages: ChatMessage[]): void {
        this.messagesUpdateCallbacks.forEach(callback => {
            try {
                callback({
                    room: room,
                    messages: [...messages],
                }satisfies ChatRoomMessage);
            } catch (error) {
                this.logger.errors('ChatService: Error in messages update callback', error);
            }
        });
    }

    private notifyMemberCountUpdate(count: number): void {
        this.memberCountUpdateCallbacks.forEach(callback => {
            try {
                callback(count);
            } catch (error) {
                this.logger.errors('ChatService: Error in member count update callback', error);
            }
        });
    }

    private notifyError(error: string): void {
        this.errorCallbacks.forEach(callback => {
            try {
                callback(error);
            } catch (error) {
                this.logger.errors('ChatService: Error in error callback', error);
            }
        });
    }

    // Event handler registration
    onMessagesUpdate(callback: (messages: ChatRoomMessage) => void): void {
        this.messagesUpdateCallbacks.push(callback);
    }

    onMemberCountUpdate(callback: (count: number) => void): void {
        this.memberCountUpdateCallbacks.push(callback);
    }

    onConnectionStatusChange(callback: (status: ConnectionStatus) => void): void {
        this.connectionStatusCallbacks.push(callback);
    }

    onError(callback: (error: string) => void): void {
        this.errorCallbacks.push(callback);
    }

    removeAllListeners(): void {
        this.messagesUpdateCallbacks = [];
        this.memberCountUpdateCallbacks = [];
        this.connectionStatusCallbacks = [];
        this.errorCallbacks = [];
    }
}