import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export default interface IBloomFilterService {
    create(uid: number): Promise<Result<void, ApiError>>;
    addMessage(uid: number, messageId: number): Promise<Result<void, ApiError>>;
    addMessageComposite(uid: number, compositeKey: string): Promise<Result<void, ApiError>>;
    contains(uid: number, messageId: number): Promise<Result<boolean, ApiError>>;
    containsComposite(uid: number, compositeKey: string): Promise<Result<boolean, ApiError>>;
    load(uid: number): Promise<Result<boolean, ApiError>>;
    save(uid: number): Promise<Result<void, ApiError>>;
}