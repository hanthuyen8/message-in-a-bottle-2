import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export type Reply = {
    id: number;
    uid: number;
    messageId: number;
    content: string;
    createdAt: Date;
    score: number;
    likes: number;
};

export type ReplyResult = {
    id: number;
    messageId: number;
    content: string;
    createdAt: Date;
};

export default interface IReplyService {
    sendReply(
        uid: number, 
        messageId: number, 
        content: string,
        replyCount: number,        // Count at time user received message
        proofKey: string           // Hash proof for soft limit
    ): Promise<Result<ReplyResult, ApiError>>;
    
    sendAdminReply(
        messageId: number, 
        content: string
    ): Promise<Result<ReplyResult, ApiError>>;
    
    getRepliesForMessage(messageId: number): Promise<Result<Reply[], ApiError>>;
    getReplyCount(messageId: number): Promise<Result<number, ApiError>>;
    generateReplyProofKey(messageId: number, replyCount: number): string;
    verifyReplyProof(messageId: number, replyCount: number, proofKey: string): boolean;
}