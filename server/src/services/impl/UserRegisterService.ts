import {v4 as uuidv4} from 'uuid';
import IUserRegisterService, {RegisterResult} from '../IUserRegisterService';
import IDatabaseManager from '../IDatabaseManager';
import ILogger from '../ILogger';
import {err, ok, Result} from "neverthrow";
import {ApiError} from "../../types/Errors";
import crypto from "crypto";

export default class UserRegisterService implements IUserRegisterService {
    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger
    ) {
    }

    async registerUser(ipAddress?: string, deviceInfo?: string): Promise<Result<RegisterResult, ApiError>> {
        this.logger.info('Starting user registration process');

        const username = uuidv4();
        const clientSecret = crypto.randomBytes(32).toString('hex');
        this.logger.info(`Assigned username: ${username}`);

        const userResultR = await this.databaseManager.query(`
            INSERT INTO user_account (username, client_secret, ip_address, device_info)
            VALUES ($1, $2, $3, $4) RETURNING uid, created_at
        `, [
            username,
            clientSecret,
            ipAddress || null,
            deviceInfo || null
        ]);

        if (userResultR.isErr()) {
            this.logger.error(`Failed to register user: ${userResultR.error.message}`);
            return err(userResultR.error);
        }

        const userData = userResultR.value.rows[0];
        const uid = userData.uid;

        this.logger.info(`User registered successfully: ${username} (uid: ${uid})`);

        return ok({
            username,
            clientSecret: clientSecret,
            createdAt: userData.created_at
        } satisfies RegisterResult);
    }
}

