import {WebSocket, WebSocketServer} from "ws";
import * as http from "http";
import {ChatService} from "./ChatService";
import {redisService} from "./RedisService";
import {RedisStreamProducer} from "./RedisStreamProducer";
import {RedisKeys} from "../config/RedisKeys";
import {
    ClientRequest,
    ExtendedWebSocket,
    GetChatHistoryRequest,
    JoinChatRequest,
    SendActionRequest,
    SendChatMsgRequest,
    ServerBroadcast,
    ServerResponse
} from "../core/ChatTypes";

const ERR_INVALID_SESSION = '401';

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

const SEND_ACTION_COOL_DOWN = 1000;
const SEND_MSG_COOL_DOWN = 500;

export class ChatWebSocketService {
    private wss: WebSocketServer | null = null;
    private chatService: ChatService;
    private redisStreamProducer: RedisStreamProducer | null = null;
    private actionRateLimits: Map<number, number> = new Map();
    private messageRateLimits: Map<number, number> = new Map();

    constructor(chatService: ChatService) {
        this.chatService = chatService;
        this.initializeRedis();
    }

    private async initializeRedis(): Promise<void> {
        try {
            const redisClient = await redisService.createAndConnectClient('ChatWebSocket');
            this.redisStreamProducer = new RedisStreamProducer(redisClient);
            console.log('Redis Stream Producer initialized for ChatWebSocketService');
        } catch (error) {
            console.error('Failed to initialize Redis for ChatWebSocketService:', error);
            this.redisStreamProducer = null;
        }
    }

    start(server: http.Server): void {
        this.wss = new WebSocketServer({server});

        this.wss.on('connection', (ws) => {
            this.handleConnection(ws as ExtendedWebSocket);
        });

        console.info('Chat WebSocket server started');
    }

    private handleConnection(ws: ExtendedWebSocket): void {
        console.info('Chat WebSocket client connected');

        ws.on('message', async (data) => {
            try {
                const request: ClientRequest = JSON.parse(data.toString());
                await this.handleClientRequest(ws, request);
            } catch (error) {
                console.error('Error parsing chat message:', error);
                this.sendError(ws, 0, 'Invalid JSON format');
            }
        });

        ws.on('close', () => {
            this.handleDisconnection(ws);
        });

        ws.on('error', (error) => {
            console.error('Chat WebSocket error:', error);
            this.handleDisconnection(ws);
        });
    }

    private async handleClientRequest(ws: ExtendedWebSocket, request: ClientRequest): Promise<void> {
        const { rId, cmd, data} = request;

        if (cmd === Commands.JoinChat) {
            return await this.handleJoinChat(ws, rId, data as JoinChatRequest);
        }

        const uid = ws.uid;
        if (!uid || !this.chatService.getSession(uid)) {
            return this.sendError(ws, rId, ERR_INVALID_SESSION);
        }

        try {
            switch (cmd) {
                case Commands.SendChat:
                    this.handleSendChatMsg(ws, uid, rId, data as SendChatMsgRequest);
                    break;

                case Commands.GetChatHistory:
                    this.handleGetChatHistory(ws, uid, rId, data as GetChatHistoryRequest);
                    break;

                case Commands.SendAction:
                    await this.handleSendAction(ws, uid, rId, data as SendActionRequest);
                    break;

                default:
                    this.sendError(ws, rId, `Unknown command: ${cmd}`);
                    break;
            }
        } catch (error) {
            console.error(`Error handling command ${cmd}:`, error);
            this.sendError(ws, rId, 'Internal server error');
        }
    }

    private async handleJoinChat(ws: ExtendedWebSocket, rId: number, data: JoinChatRequest): Promise<void> {
        const joinResponse = await this.chatService.joinChat(ws, data);
        if (!joinResponse) {
            this.sendError(ws, rId, ERR_INVALID_SESSION);
            return;
        }

        this.sendResponse(ws, rId, true, joinResponse);

        // Broadcast member event to all other clients
        const memberEvent = this.chatService.createMemberEventBroadcast([joinResponse.authorId], []);
        this.broadcastToOthers(ws, BroadCastCommands.MemberEvent, memberEvent);
    }

    private handleSendChatMsg(ws: ExtendedWebSocket, uid: number, rId: number, data: SendChatMsgRequest): void {
        if (!data.content || typeof data.content !== 'string') {
            this.sendError(ws, rId, 'Content is required and must be a string');
            return;
        }

        // Character limit validation: maximum 100 characters
        if (data.content.length > 100) {
            this.sendError(ws, rId, 'Message too long. Maximum 100 characters allowed.');
            return;
        }

        if (!data.room || (data.room !== 'main' && data.room !== 'crab')) {
            this.sendError(ws, rId, 'Room is required and must be either "main" or "crab"');
            return;
        }

        // Rate limiting: Check if user has sent a message in the last 0.5 seconds
        const now = Date.now();
        const lastMessageTime = this.messageRateLimits.get(uid);

        if (lastMessageTime && (now - lastMessageTime) < SEND_MSG_COOL_DOWN) {
            this.sendError(ws, rId, 'Message rate limited. Please wait before sending another message.');
            return;
        }

        const response = this.chatService.sendMessage(uid, data.room, data.content);

        if (response.success) {
            // Update rate limit timestamp after successful message
            this.messageRateLimits.set(uid, now);

            this.sendResponse(ws, rId, true, response);

            // Broadcast new message to all clients
            const newChatMsg = this.chatService.createNewChatMsgBroadcast(data.room);
            this.broadcastToAll(BroadCastCommands.NewChatMessage, newChatMsg);
        } else {
            this.sendError(ws, rId, ERR_INVALID_SESSION);
        }
    }

