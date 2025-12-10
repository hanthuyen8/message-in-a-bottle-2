import {WebSocket} from "ws";

export type ChatRoom = 'main' | 'crab';

export interface ChatMessage {
    id: number;
    authorId: number;
    content: string;
    timestamp: number;
}

export interface ClientRequest {
    rId: number;
    cmd: string;
    data: any;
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

export interface JoinChatRequest {
    // No data required
}

export interface JoinChatResponse {
    authorId: number;
    totalMember: number;
}

export interface SendChatMsgRequest {
    room: ChatRoom;
    content: string;
}

export interface SendChatMsgResponse {
    success: boolean;
    messageId?: number;
}

export interface GetChatHistoryRequest {
    room: ChatRoom;
}

export interface GetChatHistoryResponse {
    room: ChatRoom;
    messages: ChatMessage[];
    totalMember: number;
}

export interface SendActionRequest {
    room: ChatRoom;
    action: string;
}

export interface SendActionResponse {
    success: boolean;
}

export interface NewChatMsgBroadcast {
    room: ChatRoom;
    messages: ChatMessage[];
}

export interface MemberEventBroadcast {
    totalMember: number;
    newJoined: number[];
    newLeaved: number[];
}

export type User = {
    uid: number;
    username: string;
    nickname?: string;
    createdAt: Date;
    ipAddress?: string;
    deviceInfo?: string;
    clientSecret: string;
};

export interface ExtendedWebSocket extends WebSocket {
    uid?: number;
}

export interface ChatSession {
    authorId: number;
    userInfo: User,
    ws: ExtendedWebSocket;
}

export interface JoinChatRequest {
    /* signature */
    s: string;
    /* timestamp */
    t: string;
    /* username */
    u: string;
}