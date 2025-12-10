import {IDatabaseManager, ILogger} from "../index";
import IRedisDatabase from "../IRedisDatabase";
import RedisKeys from "../../data/RedisKeys";
import {err, ok, Result} from "neverthrow";
import {ApiError, DatabaseError} from "../../types/Errors";
import IFeedbackService, {
    FeedbackResponse,
    FeedbackWithUser,
    UserFeedback,
    UserFeedbackReplyResponse
} from "../IFeedbackService";

export default class FeedbackService implements IFeedbackService {
    private readonly CACHE_TTL = {
        USER_FEEDBACK: 20 * 60, // 20 minutes
        ADMIN_FEEDBACK: 15 * 60, // 15 minutes
        UNREAD_COUNT: 10 * 60    // 10 minutes
    };

    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger,
        private readonly redisDatabase: IRedisDatabase
    ) {
    }

    private getUserFeedbackHashField(uid: number): string {
        return uid.toString();
    }

    private getAdminFeedbackHashField(page: number, limit: number): string {
        return `page:${page}:limit:${limit}`;
    }

    private async invalidateUserCache(uid: number): Promise<void> {
        const userField = this.getUserFeedbackHashField(uid);
        await this.redisDatabase.hashes.remove(RedisKeys.FEEDBACK.USERS_HASH, [userField]);
        this.logger.debug(`Invalidated user feedback cache for uid: ${uid}`);
    }

    private async invalidateAdminCache(): Promise<void> {
        await this.redisDatabase.delAllKeys(RedisKeys.FEEDBACK.ADMIN_PATTERN);
        this.logger.debug('Invalidated admin feedback cache');
    }

    async sendFeedback(uid: number, message: string): Promise<Result<void, ApiError>> {
        const insertR = await this.databaseManager.query(
            'INSERT INTO user_feedback (uid, message) VALUES ($1, $2)',
            [uid, message]
        );

        if (insertR.isErr()) {
            this.logger.error(`Failed to send feedback: ${insertR.error.message}`);
            return err(insertR.error);
        }

        // Invalidate caches after successful feedback submission
        await Promise.all([
            this.invalidateUserCache(uid),
            this.invalidateAdminCache()
        ]);

        this.logger.info(`Feedback submitted by user ${uid}`);
        return ok(undefined);
    }

    async getFeedback(page: number, limit: number): Promise<Result<FeedbackResponse, ApiError>> {
        const cacheField = this.getAdminFeedbackHashField(page, limit);
        
        // Try to get from cache first
        const cachedR = await this.redisDatabase.hashes.readField(RedisKeys.FEEDBACK.ADMIN_HASH, cacheField);
        if (cachedR.isOk() && cachedR.value) {
            try {
                const cached: FeedbackResponse = JSON.parse(cachedR.value);
                this.logger.debug(`Retrieved page ${page} admin feedback from cache (${cached.feedback.length} entries)`);
                return ok(cached);
            } catch (error) {
                this.logger.warn(`Failed to parse cached admin feedback for page ${page}: ${error}`);
            }
        }

        // Cache miss or parse error, query database
        const offset = (page - 1) * limit;

        // Get total count
        const countR = await this.databaseManager.query(
            'SELECT COUNT(*) as total FROM user_feedback',
            []
        );

        if (countR.isErr()) {
            this.logger.error(`Failed to get feedback count: ${countR.error.message}`);
            return err(countR.error);
        }

        const total = parseInt(countR.value.rows[0].total);

        // Get paginated feedback with user info
        const feedbackR = await this.databaseManager.query(`
                SELECT f.id,
                       f.uid,
                       f.message,
                       f.created_at,
                       f.reply,
                       f.reply_at,
                       f.read_at,
                       u.username,
                       u.nick_name
                FROM user_feedback f
                         JOIN user_account u ON f.uid = u.uid
                ORDER BY f.created_at DESC
                    LIMIT $1
                OFFSET $2
            `, [limit, offset]);

        if (feedbackR.isErr()) {
            this.logger.error(`Failed to get feedback: ${feedbackR.error.message}`);
            return err(feedbackR.error);
        }

        const feedback: FeedbackWithUser[] = feedbackR.value.rows.map(row => ({
            id: row.id,
            uid: row.uid,
            username: row.username,
            nick_name: row.nick_name,
            message: row.message,
            created_at: row.created_at,
            reply: row.reply,
            reply_at: row.reply_at,
            read_at: row.read_at
        }));

        const response: FeedbackResponse = {
            feedback,
            pagination: {
                page,
                limit,
                total
            }
        };

        // Cache the result
        const cacheSetR = await this.redisDatabase.hashes.addWithTTL(
            RedisKeys.FEEDBACK.ADMIN_HASH,
            [cacheField, JSON.stringify(response)],
            this.CACHE_TTL.ADMIN_FEEDBACK
        );
        
        if (cacheSetR.isErr()) {
            this.logger.warn(`Failed to cache admin feedback for page ${page}: ${cacheSetR.error.message}`);
        }

        this.logger.info(`Retrieved ${feedback.length} feedback entries for admin (page ${page})`);
        return ok(response);
    }

    async getUserFeedbackWithReplies(uid: number): Promise<Result<UserFeedback[], ApiError>> {
        const cacheField = this.getUserFeedbackHashField(uid);
        
        // Try to get from cache first
        const cachedR = await this.redisDatabase.hashes.readField(RedisKeys.FEEDBACK.USERS_HASH, cacheField);
        if (cachedR.isOk() && cachedR.value) {
            try {
                const cached: UserFeedback[] = JSON.parse(cachedR.value);
                this.logger.debug(`Retrieved ${cached.length} feedback entries from cache for user ${uid}`);
                return ok(cached);
            } catch (error) {
                this.logger.warn(`Failed to parse cached feedback for user ${uid}: ${error}`);
            }
        }

        // Cache miss or parse error, query database
        const feedbackR = await this.databaseManager.query(`
            SELECT id, message, created_at, reply, reply_at, read_at
            FROM user_feedback
            WHERE uid = $1
            ORDER BY created_at DESC
        `, [uid]);

        if (feedbackR.isErr()) {
            this.logger.error(`Failed to get user feedback: ${feedbackR.error.message}`);
            return err(feedbackR.error);
        }

        const feedback: UserFeedback[] = feedbackR.value.rows.map(row => ({
            id: row.id,
            message: row.message,
            created_at: row.created_at,
            reply: row.reply,
            reply_at: row.reply_at,
            read_at: row.read_at
        }));

        // Cache the result
        const cacheSetR = await this.redisDatabase.hashes.addWithTTL(
            RedisKeys.FEEDBACK.USERS_HASH,
            [cacheField, JSON.stringify(feedback)],
            this.CACHE_TTL.USER_FEEDBACK
        );
        
        if (cacheSetR.isErr()) {
            this.logger.warn(`Failed to cache user feedback for uid ${uid}: ${cacheSetR.error.message}`);
        }

        this.logger.info(`Retrieved ${feedback.length} feedback entries for user ${uid}`);
        return ok(feedback);
    }

    async markFeedbackAsRead(uid: number, feedbackId: number): Promise<Result<void, ApiError>> {
        const updateR = await this.databaseManager.query(
            'UPDATE user_feedback SET read_at = CURRENT_TIMESTAMP WHERE id = $1 AND uid = $2',
            [feedbackId, uid]
        );

        if (updateR.isErr()) {
            this.logger.error(`Failed to mark feedback as read: ${updateR.error.message}`);
            return err(updateR.error);
        }

        if (updateR.value.rowCount === 0) {
            this.logger.warn(`No feedback found with id ${feedbackId} for user ${uid}`);
            return err(new DatabaseError('Feedback not found'));
        }

        // Invalidate user cache after marking as read (affects unread replies count)
        await this.invalidateUserCache(uid);

        this.logger.info(`Feedback ${feedbackId} marked as read by user ${uid}`);
        return ok(undefined);
    }

    async getFeedbackWithUnreadReplies(uid: number): Promise<Result<UserFeedback[], ApiError>> {
        // Reuse the cached getUserFeedbackWithReplies method and filter in memory
        const allFeedbackR = await this.getUserFeedbackWithReplies(uid);
        
        if (allFeedbackR.isErr()) {
            return err(allFeedbackR.error);
        }

        // Filter for unread replies in memory
        const unreadReplies = allFeedbackR.value
            .filter(feedback => feedback.reply !== null && feedback.read_at === null)
            .sort((a, b) => {
                // Sort by reply_at DESC
                if (!a.reply_at || !b.reply_at) return 0;
                return new Date(b.reply_at).getTime() - new Date(a.reply_at).getTime();
            });

        this.logger.info(`Found ${unreadReplies.length} unread feedback replies for user ${uid}`);
        return ok(unreadReplies);
    }

    async replyToFeedback(feedbackId: number, reply: string): Promise<Result<UserFeedbackReplyResponse, ApiError>> {
        // First get the feedback to identify the user
        const feedbackR = await this.databaseManager.query(`
                    SELECT f.uid, a.username
                    FROM user_feedback f
                             LEFT JOIN user_account a ON f.uid = a.uid
                    WHERE id = $1;
            `,
            [feedbackId]
        );

        if (feedbackR.isErr()) {
            this.logger.error(`Failed to get feedback for reply: ${feedbackR.error.message}`);
            return err(feedbackR.error);
        }

        if (feedbackR.value.rows.length === 0) {
            this.logger.warn(`No feedback found with id ${feedbackId}`);
            return err(new DatabaseError('Feedback not found'));
        }

        const row = feedbackR.value.rows[0];
        const uid = row.uid;
        const username = row.username;

        // Update the feedback with reply
        const updateR = await this.databaseManager.query(
            'UPDATE user_feedback SET reply = $1, reply_at = CURRENT_TIMESTAMP, read_at = NULL WHERE id = $2',
            [reply, feedbackId]
        );

        if (updateR.isErr()) {
            this.logger.error(`Failed to reply to feedback: ${updateR.error.message}`);
            return err(updateR.error);
        }

        // Invalidate caches after successful reply
        await Promise.all([
            this.invalidateUserCache(uid),
            this.invalidateAdminCache()
        ]);

        this.logger.info(`Admin replied to feedback ${feedbackId}`);
        return ok({
            uid: uid,
            username: username
        } satisfies UserFeedbackReplyResponse);
    }
}