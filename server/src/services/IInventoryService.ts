import { Result } from 'neverthrow';
import { UserInventory, ItemType } from '../models/Inventory';
import { ApiError } from '../types/Errors';

export default interface IInventoryService {
    /**
     * Get user's full inventory with all items
     */
    getUserInventory(uid: number): Promise<Result<UserInventory, ApiError>>;

    /**
     * Add items to user's inventory
     */
    addItem(uid: number, itemType: ItemType, quantity: number): Promise<Result<void, ApiError>>;

    /**
     * Remove items from user's inventory (if they have enough)
     */
    removeItem(uid: number, itemType: ItemType, quantity: number): Promise<Result<void, ApiError>>;

    /**
     * Get specific item quantity
     */
    getItemQuantity(uid: number, itemType: ItemType): Promise<Result<number, ApiError>>;

    /**
     * Clean up resources (cache, timers, etc.)
     */
    destroy(): void;
}