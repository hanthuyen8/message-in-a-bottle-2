import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export interface FeedbackWithUser {
    id: number;
    uid: number;
    username: string;
    nick_name: string | null;
    message: string;
    created_at: string;
    reply: string | null;
    reply_at: string | null;
    read_at: string | null;
}

export interface FeedbackResponse {
    feedback: FeedbackWithUser[];
    pagination: {
        page: number;
        limit: number;
        total: number;
    };
}

export interface UserFeedback {
    id: number;
    message: string;
    created_at: string;
    reply: string | null;
    reply_at: string | null;
    read_at: string | null;
}

export interface UserFeedbackReplyResponse {
    uid: number;
    username: string;
}

export default interface IFeedbackService {
    sendFeedback(uid: number, message: string): Promise<Result<void, ApiError>>;

    getFeedback(page: number, limit: number): Promise<Result<FeedbackResponse, ApiError>>;

    getUserFeedbackWithReplies(uid: number): Promise<Result<UserFeedback[], ApiError>>;

    markFeedbackAsRead(uid: number, feedbackId: number): Promise<Result<void, ApiError>>;

    getFeedbackWithUnreadReplies(uid: number): Promise<Result<UserFeedback[], ApiError>>;

    replyToFeedback(feedbackId: number, reply: string): Promise<Result<UserFeedbackReplyResponse, ApiError>>;
}