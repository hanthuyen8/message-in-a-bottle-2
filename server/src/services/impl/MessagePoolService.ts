import {ILogger, IRedisDatabase} from "../index";
import {err, ok, Result} from "neverthrow";
import {ApiError, DatabaseError} from "../../types/Errors";
import IMessagePoolService, {MessagePool} from "../IMessagePoolService";
import RedisKeys from "../../data/RedisKeys";

const RATE_LIMIT_SECONDS = 5; // mỗi user bị giới hạn 5 giây mới xem được 1 tin nhắn mới.
const POOL_TTL = 60 * 30; // 30 phút

export default class MessagePoolService implements IMessagePoolService {

    constructor(
        private readonly redis: IRedisDatabase,
        private readonly logger: ILogger
    ) {
    }

    async getPool(uid: number): Promise<Result<MessagePool | null, ApiError>> {
        const fieldName = uid.toString();
        const dataR = await this.redis.hashes.readField(RedisKeys.MESSAGE_POOL, fieldName);

        if (dataR.isErr()) {
            this.logger.error(`Failed to get pool for uid ${uid}: ${dataR.error.message}`);
            return err(new DatabaseError(`Failed to get message pool`));
        }

        if (!dataR.value) {
            return ok(null);
        }

        try {
            // Handle empty strings explicitly
            if (dataR.value.trim() === '') {
                return err(new DatabaseError(`Empty JSON string`));
            }
            const pool: MessagePool = JSON.parse(dataR.value);
            this.logger.info(`Retrieved pool for uid ${uid} with ${pool.pool.length} messages`);
            return ok(pool);
        } catch (error) {
            this.logger.error(`Failed to parse pool data for uid ${uid}: ${error.message}`);
            return err(new DatabaseError(`Failed to parse pool data`));
        }
    }

    async updatePool(uid: number, pool: number[]): Promise<Result<void, ApiError>> {
        const fieldName = uid.toString();
        const existingPoolR = await this.getPool(uid);

        if (existingPoolR.isErr()) {
            return err(existingPoolR.error);
        }

        const lastRequest = existingPoolR.value?.lastRequest || Date.now();
        const poolData: MessagePool = {
            pool,
            lastRequest
        };

        const setR = await this.redis.hashes.addWithTTL(RedisKeys.MESSAGE_POOL, [fieldName, JSON.stringify(poolData)], POOL_TTL);

        if (setR.isErr()) {
            this.logger.error(`Failed to update pool for uid ${uid}: ${setR.error.message}`);
            return err(new DatabaseError(`Failed to update message pool`));
        }

        this.logger.info(`Updated pool for uid ${uid} with ${pool.length} messages`);
        return ok(undefined);
    }

    pickRandom(pool: number[]): Result<number, ApiError> {
        if (pool.length === 0) {
            return err(new DatabaseError('Cannot pick from empty pool'));
        }
        const randomIndex = Math.floor(Math.random() * pool.length);
        return ok(pool.splice(randomIndex, 1)[0]);
    }

    async checkRateLimit(uid: number): Promise<Result<boolean, ApiError>> {
        const poolR = await this.getPool(uid);

        if (poolR.isErr()) {
            return err(poolR.error);
        }

        if (!poolR.value) {
            return ok(true);
        }

        const timeSinceLastRequest = (Date.now() - poolR.value.lastRequest) / 1000;
        const isAllowed = timeSinceLastRequest > RATE_LIMIT_SECONDS;

        this.logger.info(`Rate limit check for uid ${uid}: ${timeSinceLastRequest}s since last request, allowed: ${isAllowed}`);
        return ok(isAllowed);
    }

    async updateLastRequest(uid: number): Promise<Result<void, ApiError>> {
        const fieldName = uid.toString();
        const existingPoolR = await this.getPool(uid);

        if (existingPoolR.isErr()) {
            return err(existingPoolR.error);
        }

        const poolData: MessagePool = {
            pool: existingPoolR.value?.pool || [],
            lastRequest: Date.now()
        };

        const setR = await this.redis.hashes.addWithTTL(RedisKeys.MESSAGE_POOL, [fieldName, JSON.stringify(poolData)], POOL_TTL);

        if (setR.isErr()) {
            this.logger.error(`Failed to update last request for uid ${uid}: ${setR.error.message}`);
            return err(new DatabaseError(`Failed to update last request time`));
        }

        this.logger.info(`Updated last request time for uid ${uid}`);
        return ok(undefined);
    }
}