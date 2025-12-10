import {Response} from "express";
import {Result} from "neverthrow";
import {ErrorCode} from "../middlewares/ApiResponse";

export interface SSEConnection {
    username: string;
    response: Response;
    lastSeen: Date;
}

export interface EventData {
    type: 'bottle:floating' | 'bottle:picked' | 'mailbox:new' | 'system:announcement';
    data: any;
    username?: string;
    broadcast?: boolean;
    excludeUsername?: string;
}

export interface OnlineUsersStats {
    totalConnections: number;
    uniqueUsers: number;
}

export default interface IEventService {
    connect(userId: string, response: Response): Result<void, ErrorCode>;
    disconnect(userId: string): void;
    emit(event: EventData): Result<void, ErrorCode>;
    getActiveConnections(): number;
    getOnlineUsersCount(): OnlineUsersStats;
    cleanup(): void;
}