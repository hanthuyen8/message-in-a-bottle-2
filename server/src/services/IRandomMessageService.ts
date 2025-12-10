import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export type RandomMessage = {
    id: number;                    // Message ID for replies
    content: string;
    createdAt: Date;
    likes: number;                 // Number of likes for this message
    replies: ReplyDataType[];             // Array of reply contents
    replyCount: number;            // Current number of replies
    canReply: boolean;             // Whether replies are allowed (count < REPLY_SOFT_LIMIT)
    replyProofKey?: string;        // Hash proof for soft limit (only if canReply is true)
    seal: 'normal' | 'steel';      // Message seal type
} | null;

export type ReplyDataType = {
    id: number;
    content: string;
    createdAt: Date;
    score: number;
    likes: number;                 // Number of likes for this reply
};

/* WARN: Deprecated */
export default interface IRandomMessageService {
    getRandomMessage(uid: number): Promise<Result<RandomMessage, ApiError>>;
}