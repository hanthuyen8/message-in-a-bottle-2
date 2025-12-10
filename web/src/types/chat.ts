import {ChatRoom} from "../services/IChatService.ts";

export interface ChatMessage {
    id: number;
    authorId: number;
    content: string;
    timestamp: number;
}

export interface ConnectionStatus {
    connected: boolean;
    reconnecting: boolean;
    attemptNumber?: number;
    authorId?: number;
}

export interface ClientRequest {
    rId: number;
    cmd: string;
    data: object;
}

export interface ServerResponse {
    success: boolean;
    error?: string;
    rId: number;
    data?: any;
}

export interface ServerBroadcast {
    cmd: string;
    data: any;
}

export interface JoinChatResponse {
    authorId: number;
    totalMember: number;
}

export interface ChatHistoryResponse {
    room: ChatRoom;
    messages: ChatMessage[];
    totalMember: number;
}

export interface SendMessageResponse {
    success: boolean;
    messageId?: number;
}

export interface NewMessageBroadcast {
    room: ChatRoom;
    messages: ChatMessage[];
}

export interface MemberEventBroadcast {
    totalMember: number;
    newJoined: number[];
    newLeaved: number[];
}