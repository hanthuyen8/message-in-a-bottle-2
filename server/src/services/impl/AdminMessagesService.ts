import {IDatabaseManager, ILogger} from "../index";
import {err, ok, Result} from "neverthrow";
import {ApiError, DatabaseError} from "../../types/Errors";
import IAdminMessagesService, {AdminMessagesResponse, AdminMessageWithUser, AdminStatistics, AdminReplyWithUser, AdminRepliesResponse} from "../IAdminMessagesService";
import {decryptContent, encryptContent} from "../../utils/Encryption";
import envConfig from "../EnvConfig";

export default class AdminMessagesService implements IAdminMessagesService {
    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger
    ) {
    }

    async getMessages(page: number, limit: number): Promise<Result<AdminMessagesResponse, ApiError>> {
        const offset = (page - 1) * limit;

        try {
            // Get total count
            const countR = await this.databaseManager.query(
                'SELECT COUNT(*) as total FROM user_message',
                []
            );

            if (countR.isErr()) {
                this.logger.error(`Failed to get messages count: ${countR.error.message}`);
                return err(countR.error);
            }

            const total = parseInt(countR.value.rows[0].total);

            // Get paginated messages with user info and reply counts
            const messagesR = await this.databaseManager.query(`
                SELECT m.id,
                       m.uid,
                       m.content,
                       m.created_at,
                       m.tags,
                       u.username,
                       u.nick_name,
                       COALESCE(r.reply_count, 0) as reply_count
                FROM user_message m
                         JOIN user_account u ON m.uid = u.uid
                         LEFT JOIN (
                             SELECT message_id, COUNT(*) as reply_count
                             FROM user_message_reply
                             GROUP BY message_id
                         ) r ON m.id = r.message_id
                ORDER BY m.created_at DESC
                    LIMIT $1
                OFFSET $2
            `, [limit, offset]);

            if (messagesR.isErr()) {
                this.logger.error(`Failed to get messages: ${messagesR.error.message}`);
                return err(messagesR.error);
            }

            const messages: AdminMessageWithUser[] = messagesR.value.rows.map(row => ({
                id: row.id,
                uid: row.uid,
                username: row.username,
                nick_name: row.nick_name,
                content: decryptContent(row.content, envConfig.xorKey),
                created_at: row.created_at,
                tags: row.tags,
                reply_count: parseInt(row.reply_count)
            }));

            const response: AdminMessagesResponse = {
                messages,
                pagination: {
                    page,
                    limit,
                    total
                }
            };

            this.logger.info(`Retrieved ${messages.length} messages for admin (page ${page})`);
            return ok(response);

        } catch (error) {
            this.logger.error(`Unexpected error in getMessages: ${error}`);
            return err(new DatabaseError('Failed to retrieve messages'));
        }
    }

    async getMessageById(id: number): Promise<Result<AdminMessageWithUser, ApiError>> {
        try {
            const messageR = await this.databaseManager.query(`
                SELECT m.id,
                       m.uid,
                       m.content,
                       m.created_at,
                       m.tags,
                       u.username,
                       u.nick_name,
                       COALESCE(r.reply_count, 0) as reply_count
                FROM user_message m
                         JOIN user_account u ON m.uid = u.uid
                         LEFT JOIN (
                             SELECT message_id, COUNT(*) as reply_count
                             FROM user_message_reply
                             WHERE message_id = $1
                             GROUP BY message_id
                         ) r ON m.id = r.message_id
                WHERE m.id = $1
            `, [id]);

            if (messageR.isErr()) {
                this.logger.error(`Failed to get message by id ${id}: ${messageR.error.message}`);
                return err(messageR.error);
            }

            if (messageR.value.rows.length === 0) {
                this.logger.warn(`Message with id ${id} not found`);
                return err(new DatabaseError('Message not found'));
            }

            const row = messageR.value.rows[0];
            const message: AdminMessageWithUser = {
                id: row.id,
                uid: row.uid,
                username: row.username,
                nick_name: row.nick_name,
                content: decryptContent(row.content, envConfig.xorKey),
                created_at: row.created_at,
                tags: row.tags,
                reply_count: row.reply_count
            };

            this.logger.info(`Retrieved message ${id} for admin`);
            return ok(message);

        } catch (error) {
            this.logger.error(`Unexpected error in getMessageById: ${error}`);
            return err(new DatabaseError('Failed to retrieve message'));
        }
    }

    async getAllReplies(page: number, limit: number): Promise<Result<AdminRepliesResponse, ApiError>> {
        const offset = (page - 1) * limit;

        try {
            // Get total count
            const countR = await this.databaseManager.query(
                'SELECT COUNT(*) as total FROM user_message_reply',
                []
            );

            if (countR.isErr()) {
                this.logger.error(`Failed to get replies count: ${countR.error.message}`);
                return err(countR.error);
            }

            const total = parseInt(countR.value.rows[0].total);

            // Get paginated replies with user info
            const repliesR = await this.databaseManager.query(`
                SELECT r.id,
                       r.uid,
                       r.message_id,
                       r.content,
                       r.created_at,
                       r.score,
                       u.username,
                       u.nick_name
                FROM user_message_reply r
                         JOIN user_account u ON r.uid = u.uid
                ORDER BY r.created_at DESC
                    LIMIT $1
                OFFSET $2
            `, [limit, offset]);

            if (repliesR.isErr()) {
                this.logger.error(`Failed to get replies: ${repliesR.error.message}`);
                return err(repliesR.error);
            }

            const replies: AdminReplyWithUser[] = repliesR.value.rows.map(row => ({
                id: row.id,
                uid: row.uid,
                username: row.username,
                nick_name: row.nick_name,
                message_id: row.message_id,
                content: decryptContent(row.content, envConfig.xorKey),
                created_at: row.created_at,
                score: row.score
            }));

            const response: AdminRepliesResponse = {
                replies,
                pagination: {
                    page,
                    limit,
                    total
                }
            };

            this.logger.info(`Retrieved ${replies.length} replies for admin (page ${page})`);
            return ok(response);

        } catch (error) {
            this.logger.error(`Unexpected error in getAllReplies: ${error}`);
            return err(new DatabaseError('Failed to retrieve replies'));
        }
    }

    async classifyMessage(id: number, tag: string): Promise<Result<void, ApiError>> {
        if (!['gentle', 'strong'].includes(tag)) {
            return err(new DatabaseError('Invalid tag. Must be "gentle" or "strong"'));
        }

        try {
            const result = await this.databaseManager.query(`
                UPDATE user_message 
                SET tags = CASE 
                    WHEN tags IS NULL THEN ARRAY[$2] 
                    WHEN NOT ($2 = ANY(tags)) THEN array_append(tags, $2)
                    ELSE tags
                END
                WHERE id = $1
                RETURNING id
            `, [id, tag]);

            if (result.isErr()) {
                this.logger.error(`Failed to classify message ${id}: ${result.error.message}`);
                return err(result.error);
            }

            if (result.value.rowCount === 0) {
                return err(new DatabaseError('Message not found'));
            }

            this.logger.info(`Classified message ${id} as ${tag}`);
            return ok(undefined);

        } catch (error) {
            this.logger.error(`Unexpected error in classifyMessage: ${error}`);
            return err(new DatabaseError('Failed to classify message'));
        }
    }

    async deleteMessage(id: number): Promise<Result<void, ApiError>> {
        try {
            const result = await this.databaseManager.query(
                'DELETE FROM user_message WHERE id = $1 RETURNING id',
                [id]
            );

            if (result.isErr()) {
                this.logger.error(`Failed to delete message ${id}: ${result.error.message}`);
                return err(result.error);
            }

            if (result.value.rowCount === 0) {
                return err(new DatabaseError('Message not found'));
            }

            this.logger.info(`Deleted message ${id}`);
            return ok(undefined);

        } catch (error) {
            this.logger.error(`Unexpected error in deleteMessage: ${error}`);
            return err(new DatabaseError('Failed to delete message'));
        }
    }

    async updateMessageContent(id: number, content: string): Promise<Result<void, ApiError>> {
        if (!content || content.trim().length === 0) {
            return err(new DatabaseError('Content cannot be empty'));
        }

        try {
            const encryptedContent = encryptContent(content, envConfig.xorKey);
            
            const result = await this.databaseManager.query(
                'UPDATE user_message SET content = $2 WHERE id = $1 RETURNING id',
                [id, encryptedContent]
            );

            if (result.isErr()) {
                this.logger.error(`Failed to update message ${id}: ${result.error.message}`);
                return err(result.error);
            }

            if (result.value.rowCount === 0) {
                return err(new DatabaseError('Message not found'));
            }

            this.logger.info(`Updated content for message ${id}`);
            return ok(undefined);

        } catch (error) {
            this.logger.error(`Unexpected error in updateMessageContent: ${error}`);
            return err(new DatabaseError('Failed to update message content'));
        }
    }

    async getStatistics(): Promise<Result<AdminStatistics, ApiError>> {
        try {
            const userCountR = await this.databaseManager.query(
                'SELECT COUNT(*) as total FROM user_account',
                []
            );

            if (userCountR.isErr()) {
                this.logger.error(`Failed to get user count: ${userCountR.error.message}`);
                return err(userCountR.error);
            }

            const messageCountR = await this.databaseManager.query(
                'SELECT COUNT(*) as total FROM user_message',
                []
            );

            if (messageCountR.isErr()) {
                this.logger.error(`Failed to get message count: ${messageCountR.error.message}`);
                return err(messageCountR.error);
            }

            const replyCountR = await this.databaseManager.query(
                'SELECT COUNT(*) as total FROM user_message_reply',
                []
            );

            if (replyCountR.isErr()) {
                this.logger.error(`Failed to get reply count: ${replyCountR.error.message}`);
                return err(replyCountR.error);
            }

            const readMessagesCountR = await this.databaseManager.query(
                'SELECT COALESCE(SUM(message_count), 0) as total FROM user_bloom_filters',
                []
            );

            if (readMessagesCountR.isErr()) {
                this.logger.error(`Failed to get read messages count: ${readMessagesCountR.error.message}`);
                return err(readMessagesCountR.error);
            }

            const statistics: AdminStatistics = {
                totalUsers: parseInt(userCountR.value.rows[0].total),
                totalMessages: parseInt(messageCountR.value.rows[0].total),
                totalReplies: parseInt(replyCountR.value.rows[0].total),
                totalReadMessages: parseInt(readMessagesCountR.value.rows[0].total)
            };

            this.logger.info(`Retrieved statistics: ${statistics.totalUsers} users, ${statistics.totalMessages} messages`);
            return ok(statistics);

        } catch (error) {
            this.logger.error(`Unexpected error in getStatistics: ${error}`);
            return err(new DatabaseError('Failed to retrieve statistics'));
        }
    }

    async getRepliesForMessage(messageId: number): Promise<Result<AdminReplyWithUser[], ApiError>> {
        try {
            const repliesR = await this.databaseManager.query(`
                SELECT r.id,
                       r.uid,
                       r.message_id,
                       r.content,
                       r.created_at,
                       r.score,
                       u.username,
                       u.nick_name
                FROM user_message_reply r
                         JOIN user_account u ON r.uid = u.uid
                WHERE r.message_id = $1
                ORDER BY r.created_at
            `, [messageId]);

            if (repliesR.isErr()) {
                this.logger.error(`Failed to get replies for message ${messageId}: ${repliesR.error.message}`);
                return err(repliesR.error);
            }

            const replies: AdminReplyWithUser[] = repliesR.value.rows.map(row => ({
                id: row.id,
                uid: row.uid,
                username: row.username,
                nick_name: row.nick_name,
                message_id: row.message_id,
                content: decryptContent(row.content, envConfig.xorKey),
                created_at: row.created_at,
                score: row.score
            }));

            this.logger.info(`Retrieved ${replies.length} replies for message ${messageId}`);
            return ok(replies);

        } catch (error) {
            this.logger.error(`Unexpected error in getRepliesForMessage: ${error}`);
            return err(new DatabaseError('Failed to retrieve replies'));
        }
    }

    async updateReplyContent(replyId: number, content: string): Promise<Result<void, ApiError>> {
        if (!content || content.trim().length === 0) {
            return err(new DatabaseError('Content cannot be empty'));
        }

        try {
            const encryptedContent = encryptContent(content, envConfig.xorKey);
            
            const result = await this.databaseManager.query(
                'UPDATE user_message_reply SET content = $2 WHERE id = $1 RETURNING id',
                [replyId, encryptedContent]
            );

            if (result.isErr()) {
                this.logger.error(`Failed to update reply ${replyId}: ${result.error.message}`);
                return err(result.error);
            }

            if (result.value.rowCount === 0) {
                return err(new DatabaseError('Reply not found'));
            }

            this.logger.info(`Updated content for reply ${replyId}`);
            return ok(undefined);

        } catch (error) {
            this.logger.error(`Unexpected error in updateReplyContent: ${error}`);
            return err(new DatabaseError('Failed to update reply content'));
        }
    }

    async deleteReply(replyId: number): Promise<Result<void, ApiError>> {
        try {
            const result = await this.databaseManager.query(
                'DELETE FROM user_message_reply WHERE id = $1 RETURNING id',
                [replyId]
            );

            if (result.isErr()) {
                this.logger.error(`Failed to delete reply ${replyId}: ${result.error.message}`);
                return err(result.error);
            }

            if (result.value.rowCount === 0) {
                return err(new DatabaseError('Reply not found'));
            }

            this.logger.info(`Deleted reply ${replyId}`);
            return ok(undefined);

        } catch (error) {
            this.logger.error(`Unexpected error in deleteReply: ${error}`);
            return err(new DatabaseError('Failed to delete reply'));
        }
    }
}