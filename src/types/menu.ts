export type IngredientCategory = 'base' | 'protein' | 'veggie' | 'topping' | 'dressing';

export interface MenuItem {
  id: string;
  name: string;
  category: IngredientCategory;
  unit: 'g' | 'ml' | 'serving' | 'scoop';
  servingSize: number; // e.g. 50 (grams)
  servingSizeDisplay: string; // e.g. "50g", "1 scoop", "30ml"
  price: number; // ₹ per serving
  kcal: number; // kcal per serving
  protein: number; // grams per serving
  fiber: number; // grams per serving
  active: boolean;
  isSoldOut?: boolean;
  highlight?: string; // e.g. "High Protein", "Low Calorie", "Zero Mayo"
  imageUrl?: string; // Compressed base64 data URL or local image URL
  servingMeasurement?: number; // Internal only: actual g or ml per serving/scoop (used for non-g/ml units like 1 scoop = 35g)
  servingMeasurementUnit?: 'g' | 'ml'; // Internal only: unit for servingMeasurement ('g' or 'ml')
  purchasePrice?: number; // Internal only: ₹ paid when purchasing pack/batch
  purchaseQuantity?: number; // Internal only: pack weight/volume in g/ml (defaults to 1 serving measurement if omitted)
}

export interface PresetIngredient {
  itemId: string;
  qty: number; // number of servings or multiplier
  customGrams?: number;
}

export interface PresetBowl {
  id: string;
  name: string;
  tagline: string;
  description: string;
  basePrice: number;
  ingredients: PresetIngredient[];
  totalKcal: number;
  totalProtein: number;
  totalFiber: number;
  active: boolean;
  badge?: string; // e.g. "Bestseller", "32g Protein"
  whyGreat?: string; // e.g. "Maximum clean muscle recovery post-workout"
  imageUrl?: string; // Compressed base64 data URL or local image URL
}

import { StallLocation } from './settings';

export interface PublicMenuPayload {
  brandName?: string;
  stallName: string;
  businessWhatsapp: string;
  upiVpa: string;
  lastUpdated: string;
  stalls?: StallLocation[];
  menuItems: MenuItem[];
  presetBowls: PresetBowl[];
}
