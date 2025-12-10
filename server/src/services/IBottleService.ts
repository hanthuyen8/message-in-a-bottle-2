import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";
import {RandomMessage} from "./IRandomMessageService";

export type NullReason = 'rate_limit' | 'random_chance' | 'empty_pool' | 'message_deleted';

export type BottleResult = {
    message?: RandomMessage;
    nullReason?: NullReason;
};

export default interface IBottleService {
    tryGetNextBottle(uid: number): Promise<Result<BottleResult, ApiError>>;
    bottleOpened(uid: number): Promise<Result<void, ApiError>>;
}