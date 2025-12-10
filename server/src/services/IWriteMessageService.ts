import {Result} from "neverthrow";
import {ApiError} from "../types/Errors";

export default interface IWriteMessageService {
    writeMessage(uid: number, content: string, seal?: 'normal' | 'steel'): Promise<Result<void, ApiError>>;
}