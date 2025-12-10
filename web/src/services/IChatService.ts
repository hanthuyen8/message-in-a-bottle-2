import type {ChatMessage, ConnectionStatus} from '../types/chat';

export type ChatRoom = 'main' | 'crab';

export type ChatRoomMessage = {
    room: ChatRoom;
    messages: ChatMessage[];
};

export default interface IChatService {
    initialize(): Promise<void>;

    connect(): void;

    disconnect(): void;

    sendMessage(room: ChatRoom, content: string): Promise<void>;

    sendAction(room: ChatRoom, action: string): Promise<void>;

    isConnected(): boolean;

    isSending(): boolean;

    getCurrentMessages(room: ChatRoom): ChatMessage[];

    getCurrentMemberCount(): number;

    // Event handlers
    onMessagesUpdate(callback: (messages: ChatRoomMessage) => void): void;

    onMemberCountUpdate(callback: (count: number) => void): void;

    onConnectionStatusChange(callback: (status: ConnectionStatus) => void): void;

    onError(callback: (error: string) => void): void;

    // Cleanup
    removeAllListeners(): void;
}