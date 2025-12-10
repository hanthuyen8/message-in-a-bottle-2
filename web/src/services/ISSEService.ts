import type IService from "./IService.ts";

export interface SSEEvent {
    type: 'bottle:floating' | 'bottle:picked' | 'system:announcement' | 'heartbeat' | 'connected' | 'mailbox:new';
    data: any;
    timestamp: string;
    connectionId?: string;
}

export interface SSEEventHandlers {
    onNewBottle?: () => void;
    onBottlePicked?: () => void;
    onSystemMessage?: (data: any) => void;
    onConnected?: (connectionId: string) => void;
    onMailboxNew?: () => void;
}

export default interface ISSEService extends IService {
    connect(): Promise<void>;
    disconnect(): void;
    isConnected(): boolean;
    setEventHandlers(handlers: SSEEventHandlers): void;
}