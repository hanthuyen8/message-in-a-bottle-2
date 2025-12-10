import {IDatabaseManager, ILogger} from "../index";
import {err, ok, Result} from "neverthrow";
import {ApiError} from "../../types/Errors";
import IWriteMessageService from "../IWriteMessageService";
import { encryptContent } from "../../utils/Encryption";

export default class WriteMessageService implements IWriteMessageService {
    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger,
        private readonly xorKey: number
    ) {
    }

    async writeMessage(uid: number, content: string, seal: 'normal' | 'steel' = 'normal'): Promise<Result<void, ApiError>> {
        const encryptedContent = encryptContent(content, this.xorKey);
        const insertR = await this.databaseManager.query(`
            INSERT INTO user_message (uid, content, seal)
            VALUES ($1, $2, $3)
        `, [uid, encryptedContent, seal]);
        if (insertR.isErr()) {
            this.logger.error(`Failed to write message for uid ${uid}: ${insertR.error.message}`);
            return err(insertR.error);
        }
        const shortMessage = content.length > 100 ? content.slice(0, 100) + '...' : content;
        this.logger.info(`Message written successfully for uid ${uid} with seal ${seal}: ${shortMessage}`);
        return ok(undefined);
    }
}