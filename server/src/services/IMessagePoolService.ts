import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export type MessagePool = {
    pool: number[];
    lastRequest: number;
};

export default interface IMessagePoolService {
    getPool(uid: number): Promise<Result<MessagePool | null, ApiError>>;
    updatePool(uid: number, pool: number[]): Promise<Result<void, ApiError>>;
    pickRandom(pool: number[]): Result<number, ApiError>;
    checkRateLimit(uid: number): Promise<Result<boolean, ApiError>>;
    updateLastRequest(uid: number): Promise<Result<void, ApiError>>;
}