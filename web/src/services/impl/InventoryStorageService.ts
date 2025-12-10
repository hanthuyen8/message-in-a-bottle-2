import ILogger from "../ILogger.ts";
import IInventoryStorageService from "../IInventoryStorageService.ts";
import type { InventoryData } from '../IServerService.ts';

export default class InventoryStorageService implements IInventoryStorageService {
    private readonly STORAGE_KEY = 'inventory';
    
    constructor(private readonly logger: ILogger) {}

    async initialize(): Promise<void> {
        this.logger.log("InventoryStorageService initialized");
    }

    destroy(): void {
        this.logger.log("InventoryStorageService destroyed");
    }

    getInventory(): InventoryData {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY);
            if (!stored) {
                return this.getDefaultInventory();
            }

            const parsed = JSON.parse(stored) as InventoryData;
            
            // Ensure all expected properties exist with default values
            return {
                shell: parsed.shell ?? 0,
                // Future items can be added here with default values
            };
        } catch (error) {
            this.logger.error(`Failed to load inventory from localStorage: ${error}`);
            return this.getDefaultInventory();
        }
    }

    setInventory(inventory: InventoryData): void {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(inventory));
            this.logger.log(`Inventory saved to localStorage: ${JSON.stringify(inventory)}`);
        } catch (error) {
            this.logger.error(`Failed to save inventory to localStorage: ${error}`);
        }
    }

    addItems(itemType: keyof InventoryData, amount: number): InventoryData {
        const currentInventory = this.getInventory();
        const updatedInventory = {
            ...currentInventory,
            [itemType]: Math.max(0, (currentInventory[itemType] as number) + amount)
        };
        
        this.setInventory(updatedInventory);
        return updatedInventory;
    }

    clearInventory(): void {
        try {
            localStorage.removeItem(this.STORAGE_KEY);
            this.logger.log("Inventory cleared from localStorage");
        } catch (error) {
            this.logger.error(`Failed to clear inventory from localStorage: ${error}`);
        }
    }

    syncWithServer(serverInventory: InventoryData): InventoryData {
        const syncedInventory: InventoryData = {
            shell: serverInventory.shell,
            // Future: Add logic for other item types
        };
        
        this.setInventory(syncedInventory);
        this.logger.log(`Inventory synced with server: ${JSON.stringify(syncedInventory)}`);
        
        return syncedInventory;
    }

    private getDefaultInventory(): InventoryData {
        return {
            shell: 0
        };
    }
}