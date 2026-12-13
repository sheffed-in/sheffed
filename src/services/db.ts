import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { MenuItem, PresetBowl } from '../types/menu';
import { Order, PreOrder } from '../types/order';
import { InventoryItem, InventoryLog } from '../types/inventory';
import { StallSettings, DEFAULT_SETTINGS } from '../types/settings';
import { DEFAULT_MENU_ITEMS, DEFAULT_PRESET_BOWLS } from '../data/defaultMenu';

interface SaladDB extends DBSchema {
  menu_items: {
    key: string;
    value: MenuItem;
  };
  preset_bowls: {
    key: string;
    value: PresetBowl;
  };
  inventory: {
    key: string;
    value: InventoryItem;
  };
  inventory_logs: {
    key: string;
    value: InventoryLog;
    indexes: { 'by-timestamp': string };
  };
  orders: {
    key: string;
    value: Order;
    indexes: { 'by-timestamp': string };
  };
  pre_orders: {
    key: string;
    value: PreOrder;
    indexes: { 'by-created': string; 'by-status': string };
  };
  settings: {
    key: string;
    value: { key: string; value: any };
  };
}

const DB_NAME = 'KondapurSaladDB';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<SaladDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<SaladDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SaladDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('menu_items')) {
          db.createObjectStore('menu_items', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('preset_bowls')) {
          db.createObjectStore('preset_bowls', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('inventory')) {
          db.createObjectStore('inventory', { keyPath: 'itemId' });
        }
        if (!db.objectStoreNames.contains('inventory_logs')) {
          const logStore = db.createObjectStore('inventory_logs', { keyPath: 'id' });
          logStore.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('orders')) {
          const orderStore = db.createObjectStore('orders', { keyPath: 'id' });
          orderStore.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('pre_orders')) {
          const preOrderStore = db.createObjectStore('pre_orders', { keyPath: 'id' });
          preOrderStore.createIndex('by-created', 'createdAt');
          preOrderStore.createIndex('by-status', 'orderStatus');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

// Initialize database with default seed items if empty
export async function initDatabase(): Promise<void> {
  const db = await getDB();
  const menuCount = await db.count('menu_items');

  if (menuCount === 0) {
    // Seed default menu items
    const tx = db.transaction(['menu_items', 'preset_bowls', 'inventory'], 'readwrite');
    for (const item of DEFAULT_MENU_ITEMS) {
      await tx.objectStore('menu_items').put(item);
      // Seed default initial opening stock: 1500g or 30 servings per item
      const unit = item.unit === 'ml' ? 'ml' : 'g';
      const initialStock = item.category === 'protein' ? 2000 : 1500;
      await tx.objectStore('inventory').put({
        itemId: item.id,
        currentStock: initialStock,
        minThreshold: 300,
        unit: unit,
        lastUpdated: new Date().toISOString(),
      });
    }
    for (const preset of DEFAULT_PRESET_BOWLS) {
      await tx.objectStore('preset_bowls').put(preset);
    }
    await tx.done;
  }

  // Ensure default settings exist
  const existingSettings = await getStallSettings();
  if (!existingSettings) {
    await saveStallSettings(DEFAULT_SETTINGS);
  }
}

// --- Menu Items CRUD ---
export async function getAllMenuItems(): Promise<MenuItem[]> {
  const db = await getDB();
  return db.getAll('menu_items');
}

export async function saveMenuItem(item: MenuItem): Promise<void> {
  const db = await getDB();
  await db.put('menu_items', item);
}

export async function deleteMenuItem(itemId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['menu_items', 'inventory', 'preset_bowls'], 'readwrite');
  await tx.objectStore('menu_items').delete(itemId);
  await tx.objectStore('inventory').delete(itemId);

  // Cleanly remove any references in preset bowls so presets don't break
  const allPresets = await tx.objectStore('preset_bowls').getAll();
  for (const preset of allPresets) {
    if (preset.ingredients && preset.ingredients.some(ing => ing.itemId === itemId)) {
      const updatedIngredients = preset.ingredients.filter(ing => ing.itemId !== itemId);
      await tx.objectStore('preset_bowls').put({
        ...preset,
        ingredients: updatedIngredients,
      });
    }
  }
  await tx.done;
}

// --- Preset Bowls CRUD ---
export async function getAllPresetBowls(): Promise<PresetBowl[]> {
  const db = await getDB();
  return db.getAll('preset_bowls');
}

export async function savePresetBowl(preset: PresetBowl): Promise<void> {
  const db = await getDB();
  await db.put('preset_bowls', preset);
}

export async function deletePresetBowl(presetId: string): Promise<void> {
  const db = await getDB();
  await db.delete('preset_bowls', presetId);
}

// --- Inventory CRUD & Logs ---
export async function getAllInventory(): Promise<InventoryItem[]> {
  const db = await getDB();
  return db.getAll('inventory');
}

export async function getInventoryItem(itemId: string): Promise<InventoryItem | undefined> {
  const db = await getDB();
  return db.get('inventory', itemId);
}

export async function updateInventoryStock(
  itemId: string,
  newStock: number,
  logType: InventoryLog['type'],
  deltaQty: number,
  itemName: string,
  referenceId?: string,
  note?: string
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['inventory', 'inventory_logs'], 'readwrite');
  
  const existing = await tx.objectStore('inventory').get(itemId);
  const unit = existing ? existing.unit : 'g';
  const minThreshold = existing ? existing.minThreshold : 300;

  await tx.objectStore('inventory').put({
    itemId,
    currentStock: Math.max(0, newStock),
    minThreshold,
    unit,
    lastUpdated: new Date().toISOString(),
  });

  const log: InventoryLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toISOString(),
    itemId,
    itemName,
    deltaQty,
    unit,
    type: logType,
    referenceId,
    note,
  };
  await tx.objectStore('inventory_logs').put(log);
  await tx.done;
}

