import {IDatabaseManager, ILogger} from "../index";
import {err, ok, Result} from "neverthrow";
import {ApiError, InputValidationError, DatabaseError} from "../../types/Errors";
import IReplyService, {Reply, ReplyResult} from "../IReplyService";
import {encryptContent, decryptContent} from "../../utils/Encryption";
import {REPLY_SOFT_LIMIT} from "../../utils/Constants";
import * as crypto from 'crypto';

const ADMIN_UID = 1; // Admin always has uid = 1

export default class ReplyService implements IReplyService {
    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger,
        private readonly xorKey: number,
        private readonly secret: string
    ) {
    }

    async sendReply(
        uid: number, 
        messageId: number, 
        content: string,
        replyCount: number,
        proofKey: string
    ): Promise<Result<ReplyResult, ApiError>> {
        // Verify the proof key first
        if (!this.verifyReplyProof(messageId, replyCount, proofKey)) {
            this.logger.warn(`Invalid reply proof for uid ${uid}, messageId ${messageId}`);
            return err(new InputValidationError('Invalid reply proof'));
        }

        // Check soft limit - user must have received message when it had < REPLY_SOFT_LIMIT replies
        if (replyCount >= REPLY_SOFT_LIMIT) {
            this.logger.warn(`Reply limit exceeded for uid ${uid}, messageId ${messageId}`);
            return err(new InputValidationError('Reply limit reached'));
        }

        // Encrypt the reply content
        const encryptedContent = encryptContent(content, this.xorKey);

        // Insert the reply
        const insertR = await this.databaseManager.query(`
            INSERT INTO user_message_reply (uid, message_id, content)
            VALUES ($1, $2, $3)
            RETURNING id, created_at
        `, [uid, messageId, encryptedContent]);

        if (insertR.isErr()) {
            this.logger.error(`Failed to insert reply for uid ${uid}, messageId ${messageId}: ${insertR.error.message}`);
            return err(insertR.error);
        }

        if (insertR.value.rows.length === 0) {
            return err(new DatabaseError('Failed to create reply'));
        }

        const row = insertR.value.rows[0];
        const shortContent = content.length > 100 ? content.slice(0, 100) + '...' : content;
        this.logger.info(`Reply created successfully for uid ${uid}, messageId ${messageId}: ${shortContent}`);

        return ok({
            id: row.id,
            messageId: messageId,
            content: content, // Return original unencrypted content
            createdAt: new Date(row.created_at)
        });
    }

    async sendAdminReply(
        messageId: number, 
        content: string
    ): Promise<Result<ReplyResult, ApiError>> {
        // Encrypt the reply content
        const encryptedContent = encryptContent(content, this.xorKey);

        // Insert the reply (no proof checking, no limits for admin)
        const insertR = await this.databaseManager.query(`
            INSERT INTO user_message_reply (uid, message_id, content)
            VALUES ($1, $2, $3)
            RETURNING id, created_at
        `, [ADMIN_UID, messageId, encryptedContent]);

        if (insertR.isErr()) {
            this.logger.error(`Failed to insert admin reply for messageId ${messageId}: ${insertR.error.message}`);
            return err(insertR.error);
        }

        if (insertR.value.rows.length === 0) {
            return err(new DatabaseError('Failed to create admin reply'));
        }

        const row = insertR.value.rows[0];
        const shortContent = content.length > 100 ? content.slice(0, 100) + '...' : content;
        this.logger.info(`Admin reply created successfully for messageId ${messageId}: ${shortContent}`);

        return ok({
            id: row.id,
            messageId: messageId,
            content: content, // Return original unencrypted content
            createdAt: new Date(row.created_at)
        });
    }

    async getRepliesForMessage(messageId: number): Promise<Result<Reply[], ApiError>> {
        const queryR = await this.databaseManager.query(`
            SELECT id, uid, message_id, content, created_at, score, likes
            FROM user_message_reply
            WHERE message_id = $1
            ORDER BY created_at
        `, [messageId]);

        if (queryR.isErr()) {
            this.logger.error(`Failed to get replies for messageId ${messageId}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        const replies: Reply[] = queryR.value.rows.map(row => ({
            id: row.id,
            uid: row.uid,
            messageId: row.message_id,
            content: decryptContent(row.content, this.xorKey),
            createdAt: new Date(row.created_at),
            score: row.score,
            likes: row.likes
        }));

        return ok(replies);
    }

    async getReplyCount(messageId: number): Promise<Result<number, ApiError>> {
        const queryR = await this.databaseManager.query(`
            SELECT COUNT(*) as count
            FROM user_message_reply
            WHERE message_id = $1
        `, [messageId]);

        if (queryR.isErr()) {
            this.logger.error(`Failed to get reply count for messageId ${messageId}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        const count = parseInt(queryR.value.rows[0].count);
        return ok(count);
    }

    generateReplyProofKey(messageId: number, replyCount: number): string {
        // Use HMAC-SHA256 with server secret for security
        const hmac = crypto.createHmac('sha256', this.secret);
        hmac.update(`${messageId}:${replyCount}`);
        return hmac.digest('hex').substring(0, 16); // Use first 16 chars for shorter keys
    }

    verifyReplyProof(messageId: number, replyCount: number, proofKey: string): boolean {
        const expectedKey = this.generateReplyProofKey(messageId, replyCount);
        try {
            // Use timing-safe comparison
            return crypto.timingSafeEqual(
                Buffer.from(expectedKey),
                Buffer.from(proofKey)
            );
        } catch (error) {
            this.logger.warn(`Error verifying reply proof: ${error}`);
            return false;
        }
    }
}