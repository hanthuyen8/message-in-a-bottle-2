import {Response} from "express";
import {Result, ok, err} from "neverthrow";
import IEventService, {SSEConnection, EventData, OnlineUsersStats} from "../IEventService";
import {ErrorCode} from "../../middlewares/ApiResponse";
import ILogger from "../ILogger";

export default class EventService implements IEventService {
    private connections = new Map<string, SSEConnection>();
    private heartbeatInterval: NodeJS.Timeout | null = null;
    private readonly logger: ILogger;
    private readonly maxConnectionsPerUser = 3;
    private readonly heartbeatIntervalMs = 30000; // 30 seconds
    private readonly connectionTimeoutMs = 300000; // 5 minutes

    constructor(logger: ILogger) {
        this.logger = logger;
        this.startHeartbeat();
    }

    connect(username: string, response: Response): Result<void, ErrorCode> {
        const existingConnections = Array.from(this.connections.values())
            .filter(conn => conn.username === username);

        if (existingConnections.length >= this.maxConnectionsPerUser) {
            this.logger.warn(`User ${username} exceeded max connections limit`);
            return err(ErrorCode.RATE_LIMIT_EXCEEDED);
        }

        const connectionId = `${username}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        // Headers are now set in EventHandler, just send the initial message
        response.write(`data: ${JSON.stringify({ type: 'connected', connectionId })}\n\n`);

        const connection: SSEConnection = {
            username: username,
            response,
            lastSeen: new Date()
        };

        this.connections.set(connectionId, connection);

        response.on('close', () => {
            this.connections.delete(connectionId);
            this.logger.info(`SSE connection ${connectionId} closed for user ${username}`);
        });

        response.on('error', (error) => {
            this.logger.error(`SSE connection error for user ${username}`);
            this.connections.delete(connectionId);
        });

        this.logger.info(`SSE connection established for user ${username}, connectionId: ${connectionId}`);
        return ok(undefined);
    }

    disconnect(username: string): void {
        const connectionsToRemove = Array.from(this.connections.entries())
            .filter(([_, conn]) => conn.username === username)
            .map(([connId, _]) => connId);

        connectionsToRemove.forEach(connId => {
            const connection = this.connections.get(connId);
            if (connection) {
                try {
                    connection.response.end();
                } catch (error) {
                    this.logger.error(`Error closing SSE connection ${connId}:`);
                }
                this.connections.delete(connId);
            }
        });

        this.logger.info(`Disconnected ${connectionsToRemove.length} SSE connections for user ${username}`);
    }

    emit(event: EventData): Result<void, ErrorCode> {
        const eventMessage = `data: ${JSON.stringify({
            type: event.type,
            data: event.data,
            timestamp: new Date().toISOString()
        })}\n\n`;

        let sentCount = 0;
        const deadConnections: string[] = [];

        for (const [connId, connection] of this.connections.entries()) {
            const shouldSend = event.broadcast || !event.username || connection.username === event.username;
            const shouldExclude = event.excludeUsername && connection.username === event.excludeUsername;
            
            if (shouldSend && !shouldExclude) {
                try {
                    connection.response.write(eventMessage);
                    connection.lastSeen = new Date();
                    sentCount++;
                } catch (error) {
                    this.logger.error(`Failed to send SSE event to connection ${connId}:`);
                    deadConnections.push(connId);
                }
            }
        }

        deadConnections.forEach(connId => {
            this.connections.delete(connId);
        });

        if (deadConnections.length > 0) {
            this.logger.info(`Cleaned up ${deadConnections.length} dead SSE connections`);
        }

        this.logger.debug(`SSE event '${event.type}' sent to ${sentCount} connections`);
        return ok(undefined);
    }

    getActiveConnections(): number {
        return this.connections.size;
    }

    getOnlineUsersCount(): OnlineUsersStats {
        const totalConnections = this.connections.size;
        const uniqueUsernames = new Set(
            Array.from(this.connections.values()).map(conn => conn.username)
        );
        
        return {
            totalConnections,
            uniqueUsers: uniqueUsernames.size
        };
    }

    cleanup(): void {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }

        this.connections.forEach((connection, connId) => {
            try {
                connection.response.end();
            } catch (error) {
                this.logger.error(`Error closing connection during cleanup ${connId}:`);
            }
        });

        this.connections.clear();
        this.logger.info('EventService cleanup completed');
    }

    private startHeartbeat(): void {
        this.heartbeatInterval = setInterval(() => {
            this.sendHeartbeat();
            this.cleanupStaleConnections();
        }, this.heartbeatIntervalMs);
    }

    private sendHeartbeat(): void {
        const heartbeatMessage = `data: ${JSON.stringify({
            type: 'heartbeat',
            timestamp: new Date().toISOString()
        })}\n\n`;

        const deadConnections: string[] = [];

        for (const [connId, connection] of this.connections.entries()) {
            try {
                connection.response.write(heartbeatMessage);
            } catch (error) {
                deadConnections.push(connId);
            }
        }

        deadConnections.forEach(connId => {
            this.connections.delete(connId);
        });
    }

    private cleanupStaleConnections(): void {
        const now = new Date();
        const staleConnections: string[] = [];

        for (const [connId, connection] of this.connections.entries()) {
            const timeSinceLastSeen = now.getTime() - connection.lastSeen.getTime();
            if (timeSinceLastSeen > this.connectionTimeoutMs) {
                staleConnections.push(connId);
            }
        }

        staleConnections.forEach(connId => {
            const connection = this.connections.get(connId);
            if (connection) {
                try {
                    connection.response.end();
                } catch (error) {
                    this.logger.error(`Error closing stale connection ${connId}:`);
                }
                this.connections.delete(connId);
            }
        });

        if (staleConnections.length > 0) {
            this.logger.info(`Cleaned up ${staleConnections.length} stale SSE connections`);
        }
    }
}