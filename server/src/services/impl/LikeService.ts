import { err, ok, Result } from 'neverthrow';
import ILikeService, { LikeTarget, LikeResult } from '../ILikeService';
import IDatabaseManager from '../IDatabaseManager';
import IInventoryService from '../IInventoryService';
import ILogger from '../ILogger';
import { ApiError, DataNotFoundError, DatabaseError } from '../../types/Errors';
import { ItemType } from '../../models/Inventory';

export default class LikeService implements ILikeService {
    private readonly logger: ILogger;

    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly inventoryService: IInventoryService,
        logger: ILogger
    ) {
        this.logger = logger.clone('[LIKE]');
    }

    async likeTargets(uid: number, targets: LikeTarget): Promise<Result<LikeResult, ApiError>> {
        // Calculate total shells needed
        const messageShells = targets.message?.shell || 0;
        const repliesShells = targets.replies?.reduce((sum, reply) => sum + reply.shell, 0) || 0;
        const totalShells = messageShells + repliesShells;
        
        if (totalShells === 0) {
            return err(new DataNotFoundError('No shells specified for any target'));
        }

        // Check if user has enough shells
        const shellQuantityR = await this.inventoryService.getItemQuantity(uid, 'shell' as ItemType);
        if (shellQuantityR.isErr()) {
            return err(shellQuantityR.error);
        }

        if (shellQuantityR.value < totalShells) {
            return err(new DataNotFoundError(`Insufficient shells: have ${shellQuantityR.value}, need ${totalShells}`));
        }

        // Execute transaction
        const transactionR = await this.databaseManager.executeInTransaction(async (client) => {
            const result: LikeResult = {
                totalShellsSpent: totalShells
            };

            // Handle message like
            if (targets.message) {
                const messageR = await this.likeMessage(client, uid, targets.message.messageId, targets.message.shell);
                if (messageR.isErr()) {
                    return err(messageR.error);
                }
                result.message = {
                    messageId: targets.message.messageId,
                    shellsSpent: targets.message.shell,
                    newLikeCount: messageR.value
                };
            }

            // Handle replies like
            if (targets.replies && targets.replies.length > 0) {
                result.replies = [];
                for (const reply of targets.replies) {
                    const replyR = await this.likeReply(client, uid, reply.replyId, reply.shell);
                    if (replyR.isErr()) {
                        return err(replyR.error);
                    }
                    result.replies.push({
                        replyId: reply.replyId,
                        shellsSpent: reply.shell,
                        newLikeCount: replyR.value
                    });
                }
            }

            return ok(result);
        });

        if (transactionR.isErr()) {
            this.logger.error(`Transaction failed for uid=${uid}: ${transactionR.error.message}`);
            return err(transactionR.error);
        }

        // Deduct shells from inventory (outside transaction to avoid deadlock)
        const removeShellsR = await this.inventoryService.removeItem(uid, 'shell' as ItemType, totalShells);
        if (removeShellsR.isErr()) {
            this.logger.error(`Failed to deduct shells after successful like transaction for uid=${uid}`);
            return err(removeShellsR.error);
        }

        this.logger.info(`Successfully processed likes for uid=${uid}, spent ${totalShells} shells`);
        return ok(transactionR.value);
    }

    private async likeMessage(client: any, uid: number, messageId: number, shells: number): Promise<Result<number, DatabaseError>> {
        // Check if message exists
        const checkR = await client.query('SELECT id FROM user_message WHERE id = $1', [messageId]);
        if (checkR.isErr()) {
            return err(checkR.error);
        }
        if (checkR.value.rows.length === 0) {
            return err(new DataNotFoundError(`Message ${messageId} not found`));
        }

        // Update likes count
        const updateR = await client.query(
            'UPDATE user_message SET likes = likes + $1 WHERE id = $2 RETURNING likes',
            [shells, messageId]
        );
        if (updateR.isErr()) {
            return err(updateR.error);
        }

        // Log the like
        const logR = await client.query(
            'INSERT INTO user_like_history (uid, target_type, target_id, shells_spent) VALUES ($1, $2, $3, $4)',
            [uid, 'message', messageId, shells]
        );
        if (logR.isErr()) {
            return err(logR.error);
        }

        return ok(updateR.value.rows[0].likes);
    }

    private async likeReply(client: any, uid: number, replyId: number, shells: number): Promise<Result<number, DatabaseError>> {
        // Check if reply exists
        const checkR = await client.query('SELECT id FROM user_message_reply WHERE id = $1', [replyId]);
        if (checkR.isErr()) {
            return err(checkR.error);
        }
        if (checkR.value.rows.length === 0) {
            return err(new DataNotFoundError(`Reply ${replyId} not found`));
        }

        // Update likes count
        const updateR = await client.query(
            'UPDATE user_message_reply SET likes = likes + $1 WHERE id = $2 RETURNING likes',
            [shells, replyId]
        );
        if (updateR.isErr()) {
            return err(updateR.error);
        }

        // Log the like
        const logR = await client.query(
            'INSERT INTO user_like_history (uid, target_type, target_id, shells_spent) VALUES ($1, $2, $3, $4)',
            [uid, 'reply', replyId, shells]
        );
        if (logR.isErr()) {
            return err(logR.error);
        }

        return ok(updateR.value.rows[0].likes);
    }

    destroy(): void {
        this.logger.info('Destroying LikeService');
    }
}