    private handleGetChatHistory(ws: ExtendedWebSocket, uid: number, rId: number, data: GetChatHistoryRequest): void {
        if (!data.room || (data.room !== 'main' && data.room !== 'crab')) {
            this.sendError(ws, rId, 'Room is required and must be either "main" or "crab"');
            return;
        }

        const historyResponse = this.chatService.getChatHistory(data.room);
        this.sendResponse(ws, rId, true, historyResponse);
    }

    private async handleSendAction(ws: ExtendedWebSocket, uid: number, rId: number, data: SendActionRequest): Promise<void> {
        // Rate limiting: Check if user has sent an action in the last 3 seconds
        const now = Date.now();
        const lastActionTime = this.actionRateLimits.get(uid);

        if (lastActionTime && (now - lastActionTime) < SEND_ACTION_COOL_DOWN) {
            const timeLeft = Math.ceil((SEND_ACTION_COOL_DOWN - (now - lastActionTime)) / 1000);
            this.sendError(ws, rId, `Action rate limited. Please wait ${timeLeft} seconds.`);
            return;
        }

        if (!data.room) {
            this.sendError(ws, rId, 'Group is required and must be a string');
            return;
        }

        if (data.room === 'crab') {
            if (!data.action) {
                this.sendError(ws, rId, 'Action is required and must be either "horn" or "applause"');
                return;
            }

            if (!this.redisStreamProducer) {
                this.sendError(ws, rId, 'Redis Stream Producer not available');
                return;
            }

            try {
                await this.redisStreamProducer.publishEvent(
                    RedisKeys.StreamKeys.Crab.ControlEvent,
                    {
                        type: 'play_sound',
                        audioName: data.action
                    }
                );

                // Temp disable
                // const session = this.chatService.getSession(uid);
                // if (session) {
                //     const actionIcon = data.action === 'horn' ? '🎺🎺🎺' : '👏👏👏';
                //     this.chatService.sendMessage(uid, data.room, actionIcon);
                //
                //     // Broadcast the system message to all clients
                //     const newChatMsg = this.chatService.createNewChatMsgBroadcast(data.room);
                //     this.broadcastToAll(BroadCastCommands.NewChatMessage, newChatMsg);
                // }

                // Update rate limit timestamp after successful action
                this.actionRateLimits.set(uid, now);

                this.sendResponse(ws, rId, true, {success: true});
                console.log(`Published sound action: ${data.action} for group: ${data.room}`);

            } catch (error) {
                console.error('Error publishing action to Redis Stream:', error);
                this.sendError(ws, rId, 'Failed to publish action');
            }
        } else {
            this.sendError(ws, rId, `Unsupported group: ${data.room}`);
        }
    }

    private handleDisconnection(ws: ExtendedWebSocket): void {
        console.info('Chat WebSocket client disconnected');

        // Find and remove the session
        const sessions = this.chatService.getAllSessions();
        for (const session of sessions) {
            if (session.ws === ws) {
                const leftAuthorIds = this.chatService.leaveChat(session.userInfo.uid);

                // Clean up rate limit data for disconnected user
                this.actionRateLimits.delete(session.userInfo.uid);
                this.messageRateLimits.delete(session.userInfo.uid);

                if (leftAuthorIds.length > 0) {
                    // Broadcast member event to remaining clients
                    const memberEvent = this.chatService.createMemberEventBroadcast([], leftAuthorIds);
                    this.broadcastToAll(BroadCastCommands.MemberEvent, memberEvent);
                }
                break;
            }
        }
    }

    private sendResponse(ws: ExtendedWebSocket, rId: number, success: boolean, data?: any): void {
        const response: ServerResponse = {
            success,
            rId,
            data
        };

        try {
            ws.send(JSON.stringify(response));
        } catch (error) {
            console.error('Error sending response:', error);
        }
    }

    private sendError(ws: ExtendedWebSocket, rId: number, error: string): void {
        const response: ServerResponse = {
            success: false,
            rId,
            error
        };

        try {
            ws.send(JSON.stringify(response));
        } catch (error) {
            console.error('Error sending error response:', error);
        }
    }

    private broadcastToAll(cmd: string, data: any): void {
        const broadcast: ServerBroadcast = {
            cmd,
            data
        };

        const message = JSON.stringify(broadcast);
        const sessions = this.chatService.getAllSessions();

        sessions.forEach(session => {
            if (session.ws.readyState === WebSocket.OPEN) {
                try {
                    session.ws.send(message);
                } catch (error) {
                    console.error('Error broadcasting to client:', error);
                }
            }
        });
    }

    private broadcastToOthers(excludeWs: ExtendedWebSocket, cmd: string, data: any): void {
        const broadcast: ServerBroadcast = {
            cmd,
            data
        };

        const message = JSON.stringify(broadcast);
        const sessions = this.chatService.getAllSessions();

        sessions.forEach(session => {
            if (session.ws !== excludeWs && session.ws.readyState === WebSocket.OPEN) {
                try {
                    session.ws.send(message);
                } catch (error) {
                    console.error('Error broadcasting to client:', error);
                }
            }
        });
    }

    stop(): void {
        if (this.wss) {
            // Close all chat connections
            const sessions = this.chatService.getAllSessions();
            sessions.forEach(session => {
                if (session.ws.readyState === WebSocket.OPEN) {
                    session.ws.close();
                }
            });

            this.wss.close(() => {
                console.info('Chat WebSocket server closed');
            });
        }

        // Clean up Redis connection
        if (this.redisStreamProducer) {
            redisService.disconnect();
            this.redisStreamProducer = null;
            console.info('Redis connection closed for ChatWebSocketService');
        }
    }
}