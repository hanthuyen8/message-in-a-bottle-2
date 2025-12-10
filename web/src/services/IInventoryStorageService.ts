import type IService from "./IService.ts";
import type { InventoryData } from './IServerService.ts';

export default interface IInventoryStorageService extends IService {
    /**
     * Get inventory from localStorage
     */
    getInventory(): InventoryData;

    /**
     * Save inventory to localStorage
     */
    setInventory(inventory: InventoryData): void;

    /**
     * Add items to inventory and save to localStorage
     */
    addItems(itemType: keyof InventoryData, amount: number): InventoryData;

    /**
     * Clear all inventory data from localStorage
     */
    clearInventory(): void;

    /**
     * Sync inventory with server data
     */
    syncWithServer(serverInventory: InventoryData): InventoryData;
}