import { OrderBowlItem } from '../types/order';
import { BRAND_NAME } from '../types/settings';
import { CalculatedTotals } from './macroCalculator';

export interface WhatsAppOrderDetails {
  customerName: string;
  pickupDate?: string;
  pickupTime: string;
  bowlTitle: string; // e.g. "Gym Beast High-Protein Bowl" or "Custom Fitness Salad"
  items: OrderBowlItem[];
  totals: CalculatedTotals;
  notes?: string;
  bowlBreakdown?: string[];
  stall?: {
    name: string;
    area: string;
    addressNote?: string;
  };
}

export function formatWhatsAppMessage(details: WhatsAppOrderDetails): string {
  const { customerName, pickupDate, pickupTime, bowlTitle, items, totals, notes, bowlBreakdown, stall } = details;

  const proteins = items
    .filter(i => i.category === 'protein')
    .map(i => `${i.name}${i.qty > 1 ? ` (x${i.qty})` : ''}`)
    .join(', ');

  const dressings = items
    .filter(i => i.category === 'dressing')
    .map(i => i.name)
    .join(', ');

  const otherItems = items
    .filter(i => i.category !== 'protein' && i.category !== 'dressing')
    .map(i => `${i.name}${i.qty > 1 ? ` (x${i.qty})` : ''}`)
    .join(', ');

  let message = `🥗 *NEW PRE-ORDER - ${BRAND_NAME.toUpperCase()}*\n\n`;
  message += `👤 *Customer:* ${customerName.trim()}\n`;
  if (pickupDate && pickupDate.trim()) {
    message += `📅 *Pickup Date:* ${pickupDate.trim()}\n`;
  }
  message += `⏰ *Pickup Time:* ${pickupTime.trim()}\n`;
  if (stall) {
    message += `📍 *Pickup Stall:* ${stall.name} (${stall.area}${stall.addressNote ? ` - ${stall.addressNote}` : ''})\n`;
  }
  message += `🥣 *Order:* ${bowlTitle}\n\n`;

  if (bowlBreakdown && bowlBreakdown.length > 0) {
    message += `📋 *Bowl Customization Breakdown:*\n`;
    for (const b of bowlBreakdown) {
      message += `• ${b}\n`;
    }
    message += `\n`;
  }

  if (proteins) {
    message += `💪 *Proteins:* ${proteins}\n`;
  }
  if (dressings) {
    message += `🥑 *Dressing:* ${dressings}\n`;
  }
  if (otherItems) {
    message += `🌿 *Bases & Add-ons:* ${otherItems}\n`;
  }

  message += `\n📊 *Nutrition & Weight:* ~${totals.totalWeightGrams}g Bowl | ~${totals.totalKcal} kcal | ${totals.totalProtein}g Protein | ${totals.totalFiber}g Fiber\n`;
  message += `💰 *Total Amount:* ₹${totals.totalPrice}\n`;
  message += `💳 *Payment:* Pay at Stall (UPI/Cash)\n`;

  if (notes && notes.trim()) {
    message += `📝 *Special Request:* ${notes.trim()}\n`;
  }

  message += stall
    ? `\n_Ready for fresh prep at ${BRAND_NAME} (${stall.name})!_`
    : `\n_Ready for fresh prep at ${BRAND_NAME}!_`;

  return message;
}

export function generateWhatsAppUrl(phone: string, message: string): string {
  // Strip non-digit characters
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const encodedText = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encodedText}`;
}
