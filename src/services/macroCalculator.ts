import { MenuItem, PresetBowl } from '../types/menu';
import { OrderBowlItem } from '../types/order';

export interface CalculatedTotals {
  totalPrice: number;
  totalKcal: number;
  totalProtein: number;
  totalFiber: number;
  totalWeightGrams: number;
}

/**
 * Calculates live total price, nutrition, and total portion weight from an array of bowl items.
 * Single source of truth for both POS counter ticket and Customer QR menu.
 */
export function calculateItemsTotals(items: OrderBowlItem[]): CalculatedTotals {
  return items.reduce(
    (acc, item) => {
      const baseServing = item.servingSize && item.servingSize > 0 ? item.servingSize : 50;
      const hasCustomScale = typeof item.customGrams === 'number' && item.customGrams > 0;
      const multiplier = hasCustomScale ? (item.customGrams! / baseServing) : item.qty;

      // Price: if custom digital scale grams used, price scales proportionally; otherwise qty * price
      const itemPrice = hasCustomScale
        ? Math.round(item.price * multiplier)
        : Math.round(item.price * item.qty);

      const itemGrams = hasCustomScale
        ? item.customGrams!
        : Math.round(baseServing * item.qty);

      return {
        totalPrice: acc.totalPrice + itemPrice,
        totalKcal: acc.totalKcal + Math.round(item.kcal * multiplier),
        totalProtein: Number((acc.totalProtein + item.protein * multiplier).toFixed(1)),
        totalFiber: Number((acc.totalFiber + item.fiber * multiplier).toFixed(1)),
        totalWeightGrams: acc.totalWeightGrams + itemGrams,
      };
    },
    { totalPrice: 0, totalKcal: 0, totalProtein: 0, totalFiber: 0, totalWeightGrams: 0 }
  );
}

/**
 * Calculates a preset bowl's price and nutrition dynamically from its ingredients.
 * Updates in real-time whenever ingredient prices or macros are edited.
 */
export function calculatePresetTotals(
  preset: PresetBowl,
  menuItemsMap: Map<string, MenuItem>
): CalculatedTotals {
  const orderItems: OrderBowlItem[] = (preset.ingredients || [])
    .map(ing => {
      const item = menuItemsMap.get(ing.itemId);
      if (!item) return null;
      return menuItemToOrderItem(item, ing.qty, ing.customGrams);
    })
    .filter(Boolean) as OrderBowlItem[];

  return calculateItemsTotals(orderItems);
}

/**
 * Converts a MenuItem to an OrderBowlItem snapshot
 */
export function menuItemToOrderItem(
  menuItem: MenuItem,
  qty: number = 1,
  customGrams?: number
): OrderBowlItem {
  return {
    itemId: menuItem.id,
    name: menuItem.name,
    category: menuItem.category,
    qty,
    customGrams,
    servingSize: menuItem.servingSize,
    unit: menuItem.unit,
    price: menuItem.price,
    kcal: menuItem.kcal,
    protein: menuItem.protein,
    fiber: menuItem.fiber,
  };
}

export interface IngredientEconomics {
  hasCostData: boolean;
  hasServingMeasurement: boolean;
  hasPurchasePrice: boolean;
  servingMeasurement?: number;
  servingMeasurementUnit: 'g' | 'ml';
  effectivePurchaseQuantity: number;
  costPerServing: number;
  profitPerServing: number;
  marginPercent: number;
  isLoss: boolean;
}

/**
 * Computes per-serving purchase cost, profit (₹), and profit margin (%)
 * using the actual weight/volume in g/ml for one serving/scoop and pack weight/volume in g/ml.
 * Never guesses when actual serving measurement (for scoop/serving units) or purchase price is missing.
 */
export function calculateIngredientEconomics(item: {
  unit?: string;
  servingSize?: number;
  servingMeasurement?: number;
  servingMeasurementUnit?: 'g' | 'ml';
  price?: number;
  purchasePrice?: number;
  purchaseQuantity?: number;
}): IngredientEconomics {
  const unit = item.unit || 'g';
  const isDirectMetric = unit === 'g' || unit === 'ml';

  const servingMeasurement = isDirectMetric
    ? Number(item.servingSize) > 0
      ? Number(item.servingSize)
      : undefined
    : item.servingMeasurement !== undefined && Number(item.servingMeasurement) > 0
    ? Number(item.servingMeasurement)
    : undefined;

  const servingMeasurementUnit: 'g' | 'ml' = isDirectMetric
    ? (unit as 'g' | 'ml')
    : item.servingMeasurementUnit || 'g';

  const sellingRate = Math.max(0, Number(item.price) || 0);
  const rawPurchasePrice = item.purchasePrice;
  const hasPurchasePrice =
    typeof rawPurchasePrice === 'number' &&
    !Number.isNaN(rawPurchasePrice) &&
    rawPurchasePrice >= 0;

  const hasServingMeasurement =
    typeof servingMeasurement === 'number' &&
    !Number.isNaN(servingMeasurement) &&
    servingMeasurement > 0;

  if (!hasServingMeasurement || !hasPurchasePrice) {
    return {
      hasCostData: false,
      hasServingMeasurement,
      hasPurchasePrice,
      servingMeasurement,
      servingMeasurementUnit,
      effectivePurchaseQuantity: servingMeasurement || 0,
      costPerServing: 0,
      profitPerServing: 0,
      marginPercent: 0,
      isLoss: false,
    };
  }

  const rawPurchaseQty = Number(item.purchaseQuantity);
  const effectivePurchaseQuantity =
    !Number.isNaN(rawPurchaseQty) && rawPurchaseQty > 0
      ? rawPurchaseQty
      : servingMeasurement!;

  const costPerServing =
    (rawPurchasePrice! / effectivePurchaseQuantity) * servingMeasurement!;
  const profitPerServing = sellingRate - costPerServing;
  const marginPercent =
    sellingRate > 0
      ? (profitPerServing / sellingRate) * 100
      : costPerServing > 0
      ? -100
      : 0;

  return {
    hasCostData: true,
    hasServingMeasurement: true,
    hasPurchasePrice: true,
    servingMeasurement,
    servingMeasurementUnit,
    effectivePurchaseQuantity,
    costPerServing: Number(costPerServing.toFixed(2)),
    profitPerServing: Number(profitPerServing.toFixed(2)),
    marginPercent: Number(marginPercent.toFixed(1)),
    isLoss: profitPerServing < 0,
  };
}

/**
 * Formats ₹ currency amounts cleanly without unnecessary trailing zeros
 */
export function formatRupeeAmount(amount: number): string {
  const rounded = Math.round(amount * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
