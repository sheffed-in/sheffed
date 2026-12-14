import React, { useState, useMemo } from 'react';
import { MenuItem, PresetBowl } from '../types/menu';
import { StallLocation } from '../types/settings';
import { PreOrder, PreOrderStatus, Order, OrderBowlItem, PaymentMethod } from '../types/order';
import { PreOrderList } from '../components/preorders/PreOrderList';
import { PreOrderFormModal } from '../components/preorders/PreOrderFormModal';
import { LiveTicketPanel } from '../components/pos/LiveTicketPanel';
import { savePreOrder, saveOrder } from '../services/db';
import { deductInventoryForOrder } from '../services/inventoryManager';
import {
  createCounterPreOrderInSheets,
  syncDeductedItemsToSheets,
  syncOrderStatusToSheets,
} from '../services/sheetsSync';
import { calculateItemsTotals } from '../services/macroCalculator';
import { Button } from '../components/common/Button';
import { Plus, MessageSquare } from 'lucide-react';

interface PreOrdersViewProps {
  preOrders: PreOrder[];
  menuItems: MenuItem[];
  presets: PresetBowl[];
  stalls?: StallLocation[];
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const PreOrdersView: React.FC<PreOrdersViewProps> = ({
  preOrders,
  menuItems,
  presets,
  stalls,
  onRefreshData,
  onShowToast,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Unified Pre-Order Checkout Screen State
  const [checkoutPreOrder, setCheckoutPreOrder] = useState<PreOrder | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<OrderBowlItem[]>([]);
  const [checkoutCustomerTag, setCheckoutCustomerTag] = useState<string>('');
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<PaymentMethod>('Prepaid Pre-Order');

  const itemMap = useMemo(() => new Map(menuItems.map(m => [m.id, m])), [menuItems]);
  const checkoutTotals = useMemo(() => calculateItemsTotals(checkoutItems), [checkoutItems]);

  const handleSavePreOrder = async (newOrder: PreOrder) => {
    const sheetRes = await createCounterPreOrderInSheets(newOrder);
    if (!sheetRes.ok && !sheetRes.offlineFallback) {
      return;
    }
    await savePreOrder(newOrder);
    onRefreshData();
    onShowToast(
      'success',
      `Logged pre-order for ${newOrder.customerName} (${newOrder.pickupDate ? `${newOrder.pickupDate} • ` : ''}${newOrder.pickupTime})`
    );
  };

  const handleUpdateStatus = async (order: PreOrder, newStatus: PreOrderStatus) => {
    const sheetRes = await syncOrderStatusToSheets(order.id, newStatus);
    if (!sheetRes.ok && !sheetRes.offlineFallback) {
      return;
    }
    const updated: PreOrder = {
      ...order,
      orderStatus: newStatus,
    };
    await savePreOrder(updated);
    onRefreshData();
    onShowToast('info', `Pre-order for ${order.customerName} marked as ${newStatus}.`);
  };

  // Open the unified checkout screen for this pre-order
  const handleOpenPreOrderCheckout = (order: PreOrder) => {
    setCheckoutPreOrder(order);
    setCheckoutItems([...order.items]);
    const phonePart = order.phone ? ` • ${order.phone}` : '';
    setCheckoutCustomerTag(`${order.customerName}${phonePart} (${order.pickupTime})`);
    // Pre-fill payment method: Prepaid if marked Paid, else UPI (or Cash selectable)
    setCheckoutPaymentMethod(order.paymentStatus === 'Paid (UPI)' ? 'Prepaid Pre-Order' : 'UPI');
  };

  const handleIncreaseCheckoutItem = (itemId: string) => {
    setCheckoutItems(prev => prev.map(item => {
      if (item.itemId === itemId) {
        return { ...item, qty: item.qty + 1 };
      }
      return item;
    }));
  };

  const handleDecreaseCheckoutItem = (itemId: string) => {
    setCheckoutItems(prev => {
      const existing = prev.find(i => i.itemId === itemId);
      if (!existing) return prev;
      if (existing.qty <= 1) {
        return prev.filter(i => i.itemId !== itemId);
      }
      return prev.map(item => item.itemId === itemId ? { ...item, qty: item.qty - 1 } : item);
    });
  };

  const handleRemoveCheckoutItem = (itemId: string) => {
    setCheckoutItems(prev => prev.filter(i => i.itemId !== itemId));
  };

  // Complete Order & Deduct Inventory from the unified checkout screen
  const handleCompletePreOrderCheckout = async () => {
    if (!checkoutPreOrder || checkoutItems.length === 0) return;

    // 1. Create completed Order record for revenue & sales tracking
    const orderRecord: Order = {
      id: `ORD-PRE-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      customerTag: checkoutCustomerTag.trim() || `${checkoutPreOrder.customerName} (${checkoutPreOrder.pickupTime})`,
      bowlType: 'custom',
      presetBowlName: checkoutPreOrder.bowlSummary,
      items: checkoutItems,
      totalPrice: checkoutTotals.totalPrice,
      totalKcal: checkoutTotals.totalKcal,
      totalProtein: checkoutTotals.totalProtein,
      totalFiber: checkoutTotals.totalFiber,
      paymentMethod: checkoutPaymentMethod,
      status: 'completed',
    };

    const completedAt = new Date().toISOString();
    const sheetRes = await syncOrderStatusToSheets(checkoutPreOrder.id, 'Delivered', {
      completedAt,
      paymentMethod: checkoutPaymentMethod,
      totalPrice: checkoutTotals.totalPrice,
      items: checkoutItems,
    });
    if (!sheetRes.ok && !sheetRes.offlineFallback) {
      return;
    }

    await saveOrder(orderRecord);

    // 2. Automatically deduct inventory
    await deductInventoryForOrder(orderRecord);

    // 3. Mark pre-order as delivered
    const updatedPreOrder: PreOrder = {
      ...checkoutPreOrder,
      items: checkoutItems,
      totalPrice: checkoutTotals.totalPrice,
      totalKcal: checkoutTotals.totalKcal,
      totalProtein: checkoutTotals.totalProtein,
      totalFiber: checkoutTotals.totalFiber,
      orderStatus: 'Delivered',
      completedAt,
    };
    await savePreOrder(updatedPreOrder);
    void syncDeductedItemsToSheets(checkoutItems);
    await savePreOrder(updatedPreOrder);

    onRefreshData();
    onShowToast('success', `Delivered to ${checkoutPreOrder.customerName}! Stock deducted and sale logged.`);
    setCheckoutPreOrder(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-600" />
            <span>WhatsApp Counter Pre-Orders</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Log incoming WhatsApp customer orders with 2 taps • Auto-deduct stock on handoff
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setIsFormOpen(true)}
          icon={<Plus className="w-4 h-4" />}
        >
          + Log WhatsApp Pre-Order
        </Button>
      </div>

      {/* Pre-Orders List */}
      <PreOrderList
        preOrders={preOrders}
        onUpdateStatus={handleUpdateStatus}
        onDeliverAndDeduct={handleOpenPreOrderCheckout}
      />

      {/* Pre-Order Logger Modal */}
      <PreOrderFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        menuItems={menuItems}
        presets={presets}
        stalls={stalls}
        onSavePreOrder={handleSavePreOrder}
      />

      {/* Unified Pre-Order Pickup Fulfillment & Delivery Screen */}
      {checkoutPreOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div
            className="fixed inset-0"
            onClick={() => setCheckoutPreOrder(null)}
          />
          <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl overflow-hidden flex flex-col shadow-2xl max-h-[90vh]">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Pre-Order Pickup Review • #{checkoutPreOrder.id.slice(-5)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPreOrder(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg text-xs font-bold"
              >
                ✕ Close
              </button>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
              <LiveTicketPanel
                bowlTitle={checkoutPreOrder.bowlSummary || 'Custom Salad Bowl'}
                basePresetName={`Pre-Order #${checkoutPreOrder.id.slice(-5)}`}
                isCustomized={checkoutItems.length > 0}
                items={checkoutItems}
                totals={checkoutTotals}
                customerTag={checkoutCustomerTag}
                paymentMethod={checkoutPaymentMethod}
                menuItemsMap={itemMap}
                onCustomerTagChange={setCheckoutCustomerTag}
                onPaymentMethodChange={setCheckoutPaymentMethod}
                onIncreaseItem={handleIncreaseCheckoutItem}
                onDecreaseItem={handleDecreaseCheckoutItem}
                onRemoveItem={handleRemoveCheckoutItem}
                onClearBowl={() => setCheckoutItems([])}
                onCompleteOrder={handleCompletePreOrderCheckout}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
