import {
    ChatMessage,
    ChatRoom,
    ChatSession,
    ExtendedWebSocket,
    GetChatHistoryResponse,
    JoinChatRequest,
    JoinChatResponse,
    MemberEventBroadcast,
    NewChatMsgBroadcast,
    SendChatMsgResponse,
    User
} from '../core/ChatTypes.js';
import {RedisDataOperations} from "./RedisDataOperations";
import {UserService} from "./UserService";
import {SignatureService} from "./SignatureService";
import {RedisKeys} from "../config/RedisKeys";

const AUTHOR_ID_CACHE_TIME = 3600; // 1 hour

export class ChatService {
    private messagesByRoom = new Map<ChatRoom, ChatMessage[]>([
        ['main', []],
        ['crab', []]
    ]);
    private sessions = new Map<number, ChatSession>();
    private nextMessageId = 1;
    private nextAuthorId = 1;
    private readonly maxMessages = 100;

    constructor(
        private readonly userService: UserService,
        private readonly redis: RedisDataOperations,
    ) {
    }

    async joinChat(ws: ExtendedWebSocket, data: JoinChatRequest): Promise<JoinChatResponse | undefined> {

        if (!data.s || !data.u || !data.t) {
            return undefined;
        }

        const userInfo = await this.userService.getUserInfoByUserName(data.u);
        if (!userInfo) {
            return undefined;
        }

        const signature = SignatureService.generateSignature(userInfo.clientSecret, {
            userName: data.u,
            timestamp: data.t,
        });

        if (!SignatureService.timingSafeEqual(signature, data.s)) {
            return undefined;
        }

        let authorIdStr = await this.redis.hashGet(RedisKeys.AuthorId, userInfo.uid.toString());
        let authorId: number;
        if (authorIdStr) {
            authorId = Number(authorIdStr);
        } else {
            authorId = this.nextAuthorId++;
        }
        ws.uid = userInfo.uid;

        const session: ChatSession = {
            authorId,
            userInfo,
            ws
        };

        this.sessions.set(userInfo.uid, session);
        this.redis.hashSet(RedisKeys.AuthorId, userInfo.uid.toString(), authorId.toString(), AUTHOR_ID_CACHE_TIME).then();

        console.info(`${getUserLogInfo(userInfo, authorId)} joined chat`);

        return {
            authorId,
            totalMember: this.sessions.size
        };
    }

    leaveChat(uid: number): number[] {
        const session = this.sessions.get(uid);
        if (!session) {
            return [];
        }

        const leftAuthorId = session.authorId;
        this.sessions.delete(uid);

        console.info(`User ${getUserLogInfo(session.userInfo, session.authorId)} left chat`);

        return [leftAuthorId];
    }

    sendMessage(uid: number, room: ChatRoom, content: string): SendChatMsgResponse {
        const session = this.sessions.get(uid);
        if (!session) {
            return {success: false};
        }

        const message: ChatMessage = {
            id: this.nextMessageId++,
            authorId: session.authorId,
            content: content.trim(),
            timestamp: Date.now()
        };

        const roomMessages = this.messagesByRoom.get(room);
        if (!roomMessages) {
            return {success: false};
        }

        roomMessages.push(message);

        // Keep only last 100 messages per room
        if (roomMessages.length > this.maxMessages) {
            this.messagesByRoom.set(room, roomMessages.slice(-this.maxMessages));
        }

        console.info(`User ${getUserLogInfo(session.userInfo, session.authorId)} sent message to ${room}: ${content}`);

        return {success: true, messageId: message.id};
    }

    sendSystemMessage(room: ChatRoom, content: string): ChatMessage {
        const message: ChatMessage = {
            id: this.nextMessageId++,
            authorId: 0, // Use 0 for system messages
            content: content.trim(),
            timestamp: Date.now()
        };

        const roomMessages = this.messagesByRoom.get(room);
        if (roomMessages) {
            roomMessages.push(message);

            // Keep only last 100 messages per room
            if (roomMessages.length > this.maxMessages) {
                this.messagesByRoom.set(room, roomMessages.slice(-this.maxMessages));
            }
        }

        console.info(`System message to ${room}: ${content}`);

        return message;
    }

    getChatHistory(room: ChatRoom): GetChatHistoryResponse {
        const roomMessages = this.messagesByRoom.get(room) || [];
        return {
            room: room,
            messages: [...roomMessages],
            totalMember: this.sessions.size
        };
    }

    getLastMessage(room: ChatRoom): ChatMessage | null {
        const roomMessages = this.messagesByRoom.get(room) || [];
        return roomMessages.length > 0 ? roomMessages[roomMessages.length - 1] : null;
    }

    getAllSessions(): ChatSession[] {
        return Array.from(this.sessions.values());
    }

    getTotalMembers(): number {
        return this.sessions.size;
    }

    getSession(uid: number): ChatSession | undefined {
        return this.sessions.get(uid);
    }

    createMemberEventBroadcast(newJoined: number[] = [], newLeaved: number[] = []): MemberEventBroadcast {
        return {
            totalMember: this.sessions.size,
            newJoined,
            newLeaved
        };
    }

    createNewChatMsgBroadcast(room: ChatRoom): NewChatMsgBroadcast {
        const roomMessages = this.messagesByRoom.get(room) || [];
        return {
            room,
            messages: roomMessages.slice(-5)
        };
    }
}

function getUserLogInfo(userInfo: User, authorId: number): string {
    return `User:${userInfo.uid}:${userInfo.username.substring(userInfo.username.length - 5)}:${authorId}`
}