export type PaymentMethod = 'UPI' | 'Cash' | 'Prepaid Pre-Order';

export interface OrderBowlItem {
  itemId: string;
  name: string;
  category: string;
  qty: number; // e.g. 1 serving
  customGrams?: number; // e.g. 65g instead of standard 50g
  servingSize?: number; // e.g. 50g
  unit: string;
  price: number;
  kcal: number;
  protein: number;
  fiber: number;
}

export interface Order {
  id: string; // e.g. "ORD-20261122-001"
  timestamp: string; // ISO
  customerTag?: string; // e.g. "Rahul - Gym"
  bowlType: 'preset' | 'custom';
  presetBowlId?: string;
  presetBowlName?: string;
  items: OrderBowlItem[];
  totalPrice: number;
  totalKcal: number;
  totalProtein: number;
  totalFiber: number;
  paymentMethod: PaymentMethod;
  status: 'completed' | 'cancelled_undo';
  notes?: string;
}

export type PreOrderStatus = 'Pending' | 'Ready' | 'Delivered' | 'Cancelled';
export type PreOrderPaymentStatus = 'Paid (UPI)' | 'Pay at Pickup';

export interface PreOrder {
  id: string; // e.g. "PRE-001"
  customerName: string;
  phone?: string;
  pickupDate?: string; // e.g. "Today (Sun, 23 Nov 2026)"
  pickupTime: string; // e.g. "07:30 AM"
  bowlSummary: string; // e.g. "Gym Beast High-Protein + Extra Sprouts"
  items: OrderBowlItem[];
  totalPrice: number;
  totalKcal: number;
  totalProtein: number;
  totalFiber: number;
  paymentStatus: PreOrderPaymentStatus;
  orderStatus: PreOrderStatus;
  notes?: string;
  createdAt: string;
  completedAt?: string;
}
