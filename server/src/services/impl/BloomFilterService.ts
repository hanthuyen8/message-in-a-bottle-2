import {IDatabaseManager, ILogger} from "../index";
import {err, ok, Result} from "neverthrow";
import {ApiError, DatabaseError, DataNotFoundError} from "../../types/Errors";
import IBloomFilterService from "../IBloomFilterService";
import pkg from "bloom-filters";
import type { BloomFilter as BloomFilterType } from "bloom-filters";
const {BloomFilter} = pkg;

export default class BloomFilterService implements IBloomFilterService {
    private bloomFilters: Map<number, BloomFilterType> = new Map();
    private messageCounts: Map<number, number> = new Map();

    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger
    ) {
    }

    async create(uid: number): Promise<Result<void, ApiError>> {
        const bloomFilter = new BloomFilter(10000, 4);
        this.bloomFilters.set(uid, bloomFilter);
        this.messageCounts.set(uid, 0);

        const insertR = await this.databaseManager.query(`
            INSERT INTO user_bloom_filters (user_id, bloom_data, message_count)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id) DO UPDATE SET
                bloom_data = EXCLUDED.bloom_data,
                message_count = EXCLUDED.message_count,
                updated_at = NOW()
        `, [uid, Buffer.from(JSON.stringify(bloomFilter.saveAsJSON())), 0]);

        if (insertR.isErr()) {
            this.logger.error(`Failed to create bloom filter for uid ${uid}: ${insertR.error.message}`);
            return err(insertR.error);
        }

        this.logger.info(`Bloom filter created for uid ${uid}`);
        return ok(undefined);
    }

    async addMessage(uid: number, messageId: number): Promise<Result<void, ApiError>> {
        let bloomFilter = this.bloomFilters.get(uid);
        if (!bloomFilter) {
            const loadR = await this.load(uid);
            if (loadR.isErr()) {
                return err(loadR.error);
            }
            if (!loadR.value) {
                const createR = await this.create(uid);
                if (createR.isErr()) {
                    return err(createR.error);
                }
            }
            bloomFilter = this.bloomFilters.get(uid)!;
        }

        bloomFilter.add(messageId.toString());
        
        // Increment message count
        const currentCount = this.messageCounts.get(uid) || 0;
        this.messageCounts.set(uid, currentCount + 1);
        
        const saveR = await this.save(uid);
        if (saveR.isErr()) {
            return err(saveR.error);
        }

        this.logger.info(`Message ${messageId} added to bloom filter for uid ${uid}`);
        return ok(undefined);
    }

    async addMessageComposite(uid: number, compositeKey: string): Promise<Result<void, ApiError>> {
        let bloomFilter = this.bloomFilters.get(uid);
        if (!bloomFilter) {
            const loadR = await this.load(uid);
            if (loadR.isErr()) {
                return err(loadR.error);
            }
            if (!loadR.value) {
                const createR = await this.create(uid);
                if (createR.isErr()) {
                    return err(createR.error);
                }
            }
            bloomFilter = this.bloomFilters.get(uid)!;
        }

        bloomFilter.add(compositeKey);
        
        // Increment message count
        const currentCount = this.messageCounts.get(uid) || 0;
        this.messageCounts.set(uid, currentCount + 1);
        
        const saveR = await this.save(uid);
        if (saveR.isErr()) {
            return err(saveR.error);
        }

        this.logger.info(`Composite key ${compositeKey} added to bloom filter for uid ${uid}`);
        return ok(undefined);
    }

    async contains(uid: number, messageId: number): Promise<Result<boolean, ApiError>> {
        let bloomFilter = this.bloomFilters.get(uid);
        if (!bloomFilter) {
            const loadR = await this.load(uid);
            if (loadR.isErr()) {
                return err(loadR.error);
            }
            if (!loadR.value) {
                return ok(false);
            }
            bloomFilter = this.bloomFilters.get(uid)!;
        }

        const contains = bloomFilter.has(messageId.toString());
        return ok(contains);
    }

    async containsComposite(uid: number, compositeKey: string): Promise<Result<boolean, ApiError>> {
        let bloomFilter = this.bloomFilters.get(uid);
        if (!bloomFilter) {
            const loadR = await this.load(uid);
            if (loadR.isErr()) {
                return err(loadR.error);
            }
            if (!loadR.value) {
                return ok(false);
            }
            bloomFilter = this.bloomFilters.get(uid)!;
        }

        const contains = bloomFilter.has(compositeKey);
        return ok(contains);
    }

    async load(uid: number): Promise<Result<boolean, ApiError>> {
        const queryR = await this.databaseManager.query(`
            SELECT bloom_data, message_count FROM user_bloom_filters
            WHERE user_id = $1
        `, [uid]);

        if (queryR.isErr()) {
            this.logger.error(`Failed to load bloom filter for uid ${uid}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        if (queryR.value.rows.length === 0) {
            return ok(false);
        }

        try {
            const row = queryR.value.rows[0];
            const bloomData = row.bloom_data;
            
            // Check if bloom_data is NULL (happens when we clear filters)
            if (!bloomData) {
                return ok(false);
            }
            
            const messageCount = row.message_count || 0;
            const bloomFilter = BloomFilter.fromJSON(JSON.parse(bloomData.toString()));
            this.bloomFilters.set(uid, bloomFilter);
            this.messageCounts.set(uid, messageCount);
            this.logger.info(`Bloom filter loaded for uid ${uid} with ${messageCount} messages`);
            return ok(true);
        } catch (error) {
            this.logger.error(`Failed to parse bloom filter for uid ${uid}: ${error.message}`);
            return err(new DatabaseError(`Failed to parse bloom filter`));
        }
    }

    async save(uid: number): Promise<Result<void, ApiError>> {
        const bloomFilter = this.bloomFilters.get(uid);
        if (!bloomFilter) {
            return err(new DataNotFoundError(`No bloom filter found for uid ${uid}`));
        }

        const messageCount = this.messageCounts.get(uid) || 0;
        
        const updateR = await this.databaseManager.query(`
            UPDATE user_bloom_filters
            SET bloom_data = $2, message_count = $3, updated_at = NOW()
            WHERE user_id = $1
        `, [uid, Buffer.from(JSON.stringify(bloomFilter.saveAsJSON())), messageCount]);

        if (updateR.isErr()) {
            this.logger.error(`Failed to save bloom filter for uid ${uid}: ${updateR.error.message}`);
            return err(updateR.error);
        }

        this.logger.info(`Bloom filter saved for uid ${uid}`);
        return ok(undefined);
    }
}