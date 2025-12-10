import type IService from "./IService.ts";

export default interface IServerService extends IService {

    writeMessage(content: string, seal?: 'normal' | 'steel'): Promise<ResData<void>>;

    getNextBottleWithRewards(): Promise<ResData<WalkResultWithRewards>>;

    getInventory(): Promise<ResData<InventoryData>>;

    markBottleOpened(bottleId: number): Promise<ResData<void>>;

    sendReply(input: InputReply): Promise<ResData<void>>;

    likeBottle(input: InputLikeBottle): Promise<ResData<LikeBottleResult>>;

    sendFeedback(content: string): Promise<ResData<void>>;

    getFeedbackHasReply(): Promise<ResData<FeedbackWithReply[]>>;

    getAllFeedback(): Promise<ResData<FeedbackWithReply[]>>;

    markFeedbackAsRead(feedbackId: number): Promise<ResData<void>>;

    setOnFeedbackLoadCallback(callback: (feedback: FeedbackWithReply[]) => void): void;

    setOnInventoryLoadCallback(callback: (inventory: InventoryData) => void): void;
}

export interface WalkResult {
    id: number;
    content: string;
    createdAt: Date;
    likes: number;  // Number of likes for this message
    replies: ReplyDataType[];
    replyCount: number;
    canReply: boolean;
    replyProofKey?: string;
    seal: 'normal' | 'steel';
    photoUrl?: string;  // Optional photo URL from server
}

export interface ReplyDataType {
    id: number;
    content: string;
    createdAt: Date;
    score: number;
    likes: number;  // Number of likes for this reply
}

export interface InputReply {
    messageId: number;
    content: string;
    replyCount: number;
    proofKey: string;
}

export interface InputLikeBottle {
    message?: {
        messageId: number;
        shell: number;
    };
    replies?: {
        replyId: number;
        shell: number;
    }[];
}

export interface LikeBottleResult {
    totalShellsSpent: number;
}

export interface FeedbackWithReply {
    id: number;
    message: string;
    created_at: string;
    reply: string | null;
    reply_at: string | null;
    read_at: string | null;
}

export interface InventoryData {
    shell: number;
}

export interface WalkResultWithRewards {
    message: WalkResult | undefined;
    gifts: Record<"shell", number> | undefined;
}

export type ResData<T> = {
    success: boolean;
    error: string;
    data: T;
};