export type InventoryUnit = 'g' | 'ml' | 'servings';

export interface InventoryItem {
  itemId: string; // matches MenuItem.id
  currentStock: number; // e.g. 1500 (grams) or 30 (servings)
  minThreshold: number; // trigger low stock alert
  unit: InventoryUnit;
  lastUpdated: string;
}

export type InventoryLogType = 'sale' | 'opening_stock' | 'restock' | 'wastage' | 'adjustment' | 'undo_order';

export interface InventoryLog {
  id: string;
  timestamp: string;
  itemId: string;
  itemName: string;
  deltaQty: number; // e.g. -50 for sale, +1000 for restock
  unit: InventoryUnit;
  type: InventoryLogType;
  referenceId?: string; // orderId or preOrderId
  note?: string;
}
