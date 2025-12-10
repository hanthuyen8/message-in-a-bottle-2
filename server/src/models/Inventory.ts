export type InventoryItem = {
    uid: number;
    itemType: string;
    quantity: number;
    createdAt: Date;
    updatedAt: Date;
};

export type UserInventory = {
    uid: number;
    items: Record<ItemTypes, number>;
};

export type ItemTypes = 'shell';

export type ItemType = ItemTypes;