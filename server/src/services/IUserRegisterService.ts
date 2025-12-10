import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export interface RegisterResult {
    username: string;
    clientSecret: string;
    createdAt: string;
}

export default interface IUserRegisterService {
    /**
     * Register a new user with generated username and secure client secret
     */
    registerUser(ipAddress?: string, deviceInfo?: string): Promise<Result<RegisterResult, ApiError>>;
}