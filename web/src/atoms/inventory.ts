import { atom } from 'jotai';
import { InventoryData } from '../services/IServerService';
import services from '../services';

// Initialize inventory from localStorage
const getInitialInventory = (): InventoryData => {
    try {
        return services.inventoryStorageService.getInventory();
    } catch {
        return { shell: 0 };
    }
};

export const inventoryAtom = atom<InventoryData>(getInitialInventory());

export const incrementShellCountAtom = atom(
    null,
    (_get, set, amount: number = 1) => {
        const updatedInventory = services.inventoryStorageService.addItems('shell', amount);
        set(inventoryAtom, updatedInventory);
    }
);

export const decrementShellCountAtom = atom(
    null,
    (_get, set, amount: number = 1) => {
        const updatedInventory = services.inventoryStorageService.addItems('shell', -amount);
        set(inventoryAtom, updatedInventory);
    }
);

export const syncInventoryWithServerAtom = atom(
    null,
    (_get, set, serverInventory: InventoryData) => {
        const syncedInventory = services.inventoryStorageService.syncWithServer(serverInventory);
        set(inventoryAtom, syncedInventory);
    }
);