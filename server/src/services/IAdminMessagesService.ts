import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";
import {Reply} from "./IReplyService";

export interface AdminMessageWithUser {
    id: number;
    uid: number;
    username: string;
    nick_name: string | null;
    content: string;
    created_at: string;
    tags: string[] | null;
    reply_count: number;
}

export interface AdminMessagesResponse {
    messages: AdminMessageWithUser[];
    pagination: {
        page: number;
        limit: number;
        total: number;
    };
}

export interface AdminStatistics {
    totalUsers: number;
    totalMessages: number;
    totalReplies: number;
    totalReadMessages: number;
}

export interface AdminReplyWithUser {
    id: number;
    uid: number;
    username: string;
    nick_name: string | null;
    message_id: number;
    content: string;
    created_at: string;
    score: number;
}

export interface AdminRepliesResponse {
    replies: AdminReplyWithUser[];
    pagination: {
        page: number;
        limit: number;
        total: number;
    };
}

export default interface IAdminMessagesService {
    getMessages(page: number, limit: number): Promise<Result<AdminMessagesResponse, ApiError>>;
    getMessageById(id: number): Promise<Result<AdminMessageWithUser, ApiError>>;
    getAllReplies(page: number, limit: number): Promise<Result<AdminRepliesResponse, ApiError>>;
    classifyMessage(id: number, tag: string): Promise<Result<void, ApiError>>;
    deleteMessage(id: number): Promise<Result<void, ApiError>>;
    updateMessageContent(id: number, content: string): Promise<Result<void, ApiError>>;
    getStatistics(): Promise<Result<AdminStatistics, ApiError>>;
    getRepliesForMessage(messageId: number): Promise<Result<AdminReplyWithUser[], ApiError>>;
    updateReplyContent(replyId: number, content: string): Promise<Result<void, ApiError>>;
    deleteReply(replyId: number): Promise<Result<void, ApiError>>;
}