export async function getAllInventoryLogs(): Promise<InventoryLog[]> {
  const db = await getDB();
  const logs = await db.getAllFromIndex('inventory_logs', 'by-timestamp');
  return logs.reverse(); // latest first
}

// --- Orders CRUD ---
export async function saveOrder(order: Order): Promise<void> {
  const db = await getDB();
  await db.put('orders', order);
}

export async function getAllOrders(): Promise<Order[]> {
  const db = await getDB();
  const orders = await db.getAllFromIndex('orders', 'by-timestamp');
  return orders.reverse(); // latest first
}

export async function getLatestOrder(): Promise<Order | undefined> {
  const db = await getDB();
  const orders = await db.getAllFromIndex('orders', 'by-timestamp');
  const activeOrders = orders.filter(o => o.status === 'completed');
  return activeOrders[activeOrders.length - 1];
}

// --- Pre-Orders CRUD ---
export async function getAllPreOrders(): Promise<PreOrder[]> {
  const db = await getDB();
  const preOrders = await db.getAllFromIndex('pre_orders', 'by-created');
  return preOrders.reverse();
}

export async function savePreOrder(preOrder: PreOrder): Promise<void> {
  const db = await getDB();
  await db.put('pre_orders', preOrder);
}

export async function deletePreOrder(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('pre_orders', id);
}

// --- Settings CRUD ---
export async function getStallSettings(): Promise<StallSettings> {
  const db = await getDB();
  const entry = await db.get('settings', 'stall_config');
  if (entry && entry.value) {
    return { ...DEFAULT_SETTINGS, ...entry.value };
  }
  // Fallback to localStorage if any
  try {
    const raw = localStorage.getItem('kondapur_stall_settings');
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

export async function saveStallSettings(settings: StallSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { key: 'stall_config', value: settings });
  try {
    localStorage.setItem('kondapur_stall_settings', JSON.stringify(settings));
  } catch (e) {
    // ignore
  }
}
