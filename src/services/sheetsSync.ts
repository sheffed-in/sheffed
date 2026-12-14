import {
  DEFAULT_SETTINGS,
  DEFAULT_SHEETS_WEBAPP_URL,
  StallLocation,
  StallSettings,
} from '../types/settings';
import { IngredientCategory, MenuItem, PresetBowl, PresetIngredient } from '../types/menu';
import {
  Order,
  OrderBowlItem,
  PaymentMethod,
  PreOrder,
  PreOrderPaymentStatus,
  PreOrderStatus,
} from '../types/order';
import { InventoryItem, InventoryLog } from '../types/inventory';
import {
  getAllInventory,
  getAllInventoryLogs,
  getAllMenuItems,
  getAllOrders,
  getAllPreOrders,
  getAllPresetBowls,
  getStallSettings,
  saveMenuItem,
  saveOrder,
  savePreOrder,
  savePresetBowl,
  saveStallSettings,
  updateInventoryStock,
} from './db';

const SHEETS_URL_STORAGE_KEY = 'sheffed_sheets_url';
const LEGACY_LOCAL_PIN_KEY = 'sheffed_partner_pin';
const SESSION_PIN_STORAGE_KEY = 'sheffed_session_pin';

let inMemorySessionPin = '';
type AuthErrorListener = (errorMessage: string) => void;
const authErrorListeners = new Set<AuthErrorListener>();

export interface SheetsSyncConfig {
  url: string;
  pin: string;
}

export interface SheetStateResponse {
  ok: boolean;
  error?: string;
  settings?: Record<string, unknown>;
  ingredients?: Record<string, unknown>[];
  presetBowls?: Record<string, unknown>[];
  orders?: Record<string, unknown>[];
  inventoryLog?: Record<string, unknown>[];
}

export interface SheetPostResponse {
  ok: boolean;
  error?: string;
  orderId?: string;
  [key: string]: unknown;
}

export interface SheetWriteResult {
  ok: boolean;
  authFailed?: boolean;
  offlineFallback?: boolean;
  error?: string;
  data?: SheetPostResponse;
}

export function subscribeSheetsAuthError(listener: AuthErrorListener): () => void {
  authErrorListeners.add(listener);
  return () => {
    authErrorListeners.delete(listener);
  };
}

function notifySheetsAuthError(message: string): void {
  authErrorListeners.forEach((listener) => {
    try {
      listener(message);
    } catch {
      // Ignore listener errors
    }
  });
}

export function getSessionPin(): string {
  try {
    // Scrub any legacy persistent PIN from localStorage
    localStorage.removeItem(LEGACY_LOCAL_PIN_KEY);
  } catch {
    // Ignore storage errors
  }

  if (inMemorySessionPin) {
    return inMemorySessionPin;
  }

  try {
    const stored = sessionStorage.getItem(SESSION_PIN_STORAGE_KEY) || '';
    if (stored.trim()) {
      inMemorySessionPin = stored.trim();
      return inMemorySessionPin;
    }
  } catch {
    // Ignore sessionStorage errors
  }

  return '';
}

