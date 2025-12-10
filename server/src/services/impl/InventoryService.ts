import { err, ok, Result } from 'neverthrow';
import IInventoryService from '../IInventoryService';
import IDatabaseManager from '../IDatabaseManager';
import IRedisDatabase from '../IRedisDatabase';
import ILogger from '../ILogger';
import { UserInventory, ItemType } from '../../models/Inventory';
import { ApiError, DataNotFoundError, DatabaseError } from '../../types/Errors';
import RedisKeys from '../../data/RedisKeys';

export default class InventoryService implements IInventoryService {
    private readonly logger: ILogger;
    private readonly CACHE_TTL = 300; // 5 minutes

    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly redisDatabase: IRedisDatabase,
        logger: ILogger
    ) {
        this.logger = logger.clone('[INVENTORY]');
    }

    async getUserInventory(uid: number): Promise<Result<UserInventory, ApiError>> {
        // Try cache first
        const cacheKey = RedisKeys.INVENTORY;
        const cachedInventoryR = await this.redisDatabase.hashes.readField(cacheKey, uid.toString());
        
        if (cachedInventoryR.isOk() && cachedInventoryR.value) {
            try {
                const cachedInventory = JSON.parse(cachedInventoryR.value) as UserInventory;
                this.logger.info(`Cache hit for user inventory: uid=${uid}`);
                return ok(cachedInventory);
            } catch (parseError) {
                this.logger.warn(`Failed to parse cached inventory for uid=${uid}, fetching from DB`);
            }
        }

        // Fetch from database
        const queryR = await this.databaseManager.query(
            `SELECT item_type, quantity 
             FROM user_inventory 
             WHERE uid = $1`,
            [uid]
        );

        if (queryR.isErr()) {
            this.logger.error(`Failed to fetch inventory for uid=${uid}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        const items: Record<string, number> = {};
        for (const row of queryR.value.rows) {
            items[row.item_type] = row.quantity;
        }

        const inventory: UserInventory = { uid, items };

        // Cache the result using hash with TTL
        const cacheData = JSON.stringify(inventory);
        await this.redisDatabase.hashes.addWithTTL(cacheKey, ['data', cacheData], this.CACHE_TTL);
        
        this.logger.info(`Fetched and cached inventory for uid=${uid}`);
        return ok(inventory);
    }

    async addItem(uid: number, itemType: ItemType, quantity: number): Promise<Result<void, ApiError>> {
        if (quantity <= 0) {
            return err(new DataNotFoundError('Quantity must be positive'));
        }

        const queryR = await this.databaseManager.query(
            `INSERT INTO user_inventory (uid, item_type, quantity, updated_at) 
             VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
             ON CONFLICT (uid, item_type) 
             DO UPDATE SET 
                quantity = user_inventory.quantity + $3,
                updated_at = CURRENT_TIMESTAMP`,
            [uid, itemType, quantity]
        );

        if (queryR.isErr()) {
            this.logger.error(`Failed to add item for uid=${uid}, item=${itemType}, qty=${quantity}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        // Invalidate cache
        await this.invalidateUserCache(uid);
        
        this.logger.info(`Added ${quantity} ${itemType}(s) to user inventory: uid=${uid}`);
        return ok(undefined);
    }

    async removeItem(uid: number, itemType: ItemType, quantity: number): Promise<Result<void, ApiError>> {
        if (quantity <= 0) {
            return err(new DataNotFoundError('Quantity must be positive'));
        }

        // Check current quantity first
        const currentQuantityR = await this.getItemQuantity(uid, itemType);
        if (currentQuantityR.isErr()) {
            return err(currentQuantityR.error);
        }

        if (currentQuantityR.value < quantity) {
            return err(new DataNotFoundError(`Insufficient ${itemType}: have ${currentQuantityR.value}, need ${quantity}`));
        }

        const queryR = await this.databaseManager.query(
            `UPDATE user_inventory 
             SET quantity = quantity - $3, updated_at = CURRENT_TIMESTAMP
             WHERE uid = $1 AND item_type = $2 AND quantity >= $3`,
            [uid, itemType, quantity]
        );

        if (queryR.isErr()) {
            this.logger.error(`Failed to remove item for uid=${uid}, item=${itemType}, qty=${quantity}: ${queryR.error.message}`);
            return err(queryR.error);
        }

        if (queryR.value.rowCount === 0) {
            return err(new DataNotFoundError(`Failed to remove ${itemType}: insufficient quantity`));
        }

        // Invalidate cache
        await this.invalidateUserCache(uid);
        
        this.logger.info(`Removed ${quantity} ${itemType}(s) from user inventory: uid=${uid}`);
        return ok(undefined);
    }

    async getItemQuantity(uid: number, itemType: ItemType): Promise<Result<number, ApiError>> {
        const inventoryR = await this.getUserInventory(uid);
        if (inventoryR.isErr()) {
            return err(inventoryR.error);
        }

        const quantity = inventoryR.value.items[itemType] || 0;
        return ok(quantity);
    }

    private async invalidateUserCache(uid: number): Promise<void> {
        await this.redisDatabase.hashes.remove(RedisKeys.INVENTORY, [uid.toString()]);
        this.logger.debug(`Invalidated cache for uid=${uid}`);
    }

    destroy(): void {
        this.logger.info('Destroying InventoryService');
        // No cleanup needed for this service
    }
}