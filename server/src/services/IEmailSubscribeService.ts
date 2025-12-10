import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export interface EmailSubscription {
    uid: number;
    email: string;
    unsubscribe_token: string;
    active: boolean;
    language: string;
    created_at: string;
    updated_at: string;
}

export default interface IEmailSubscribeService {
    subscribe(uid: number, email: string, language: string): Promise<Result<void, ApiError>>;

    unsubscribeByUid(uid: number): Promise<Result<void, ApiError>>;

    unsubscribeByToken(token: string): Promise<Result<void, ApiError>>;

    getSubscription(uid: number): Promise<Result<EmailSubscription | null, ApiError>>;

    sendWelcomeEmail(email: string, language: string, unsubscribeToken: string): Promise<Result<void, ApiError>>;
}