export function setSessionPin(pin: string): void {
  const cleaned = pin.trim();
  inMemorySessionPin = cleaned;
  try {
    localStorage.removeItem(LEGACY_LOCAL_PIN_KEY);
    if (cleaned) {
      sessionStorage.setItem(SESSION_PIN_STORAGE_KEY, cleaned);
    } else {
      sessionStorage.removeItem(SESSION_PIN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearSessionPin(): void {
  inMemorySessionPin = '';
  try {
    localStorage.removeItem(LEGACY_LOCAL_PIN_KEY);
    sessionStorage.removeItem(SESSION_PIN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredSheetsConfig(settings?: Partial<StallSettings>): SheetsSyncConfig {
  let storedUrl = '';
  try {
    storedUrl = localStorage.getItem(SHEETS_URL_STORAGE_KEY) || '';
  } catch {
    // Ignore storage errors
  }

  return {
    url: (settings?.sheetsWebAppUrl || storedUrl || DEFAULT_SHEETS_WEBAPP_URL).trim(),
    pin: getSessionPin(),
  };
}

export function saveStoredSheetsConfig(url: string): void {
  try {
    if (url.trim()) {
      localStorage.setItem(SHEETS_URL_STORAGE_KEY, url.trim());
    }
  } catch {
    // Ignore storage errors
  }
}

export async function fetchSheetState(url?: string): Promise<SheetStateResponse> {
  const targetUrl = (url || getStoredSheetsConfig().url).trim();
  if (!targetUrl) {
    throw new Error('Google Sheets Web App URL is not configured.');
  }

  const separator = targetUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${targetUrl}${separator}t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Sheets GET failed (${res.status})`);
  }

  const data = (await res.json()) as SheetStateResponse;
  if (!data.ok) {
    throw new Error(data.error || 'Sheets GET returned ok=false');
  }
  return data;
}

export async function postSheetAction(
  url: string | undefined,
  payload: Record<string, unknown>
): Promise<SheetPostResponse> {
  const config = getStoredSheetsConfig();
  const targetUrl = (url || config.url).trim();
  if (!targetUrl) {
    throw new Error('Google Sheets Web App URL is not configured.');
  }

  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Sheets POST failed (${res.status})`);
  }

  return (await res.json()) as SheetPostResponse;
}

export async function verifyPartnerPin(
  pin: string,
  customUrl?: string
): Promise<{ valid: boolean; error?: string }> {
  const cleanedPin = pin.trim();
  if (!cleanedPin) {
    return { valid: false, error: 'Please enter Partner PIN.' };
  }

  const targetUrl = (customUrl || getStoredSheetsConfig().url).trim();
  if (!targetUrl) {
    return { valid: false, error: 'Google Sheets Web App URL is not configured.' };
  }

  const data = await postSheetAction(targetUrl, {
    action: 'ping',
    pin: cleanedPin,
  });

  if (data.ok) {
    setSessionPin(cleanedPin);
    return { valid: true };
  }

  const errMsg = String(data.error || '').trim();
  if (/unauthori|invalid\s*pin|pin/i.test(errMsg)) {
    clearSessionPin();
    return { valid: false, error: errMsg || 'Unauthorized: Invalid PIN' };
  }

  // Apps Script validates `pin` before rejecting unknown action names like 'ping'
  setSessionPin(cleanedPin);
  return { valid: true };
}

async function postAuthenticatedAction(
  url: string | undefined,
  action: string,
  payloadBody: Record<string, unknown>
): Promise<SheetWriteResult> {
  const pin = getSessionPin().trim();
  if (!pin) {
    const errMsg = 'Partner PIN required. Please unlock the counter.';
    clearSessionPin();
    notifySheetsAuthError(errMsg);
    return { ok: false, authFailed: true, error: errMsg };
  }

  try {
    const data = await postSheetAction(url, {
      action,
      pin,
      ...payloadBody,
    });

    if (!data.ok) {
      const errMsg = data.error || `Sheets rejected ${action}.`;
      clearSessionPin();
      notifySheetsAuthError(errMsg);
      return { ok: false, authFailed: true, error: errMsg, data };
    }

    return { ok: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error syncing to Google Sheets';
    console.warn(`Sheets ${action} network/offline fallback:`, message);
    return { ok: false, offlineFallback: true, error: message };
  }
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}

function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function toBoolean(value: unknown, fallback = true): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1' || lower === 'yes') return true;
    if (lower === 'false' || lower === '0' || lower === 'no') return false;
  }
  if (typeof value === 'number') return value !== 0;
  return fallback;
}

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return value as T;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function normalizeCategory(value: unknown): IngredientCategory {
  const cat = String(value || 'veggie').trim().toLowerCase();
  if (
    cat === 'base' ||
    cat === 'protein' ||
    cat === 'veggie' ||
    cat === 'topping' ||
    cat === 'dressing'
  ) {
    return cat;
  }
  return 'veggie';
}

function normalizeUnit(value: unknown): MenuItem['unit'] {
  const unit = String(value || 'g').trim().toLowerCase();
  if (unit === 'ml' || unit === 'serving' || unit === 'scoop' || unit === 'g') {
    return unit;
  }
  return 'g';
}

export function mapSheetIngredientToMenuItem(
  row: Record<string, unknown>
): { menuItem: MenuItem; stockGrams: number; lowStockThresholdGrams: number } {
  const id = String(row.id || row.itemId || '').trim();
  const inStock =
    row.inStock !== undefined
      ? toBoolean(row.inStock, true)
      : !toBoolean(row.isSoldOut, false);
  const unit = normalizeUnit(row.unit ?? row.servingUnit);
  const servingSize = toNumber(row.servingSize, 50);
  const defaultDisplay =
    unit === 'serving' || unit === 'scoop'
      ? `${servingSize} ${unit}`
      : `${servingSize}${unit}`;

  const menuItem: MenuItem = {
    id,
    name: String(row.name || 'Unnamed Ingredient'),
    category: normalizeCategory(row.category),
    unit,
    servingSize,
    servingSizeDisplay: String(row.servingSizeDisplay || defaultDisplay),
    price: toNumber(row.price, 0),
    kcal: toNumber(row.kcal, 0),
    protein: toNumber(row.protein, 0),
    fiber: toNumber(row.fiber, 0),
    active: row.active !== undefined ? toBoolean(row.active, true) : true,
    isSoldOut: !inStock,
    highlight: row.highlight ? String(row.highlight) : undefined,
    imageUrl: row.imageUrl ? String(row.imageUrl) : undefined,
    servingMeasurement: toOptionalNumber(row.servingMeasurement),
    servingMeasurementUnit:
      row.servingMeasurementUnit === 'ml' || row.servingMeasurementUnit === 'g'
        ? row.servingMeasurementUnit
        : undefined,
    purchasePrice: toOptionalNumber(row.lastPurchasePrice ?? row.purchasePrice),
    purchaseQuantity: toOptionalNumber(row.lastPurchaseQtyGrams ?? row.purchaseQuantity),
  };

  const stockGrams = toNumber(row.stockGrams ?? row.currentStock, 1500);
  const lowStockThresholdGrams = toNumber(
    row.lowStockThresholdGrams ?? row.minThreshold,
    300
  );

  return { menuItem, stockGrams, lowStockThresholdGrams };
}

export function mapMenuItemToSheetPayload(
  item: MenuItem,
  inventoryItem?: InventoryItem
): Record<string, unknown> {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    unit: item.unit,
    servingSize: item.servingSize,
    servingSizeDisplay: item.servingSizeDisplay,
    servingMeasurement: item.servingMeasurement ?? '',
    servingMeasurementUnit: item.servingMeasurementUnit ?? '',
    price: item.price,
    lastPurchasePrice: item.purchasePrice ?? '',
    lastPurchaseQtyGrams: item.purchaseQuantity ?? '',
    kcal: item.kcal,
    protein: item.protein,
    fiber: item.fiber,
    active: item.active,
    inStock: !item.isSoldOut,
    isSoldOut: Boolean(item.isSoldOut),
    stockGrams: inventoryItem?.currentStock ?? 1500,
    lowStockThresholdGrams: inventoryItem?.minThreshold ?? 300,
    highlight: item.highlight ?? '',
    imageUrl: item.imageUrl ?? '',
  };
}

export function mapSheetPresetToPresetBowl(row: Record<string, unknown>): PresetBowl {
  const rawIngredients = parseJsonField<PresetIngredient[]>(
    row.ingredients ?? row.items ?? row.itemsJson,
    []
  );
  const normalizedIngredients: PresetIngredient[] = Array.isArray(rawIngredients)
    ? rawIngredients
        .map((entry: unknown): PresetIngredient | null => {
          const obj = entry as Record<string, unknown>;
          const itemId = String(obj.itemId || obj.menuItemId || '').trim();
          const qty = toNumber(obj.qty ?? obj.quantity, 1);
          const customGrams = toOptionalNumber(obj.customGrams);
          if (!itemId) return null;
          return customGrams !== undefined ? { itemId, qty, customGrams } : { itemId, qty };
        })
        .filter((x): x is PresetIngredient => x !== null)
    : [];

  return {
    id: String(row.id || ''),
    name: String(row.name || 'Preset Bowl'),
    tagline: String(row.tagline || ''),
    description: String(row.description || row.tagline || ''),
    basePrice: toNumber(row.basePrice ?? row.price, 0),
    ingredients: normalizedIngredients,
    totalKcal: toNumber(row.totalKcal, 0),
    totalProtein: toNumber(row.totalProtein, 0),
    totalFiber: toNumber(row.totalFiber, 0),
    active: row.active !== undefined ? toBoolean(row.active, true) : true,
    badge: row.badge ? String(row.badge) : undefined,
    whyGreat: row.whyGreat ? String(row.whyGreat) : undefined,
    imageUrl: row.imageUrl ? String(row.imageUrl) : undefined,
  };
}

export function mapPresetBowlToSheetPayload(preset: PresetBowl): Record<string, unknown> {
  return {
    id: preset.id,
    name: preset.name,
    tagline: preset.tagline || '',
    description: preset.description || '',
    basePrice: preset.basePrice,
    ingredients: preset.ingredients,
    totalKcal: preset.totalKcal,
    totalProtein: preset.totalProtein,
    totalFiber: preset.totalFiber,
    active: preset.active,
    badge: preset.badge || '',
    whyGreat: preset.whyGreat || '',
    imageUrl: preset.imageUrl || '',
  };
}

export function parseStallsField(
  rawStalls: unknown,
  fallback: StallLocation[] = DEFAULT_SETTINGS.stalls || []
): StallLocation[] {
  if (rawStalls === null || rawStalls === undefined || rawStalls === '') {
    return fallback;
  }
  try {
    const parsed =
      typeof rawStalls === 'string' ? JSON.parse(rawStalls) : rawStalls;
    if (Array.isArray(parsed) && parsed.length > 0) {
      const valid = parsed.filter(
        (entry): entry is StallLocation =>
          Boolean(entry) &&
          typeof entry === 'object' &&
          typeof (entry as StallLocation).id === 'string' &&
          typeof (entry as StallLocation).name === 'string'
      );
      return valid.length > 0 ? valid : fallback;
    }
  } catch {
    // Malformed JSON or legacy stringified map (e.g. "{id=..., ...}") -> use fallback
  }
  return fallback;
}

export function mapSheetSettingsToStallSettings(
  raw: Record<string, unknown>,
  base?: StallSettings
): StallSettings {
  const fallback = base || DEFAULT_SETTINGS;
  const fallbackStalls = fallback.stalls && fallback.stalls.length > 0
    ? fallback.stalls
    : DEFAULT_SETTINGS.stalls || [];
  const parsedStalls = parseStallsField(raw.stalls, fallbackStalls);

  return {
    ...fallback,
    stallName: raw.stallName !== undefined ? String(raw.stallName) : fallback.stallName,
    businessWhatsapp:
      raw.businessWhatsapp !== undefined && String(raw.businessWhatsapp).trim() !== ''
        ? String(raw.businessWhatsapp)
        : fallback.businessWhatsapp,
    upiVpa:
      raw.upiVpa !== undefined && String(raw.upiVpa).trim() !== ''
        ? String(raw.upiVpa)
        : fallback.upiVpa,
    scaleModeEnabled:
      raw.scaleModeEnabled !== undefined
        ? toBoolean(raw.scaleModeEnabled, fallback.scaleModeEnabled)
        : fallback.scaleModeEnabled,
    stalls: parsedStalls,
    sheetsWebAppUrl:
      raw.sheetsWebAppUrl !== undefined && String(raw.sheetsWebAppUrl).trim() !== ''
        ? String(raw.sheetsWebAppUrl)
        : fallback.sheetsWebAppUrl,
  };
}

function normalizePreOrderStatus(rawStatus: unknown): PreOrderStatus {
  const s = String(rawStatus || 'Pending').trim().toLowerCase();
  if (s === 'ready') return 'Ready';
  if (s === 'delivered' || s === 'served') return 'Delivered';
  if (s === 'cancelled' || s === 'cancelled_undo') return 'Cancelled';
  return 'Pending';
}

function normalizePaymentMethod(rawMethod: unknown): PaymentMethod {
  const m = String(rawMethod || 'UPI').trim();
  if (m === 'Cash' || m === 'Prepaid Pre-Order') return m;
  return 'UPI';
}

function normalizePaymentStatus(rawStatus: unknown): PreOrderPaymentStatus {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s.includes('paid') && !s.includes('pickup')) return 'Paid (UPI)';
  return 'Pay at Pickup';
}

export function mapSheetOrderRows(
  rows: Record<string, unknown>[]
): { preOrders: PreOrder[]; completedOrders: Order[] } {
  const preOrders: PreOrder[] = [];
  const completedOrders: Order[] = [];

  for (const row of rows) {
    const id = String(row.id || row.orderId || '').trim();
    if (!id) continue;

    const items = parseJsonField<OrderBowlItem[]>(row.items ?? row.itemsJson, []);
    const safeItems = Array.isArray(items) ? items : [];
    const source = String(row.source || '').trim().toUpperCase();
    const rawStatus = String(row.status || row.orderStatus || '').trim();
    const lowerStatus = rawStatus.toLowerCase();

    const totalPrice = toNumber(row.totalPrice, 0);
    const totalKcal = toNumber(row.totalKcal, 0);
    const totalProtein = toNumber(row.totalProtein, 0);
    const totalFiber = toNumber(row.totalFiber, 0);
    const timestamp = String(row.timestamp || row.createdAt || new Date().toISOString());
    const customerName = String(row.customerName || row.customerTag || 'Walk-In Customer');
    const phone = row.phone || row.customerPhone ? String(row.phone || row.customerPhone) : undefined;

    if (source === 'QR_MENU' || source === 'PRE_ORDER' || row.pickupTime) {
      const summary =
        row.bowlSummary
          ? String(row.bowlSummary)
          : safeItems.map((i) => `${i.name} (${i.qty}x)`).join(', ') || 'Custom Bowl';

      preOrders.push({
        id,
        customerName,
        phone,
        pickupDate: row.pickupDate ? String(row.pickupDate) : undefined,
        pickupTime: String(row.pickupTime || 'ASAP'),
        bowlSummary: summary,
        items: safeItems,
        totalPrice,
        totalKcal,
        totalProtein,
        totalFiber,
        paymentStatus: normalizePaymentStatus(row.paymentStatus),
        orderStatus: normalizePreOrderStatus(rawStatus),
        notes: row.notes ? String(row.notes) : undefined,
        createdAt: String(row.createdAt || timestamp),
        completedAt: row.completedAt ? String(row.completedAt) : undefined,
      });
    } else if (
      lowerStatus === 'completed' ||
      lowerStatus === 'served' ||
      lowerStatus === 'delivered' ||
      lowerStatus === 'cancelled_undo'
    ) {
      completedOrders.push({
        id,
        timestamp,
        customerTag: row.customerTag
          ? String(row.customerTag)
          : row.customerName
          ? String(row.customerName)
          : undefined,
        bowlType: row.bowlType === 'preset' ? 'preset' : 'custom',
        presetBowlId: row.presetBowlId ? String(row.presetBowlId) : undefined,
        presetBowlName: row.presetBowlName ? String(row.presetBowlName) : undefined,
        items: safeItems,
        totalPrice,
        totalKcal,
        totalProtein,
        totalFiber,
        paymentMethod: normalizePaymentMethod(row.paymentMethod),
        status: lowerStatus === 'cancelled_undo' ? 'cancelled_undo' : 'completed',
        notes: row.notes ? String(row.notes) : undefined,
      });
    }
  }

  return { preOrders, completedOrders };
}

export async function syncIngredientToSheets(
  item: MenuItem,
  inventoryItem?: InventoryItem,
  settings?: StallSettings
): Promise<SheetWriteResult> {
  const activeSettings = settings || (await getStallSettings());
  const { url } = getStoredSheetsConfig(activeSettings);

  let stock = inventoryItem;
  if (!stock) {
    const allInv = await getAllInventory();
    stock = allInv.find((inv) => inv.itemId === item.id);
  }

  return postAuthenticatedAction(url, 'upsertIngredient', {
    ingredient: mapMenuItemToSheetPayload(item, stock),
  });
}

export async function syncPresetBowlToSheets(
  preset: PresetBowl,
  settings?: StallSettings
): Promise<SheetWriteResult> {
  const activeSettings = settings || (await getStallSettings());
  const { url } = getStoredSheetsConfig(activeSettings);

  return postAuthenticatedAction(url, 'upsertPresetBowl', {
    presetBowl: mapPresetBowlToSheetPayload(preset),
  });
}

export async function syncSettingsToSheets(settings: StallSettings): Promise<SheetWriteResult> {
  const { url } = getStoredSheetsConfig(settings);
  saveStoredSheetsConfig(url);

  const stallsList = Array.isArray(settings.stalls) ? settings.stalls : [];

  return postAuthenticatedAction(url, 'saveSettings', {
    settings: {
      stallName: String(settings.stallName || ''),
      businessWhatsapp: String(settings.businessWhatsapp || ''),
      upiVpa: String(settings.upiVpa || ''),
      scaleModeEnabled: Boolean(settings.scaleModeEnabled),
      stalls: JSON.stringify(stallsList),
      sheetsWebAppUrl: String(url || ''),
    },
  });
}

export async function syncOrderStatusToSheets(
  orderId: string,
  status: string,
  extra?: Record<string, unknown>,
  settings?: StallSettings
): Promise<SheetWriteResult> {
  const activeSettings = settings || (await getStallSettings());
  const { url } = getStoredSheetsConfig(activeSettings);

  return postAuthenticatedAction(url, 'updateOrderStatus', {
    orderId,
    status,
    ...(extra || {}),
  });
}

export async function createCounterOrderInSheets(
  order: Order,
  settings?: StallSettings
): Promise<SheetWriteResult> {
  const activeSettings = settings || (await getStallSettings());
  const { url } = getStoredSheetsConfig(activeSettings);

  return postAuthenticatedAction(url, 'createOrder', {
    order: {
      id: order.id,
      source: 'COUNTER',
      status: order.status === 'cancelled_undo' ? 'cancelled_undo' : 'Served',
      paymentMethod: order.paymentMethod,
      customerName: order.customerTag || 'Walk-In Customer',
      customerTag: order.customerTag || '',
      bowlType: order.bowlType,
      presetBowlId: order.presetBowlId || '',
      presetBowlName: order.presetBowlName || '',
      stallName: activeSettings.stallName || '',
      items: order.items,
      totalPrice: order.totalPrice,
      totalKcal: order.totalKcal,
      totalProtein: order.totalProtein,
      totalFiber: order.totalFiber,
      notes: order.notes || '',
      timestamp: order.timestamp,
      createdAt: order.timestamp,
    },
  });
}

export async function createCounterPreOrderInSheets(
  preOrder: PreOrder,
  settings?: StallSettings
): Promise<SheetWriteResult> {
  const activeSettings = settings || (await getStallSettings());
  const { url } = getStoredSheetsConfig(activeSettings);

  return postAuthenticatedAction(url, 'createOrder', {
    order: {
      id: preOrder.id,
      source: 'PRE_ORDER',
      status: preOrder.orderStatus,
      otpVerified: false,
      customerName: preOrder.customerName,
      phone: preOrder.phone || '',
      pickupDate: preOrder.pickupDate || '',
      pickupTime: preOrder.pickupTime,
      bowlSummary: preOrder.bowlSummary,
      paymentStatus: preOrder.paymentStatus,
      notes: preOrder.notes || '',
      stallName: activeSettings.stallName || '',
      items: preOrder.items,
      totalPrice: preOrder.totalPrice,
      totalKcal: preOrder.totalKcal,
      totalProtein: preOrder.totalProtein,
      totalFiber: preOrder.totalFiber,
      createdAt: preOrder.createdAt,
      completedAt: preOrder.completedAt || '',
    },
  });
}

export async function createQrMenuOrderInSheets(
  url: string | undefined,
  preOrder: PreOrder,
  stall?: StallLocation | null
): Promise<SheetPostResponse> {
  const targetUrl = (url || getStoredSheetsConfig().url).trim();
  const data = await postSheetAction(targetUrl, {
    action: 'createOrder',
    source: 'QR_MENU',
    otpVerified: false,
    status: 'Pending',
    order: {
      id: preOrder.id,
      source: 'QR_MENU',
      status: 'Pending',
      otpVerified: false,
      customerName: preOrder.customerName,
      phone: preOrder.phone || '',
      pickupDate: preOrder.pickupDate || '',
      pickupTime: preOrder.pickupTime,
      bowlSummary: preOrder.bowlSummary,
      paymentStatus: preOrder.paymentStatus,
      notes: preOrder.notes || '',
      stallId: stall?.id || '',
      stallName: stall?.name || '',
      items: preOrder.items,
      totalPrice: preOrder.totalPrice,
      totalKcal: preOrder.totalKcal,
      totalProtein: preOrder.totalProtein,
      totalFiber: preOrder.totalFiber,
      createdAt: preOrder.createdAt,
    },
  });

  if (!data.ok) {
    throw new Error(data.error || 'Could not log order to Google Sheets.');
  }

  return data;
}

export async function logInventoryToSheets(
  log: InventoryLog,
  settings?: StallSettings
): Promise<SheetWriteResult> {
  const activeSettings = settings || (await getStallSettings());
  const { url } = getStoredSheetsConfig(activeSettings);

  return postAuthenticatedAction(url, 'logInventory', { log });
}

export async function syncInventoryLogsToSheets(
  logs: InventoryLog[],
  settings?: StallSettings
): Promise<SheetWriteResult> {
  if (logs.length === 0) return { ok: true };

  for (const log of logs) {
    const res = await logInventoryToSheets(log, settings);
    if (!res.ok) return res;
  }
  return { ok: true };
}

export async function pullSheetIntoIndexedDB(customUrl?: string): Promise<{
  synced: boolean;
  ingredientsCount: number;
  presetsCount: number;
  ordersCount: number;
}> {
  const currentSettings = await getStallSettings();
  const { url } = getStoredSheetsConfig(currentSettings);
  const targetUrl = (customUrl || url).trim();

  const sheetData = await fetchSheetState(targetUrl);

  let ingredientsCount = 0;
  let presetsCount = 0;
  let ordersCount = 0;

  if (sheetData.settings && Object.keys(sheetData.settings).length > 0) {
    const mergedSettings = mapSheetSettingsToStallSettings(sheetData.settings, currentSettings);
    await saveStallSettings(mergedSettings);
    saveStoredSheetsConfig(mergedSettings.sheetsWebAppUrl || targetUrl);
  }

  if (Array.isArray(sheetData.ingredients) && sheetData.ingredients.length > 0) {
    const existingInventory = await getAllInventory();
    const invMap = new Map(existingInventory.map((inv) => [inv.itemId, inv]));

    for (const row of sheetData.ingredients) {
      const { menuItem, stockGrams } = mapSheetIngredientToMenuItem(row);
      if (!menuItem.id) continue;
      await saveMenuItem(menuItem);
      const existingInv = invMap.get(menuItem.id);
      if (!existingInv || existingInv.currentStock !== stockGrams) {
        const delta = existingInv ? stockGrams - existingInv.currentStock : stockGrams;
        await updateInventoryStock(
          menuItem.id,
          stockGrams,
          existingInv ? 'adjustment' : 'opening_stock',
          delta,
          menuItem.name,
          undefined,
          'Synced from Google Sheets'
        );
      }
      ingredientsCount++;
    }
  }

  if (Array.isArray(sheetData.presetBowls) && sheetData.presetBowls.length > 0) {
    for (const row of sheetData.presetBowls) {
      const preset = mapSheetPresetToPresetBowl(row);
      if (!preset.id) continue;
      await savePresetBowl(preset);
      presetsCount++;
    }
  }

  if (Array.isArray(sheetData.orders) && sheetData.orders.length > 0) {
    const { preOrders, completedOrders } = mapSheetOrderRows(sheetData.orders);
    const localPreOrders = await getAllPreOrders();
    const localPreMap = new Map(localPreOrders.map((p) => [p.id, p]));
    const localOrders = await getAllOrders();
    const localOrdMap = new Map(localOrders.map((o) => [o.id, o]));

    for (const po of preOrders) {
      const existing = localPreMap.get(po.id);
      await savePreOrder({
        ...(existing || {}),
        ...po,
      });
      ordersCount++;
    }

    for (const ord of completedOrders) {
      const existing = localOrdMap.get(ord.id);
      if (!existing || existing.status !== ord.status) {
        await saveOrder({
          ...(existing || {}),
          ...ord,
        });
        ordersCount++;
      }
    }
  }

  return {
    synced: true,
    ingredientsCount,
    presetsCount,
    ordersCount,
  };
}

export async function pushAllLocalToSheets(settings?: StallSettings): Promise<{
  ingredientsPushed: number;
  presetsPushed: number;
  ordersPushed: number;
}> {
  const activeSettings = settings || (await getStallSettings());
  const { url, pin } = getStoredSheetsConfig(activeSettings);
  if (!url || !pin) {
    const msg = 'Missing Apps Script URL or active Partner PIN.';
    clearSessionPin();
    notifySheetsAuthError(msg);
    throw new Error(msg);
  }

  saveStoredSheetsConfig(url);
  const settingsRes = await syncSettingsToSheets(activeSettings);
  if (!settingsRes.ok) {
    throw new Error(settingsRes.error || 'Failed to push settings to Google Sheets.');
  }

  const [menuItems, inventory, presets, preOrders, orders, logs] = await Promise.all([
    getAllMenuItems(),
    getAllInventory(),
    getAllPresetBowls(),
    getAllPreOrders(),
    getAllOrders(),
    getAllInventoryLogs(),
  ]);

  const invMap = new Map(inventory.map((i) => [i.itemId, i]));

  let ingredientsPushed = 0;
  for (const item of menuItems) {
    const res = await syncIngredientToSheets(item, invMap.get(item.id), activeSettings);
    if (!res.ok) {
      throw new Error(res.error || `Failed pushing ingredient ${item.name}`);
    }
    ingredientsPushed++;
  }

  let presetsPushed = 0;
  for (const preset of presets) {
    const res = await syncPresetBowlToSheets(preset, activeSettings);
    if (!res.ok) {
      throw new Error(res.error || `Failed pushing preset ${preset.name}`);
    }
    presetsPushed++;
  }

  let ordersPushed = 0;
  for (const po of preOrders) {
    const res = await createCounterPreOrderInSheets(po, activeSettings);
    if (!res.ok) {
      throw new Error(res.error || `Failed pushing pre-order ${po.id}`);
    }
    ordersPushed++;
  }
  for (const ord of orders) {
    const res = await createCounterOrderInSheets(ord, activeSettings);
    if (!res.ok) {
      throw new Error(res.error || `Failed pushing order ${ord.id}`);
    }
    ordersPushed++;
  }

  if (logs.length > 0) {
    const logRes = await syncInventoryLogsToSheets(logs.slice(-20), activeSettings);
    if (!logRes.ok) {
      throw new Error(logRes.error || 'Failed pushing inventory logs.');
    }
  }

  return { ingredientsPushed, presetsPushed, ordersPushed };
}

export async function syncDeductedItemsToSheets(
  orderItems: OrderBowlItem[],
  settings?: StallSettings
): Promise<SheetWriteResult> {
  if (!orderItems || orderItems.length === 0) return { ok: true };
  const activeSettings = settings || (await getStallSettings());
  const [menuItems, inventory] = await Promise.all([
    getAllMenuItems(),
    getAllInventory(),
  ]);
  const menuMap = new Map(menuItems.map((m) => [m.id, m]));
  const invMap = new Map(inventory.map((i) => [i.itemId, i]));
  const seen = new Set<string>();

  for (const item of orderItems) {
    if (seen.has(item.itemId)) continue;
    seen.add(item.itemId);
    const menuItem = menuMap.get(item.itemId);
    if (menuItem) {
      const res = await syncIngredientToSheets(menuItem, invMap.get(item.itemId), activeSettings);
      if (!res.ok && !res.offlineFallback) {
        return res;
      }
    }
  }
  return { ok: true };
}
