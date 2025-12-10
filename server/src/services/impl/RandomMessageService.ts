import {IDatabaseManager, ILogger} from "../index";
import {err, ok, Result} from "neverthrow";
import {ApiError, DataNotFoundError} from "../../types/Errors";
import IRandomMessageService, {RandomMessage} from "../IRandomMessageService";
import IBloomFilterService from "../IBloomFilterService";
import IMessagePoolService from "../IMessagePoolService";
import IReplyService from "../IReplyService";
import {decryptContent} from "../../utils/Encryption";
import {REPLY_SOFT_LIMIT} from "../../utils/Constants";

const MAX_RANDOM_MESSAGES = 15; // mỗi lần query sẽ lấy tối đa 15 tin nhắn ngẫu nhiên
const RANDOM_RATE = 0.05; // xác suất không trả về tin nhắn nào là 5%

/* WARN: Deprecated */
export default class RandomMessageService implements IRandomMessageService {
    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger,
        private readonly bloomFilterService: IBloomFilterService,
        private readonly messagePoolService: IMessagePoolService,
        private readonly replyService: IReplyService,
        private readonly xorKey: number
    ) {
    }

    async getRandomMessage(uid: number): Promise<Result<RandomMessage, ApiError>> {
        const rateLimitR = await this.messagePoolService.checkRateLimit(uid);
        if (rateLimitR.isErr()) {
            return err(rateLimitR.error);
        }

        if (!rateLimitR.value) {
            this.logger.info(`Rate limit exceeded for uid ${uid}`);
            return ok(null);
        }

        // Add 5% chance to return null even after passing rate limit
        if (Math.random() < RANDOM_RATE) {
            this.logger.info(`Random null return for uid ${uid}`);
            return ok(null);
        }

        const poolR = await this.messagePoolService.getPool(uid);
        if (poolR.isErr()) {
            return err(poolR.error);
        }

        let pool = poolR.value?.pool || [];

        if (pool.length === 0) {
            const rebuildR = await this.rebuildPool(uid);
            if (rebuildR.isErr()) {
                return err(rebuildR.error);
            }
            pool = rebuildR.value;
        }

        if (pool.length === 0) {
            this.logger.info(`No new messages available for uid ${uid}`);
            await this.messagePoolService.updateLastRequest(uid);
            return ok(null);
        }

        const selectedMessageIdR = this.messagePoolService.pickRandom(pool);
        if (selectedMessageIdR.isErr()) {
            // this should never happen, but just in case
            this.logger.info(`No new messages available for uid ${uid}`);
            await this.messagePoolService.updateLastRequest(uid);
            return ok(null);
        }

        await this.messagePoolService.updatePool(uid, pool);
        await this.messagePoolService.updateLastRequest(uid);

        const selectedMessageId = selectedMessageIdR.value;
        
        // Get reply IDs for composite key
        const repliesR = await this.replyService.getRepliesForMessage(selectedMessageId);
        const replyIds = repliesR.isOk() ? repliesR.value.map(r => r.id).sort((a, b) => a - b) : [];
        const replyIdsStr = replyIds.length > 0 ? replyIds.join(',') : '';
        const compositeKey = `${selectedMessageId}:${replyIdsStr}`;
        
        await this.bloomFilterService.addMessageComposite(uid, compositeKey);

        if (pool.length === 1) {
            this.refillPoolBackground(uid);
        }

        const messageR = await this.getMessageById(selectedMessageId);
        if (messageR.isErr()) {
            return ok(null); // may be deleted, just return null
        }

        this.logger.info(`Returned message ${selectedMessageId} to uid ${uid}, ${pool.length} messages remaining in pool`);
        return ok(messageR.value);
    }

    private async rebuildPool(uid: number): Promise<Result<number[], ApiError>> {
        const bloomExistsR = await this.bloomFilterService.load(uid);
        if (bloomExistsR.isErr()) {
            return err(bloomExistsR.error);
        }

        if (!bloomExistsR.value) {
            return await this.firstTimeUserFlow(uid);
        } else {
            return await this.returningUserFlow(uid);
        }
    }

    private async firstTimeUserFlow(uid: number): Promise<Result<number[], ApiError>> {
        const randomMessagesR = await this.queryRandomMessages(uid, MAX_RANDOM_MESSAGES);
        if (randomMessagesR.isErr()) {
            return err(randomMessagesR.error);
        }

        if (randomMessagesR.value.length === 0) {
            return ok([]);
        }

        const createBloomR = await this.bloomFilterService.create(uid);
        if (createBloomR.isErr()) {
            return err(createBloomR.error);
        }

        const messageIds = randomMessagesR.value.map(message => message.id);
        this.logger.info(`First-time user flow for uid ${uid}: found ${randomMessagesR.value.length} messages`);
        return ok(messageIds);
    }

    private async returningUserFlow(uid: number): Promise<Result<number[], ApiError>> {
        const randomMessagesR = await this.queryRandomMessagesWithReplies(uid, MAX_RANDOM_MESSAGES);
        if (randomMessagesR.isErr()) {
            return err(randomMessagesR.error);
        }

        const filteredMessages: number[] = [];
        for (const message of randomMessagesR.value) {
            // Create composite key: messageId:replyId1,replyId2,...
            const replyIdsStr = message.replyIds.length > 0 ? message.replyIds.join(',') : '';
            const compositeKey = `${message.id}:${replyIdsStr}`;
            
            // Check bloom filter with composite key
            const containsR = await this.bloomFilterService.containsComposite(uid, compositeKey);
            if (containsR.isErr()) {
                return err(containsR.error);
            }
            if (!containsR.value) {
                filteredMessages.push(message.id);
            }
        }

        this.logger.info(`Returning user flow for uid ${uid}: filtered ${filteredMessages.length} from ${randomMessagesR.value.length} messages`);
        return ok(filteredMessages);
    }

    private async queryRandomMessages(uid: number, count: number): Promise<Result<{id: number, uid: number}[], ApiError>> {
        const randomValue = Math.random();

        const queryR = await this.databaseManager.query(`
            SELECT id, uid
            FROM user_message
            WHERE rand_value >= $1
            ORDER BY rand_value
                LIMIT $2
        `, [randomValue, count]);

        if (queryR.isErr()) {
            this.logger.error(`Failed to query random messages for uid ${uid}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        const messages = queryR.value.rows.map(row => ({id: row.id, uid: row.uid}));

        this.logger.info(`Queried ${messages.length} random messages for uid ${uid}`);
        return ok(messages);
    }

    private async queryRandomMessagesWithReplies(uid: number, count: number): Promise<Result<{id: number, replyIds: number[]}[], ApiError>> {
        const randomValue = Math.random();

        const queryR = await this.databaseManager.query(`
            SELECT 
                m.id,
                COALESCE(array_agg(r.id ORDER BY r.id) FILTER (WHERE r.id IS NOT NULL), ARRAY[]::integer[]) as reply_ids
            FROM user_message m
            LEFT JOIN user_message_reply r ON r.message_id = m.id
            WHERE m.rand_value >= $1
            GROUP BY m.id, m.rand_value
            ORDER BY m.rand_value
            LIMIT $2
        `, [randomValue, count]);

        if (queryR.isErr()) {
            this.logger.error(`Failed to query random messages with replies for uid ${uid}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        const messages = queryR.value.rows.map(row => ({
            id: row.id,
            replyIds: row.reply_ids || []
        }));

        this.logger.info(`Queried ${messages.length} random messages with replies for uid ${uid}`);
        return ok(messages);
    }

    private async getMessageById(messageId: number): Promise<Result<RandomMessage, ApiError>> {
        const queryR = await this.databaseManager.query(`
            SELECT id, content, created_at, seal, likes
            FROM user_message
            WHERE id = $1
        `, [messageId]);

        if (queryR.isErr()) {
            this.logger.error(`Failed to get message ${messageId}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        if (queryR.value.rows.length === 0) {
            return err(new DataNotFoundError(`Message ${messageId} not found`));
        }

        const row = queryR.value.rows[0];
        const decryptedContent = decryptContent(row.content, this.xorKey);
        const seal = row.seal || 'normal';

        // Get replies for this message
        const repliesR = await this.replyService.getRepliesForMessage(messageId);
        const replies = repliesR.isOk() ? repliesR.value : [];
        const replyCount = replies.length;
        const canReply = replyCount < REPLY_SOFT_LIMIT && seal !== 'steel';

        // Generate proof key only if replies are allowed
        const replyProofKey = canReply
            ? this.replyService.generateReplyProofKey(messageId, replyCount)
            : undefined;

        return ok({
            id: messageId,
            content: decryptedContent,
            createdAt: new Date(row.created_at),
            likes: row.likes || 0,
            replies: replies.map(r => {
                return {
                    id: r.id,
                    content: r.content,
                    createdAt: r.createdAt,
                    score: r.score,
                    likes: r.likes || 0
                };
            }),
            replyCount,
            canReply,
            replyProofKey,
            seal
        });
    }

    private refillPoolBackground(uid: number): void {
        setTimeout(async () => {
            try {
                const rebuildR = await this.rebuildPool(uid);
                if (rebuildR.isOk() && rebuildR.value.length > 0) {
                    const currentPoolR = await this.messagePoolService.getPool(uid);
                    if (currentPoolR.isOk() && currentPoolR.value) {
                        const combinedPool = [...currentPoolR.value.pool, ...rebuildR.value];
                        await this.messagePoolService.updatePool(uid, combinedPool);
                        this.logger.info(`Background refill completed for uid ${uid}: added ${rebuildR.value.length} messages`);
                    }
                }
            } catch (error) {
                this.logger.error(`Background refill failed for uid ${uid}: ${error.message}`);
            }
        }, 0);
    }
}