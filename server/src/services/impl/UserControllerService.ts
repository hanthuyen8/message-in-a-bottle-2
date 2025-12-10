import {err, ok, Result} from 'neverthrow';
import IUserControllerService from '../IUserControllerService';
import IDatabaseManager from '../IDatabaseManager';
import IRedisDatabase from '../IRedisDatabase';
import ILogger from '../ILogger';
import {User} from '../../models/User';
import {ApiError, DataNotFoundError} from '../../types/Errors';
import RedisKeys from '../../data/RedisKeys';

export default class UserControllerService implements IUserControllerService {
    private readonly logger: ILogger;
    private readonly CACHE_TTL = 900; // 15 minutes

    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly redisDatabase: IRedisDatabase,
        logger: ILogger
    ) {
        this.logger = logger.clone('[USER_CTRL]');
    }

    async getUserByUsername(username: string): Promise<Result<User, ApiError>> {
        // Check cache first
        const cachedUserR = await this.redisDatabase.hashes.readField(RedisKeys.USER_INFO.BY_NAME, username);
        if (cachedUserR.isOk() && cachedUserR.value) {
            try {
                const cachedUser = JSON.parse(cachedUserR.value) as User;
                this.logger.info(`Cache hit for username: ${username}`);
                return ok(cachedUser);
            } catch (parseError) {
                this.logger.warn(`Failed to parse cached user for username=${username}, fetching from DB`);
            }
        }

        // Query database with login tracking
        this.logger.info(`Cache miss for username: ${username}, querying database`);
        return this.fetchUserFromDatabase(username);
    }

    async getCachedUserByUid(uid: number): Promise<Result<User, ApiError>> {
        // Check cache first
        const cachedUserR = await this.redisDatabase.hashes.readField(RedisKeys.USER_INFO.BY_UID, uid.toString());
        if (cachedUserR.isOk() && cachedUserR.value) {
            try {
                const cachedUser = JSON.parse(cachedUserR.value) as User;
                this.logger.info(`Cache hit for uid: ${uid}`);
                return ok(cachedUser);
            } catch (parseError) {
                this.logger.warn(`Failed to parse cached user for uid=${uid}`);
            }
        }

        return err(new DataNotFoundError(`User not found in cache: uid=${uid}`));
    }

    private async fetchUserFromDatabase(username: string): Promise<Result<User, ApiError>> {
        // Call user_login function which updates last_login_at and logs access
        const loginQueryR = await this.databaseManager.query(
            `SELECT *
             FROM user_account
             WHERE username = $1`,
            [username]
        );

        if (loginQueryR.isErr()) {
            this.logger.error(`Failed to call user_login: ${loginQueryR.error.message}`);
            return err(loginQueryR.error);
        }

        if (loginQueryR.value.rows.length === 0) {
            return err(new DataNotFoundError(`User not found: username=${username}`));
        }

        const loginRow = loginQueryR.value.rows[0];
        const uid = loginRow.uid;
        const user = {
            uid: uid,
            username: loginRow.username,
            createdAt: loginRow.created_at,
            ipAddress: loginRow.ip_address || null,
            deviceInfo: loginRow.device_info || null,
            clientSecret: loginRow.client_secret,
        } satisfies User;

        // Cache the user in both Redis hashes
        const userData = JSON.stringify(user);
        await Promise.all([
            this.redisDatabase.hashes.addWithTTL(RedisKeys.USER_INFO.BY_UID, [user.uid.toString(), userData], this.CACHE_TTL),
            this.redisDatabase.hashes.addWithTTL(RedisKeys.USER_INFO.BY_NAME, [user.username, userData], this.CACHE_TTL)
        ]);
        this.logger.info(`Cached user: uid=${user.uid}, username=${user.username}`);

        return ok(user);
    }

    destroy(): void {
        this.logger.info('Destroying UserControllerService');
        // No cleanup needed for Redis connections (managed by RedisDatabase)
    }
}