import React, { useState, useMemo } from 'react';
import { MenuItem, PresetBowl } from '../types/menu';
import { StallLocation } from '../types/settings';
import { PreOrder, PreOrderStatus, Order, OrderBowlItem, PaymentMethod } from '../types/order';
import { PreOrderList } from '../components/preorders/PreOrderList';
import { PreOrderFormModal } from '../components/preorders/PreOrderFormModal';
import { LiveTicketPanel } from '../components/pos/LiveTicketPanel';
import { Modal } from '../components/common/Modal';
import { savePreOrder, saveOrder } from '../services/db';
import { deductInventoryForOrder, undoOrder } from '../services/inventoryManager';
import {
  createCounterPreOrderInSheets,
  syncDeductedItemsToSheets,
  syncOrderStatusToSheets,
} from '../services/sheetsSync';
import { calculateItemsTotals } from '../services/macroCalculator';
import { Button } from '../components/common/Button';
import {
  Plus,
  ClipboardList,
  Calendar,
  RotateCcw,
  IndianRupee,
  ShoppingBag,
  AlertTriangle,
  Zap,
  Banknote,
  CheckCircle2,
} from 'lucide-react';

interface OrdersViewProps {
  orders: Order[];
  preOrders: PreOrder[];
  menuItems: MenuItem[];
  presets: PresetBowl[];
  stalls?: StallLocation[];
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const getLocalDateKey = (isoOrDate: string | Date): string => {
  const d = new Date(isoOrDate);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  preOrders,
  menuItems,
  presets,
  stalls,
  onRefreshData,
  onShowToast,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Pre-Order Checkout modal state
  const [checkoutPreOrder, setCheckoutPreOrder] = useState<PreOrder | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<OrderBowlItem[]>([]);
  const [checkoutCustomerTag, setCheckoutCustomerTag] = useState<string>('');
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<PaymentMethod>('Prepaid Pre-Order');

  // Undo order target state
  const [undoTarget, setUndoTarget] = useState<Order | null>(null);
  const [isUndoing, setIsUndoing] = useState<boolean>(false);

  const itemMap = useMemo(() => new Map(menuItems.map(m => [m.id, m])), [menuItems]);
  const checkoutTotals = useMemo(() => calculateItemsTotals(checkoutItems), [checkoutItems]);

  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);

  // Filter completed orders placed today
  const todayOrders = useMemo(() => {
    return orders.filter(
      o => o.status === 'completed' && getLocalDateKey(o.timestamp) === todayKey
    );
  }, [orders, todayKey]);

  const todayRevenue = useMemo(() => {
    return todayOrders.reduce((sum, o) => sum + o.totalPrice, 0);
  }, [todayOrders]);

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

  const handleOpenPreOrderCheckout = (order: PreOrder) => {
    setCheckoutPreOrder(order);
    setCheckoutItems([...order.items]);
    const phonePart = order.phone ? ` • ${order.phone}` : '';
    setCheckoutCustomerTag(`${order.customerName}${phonePart} (${order.pickupTime})`);
    setCheckoutPaymentMethod(order.paymentStatus === 'Paid (UPI)' ? 'Prepaid Pre-Order' : 'UPI');
  };

  const handleIncreaseCheckoutItem = (itemId: string) => {
    setCheckoutItems(prev =>
      prev.map(item => (item.itemId === itemId ? { ...item, qty: item.qty + 1 } : item))
    );
  };

  const handleDecreaseCheckoutItem = (itemId: string) => {
    setCheckoutItems(prev => {
      const existing = prev.find(i => i.itemId === itemId);
      if (!existing) return prev;
      if (existing.qty <= 1) {
        return prev.filter(i => i.itemId !== itemId);
      }
      return prev.map(item => (item.itemId === itemId ? { ...item, qty: item.qty - 1 } : item));
    });
  };

  const handleRemoveCheckoutItem = (itemId: string) => {
    setCheckoutItems(prev => prev.filter(i => i.itemId !== itemId));
  };

  const handleCompletePreOrderCheckout = async () => {
    if (!checkoutPreOrder || checkoutItems.length === 0) return;

    const orderRecord: Order = {
      id: `ORD-PRE-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      customerTag:
        checkoutCustomerTag.trim() ||
        `${checkoutPreOrder.customerName} (${checkoutPreOrder.pickupTime})`,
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
    await deductInventoryForOrder(orderRecord);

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

    onRefreshData();
    onShowToast('success', `Delivered to ${checkoutPreOrder.customerName}! Sale logged.`);
    setCheckoutPreOrder(null);
  };

  const handleConfirmUndoOrder = async () => {
    if (!undoTarget) return;
    setIsUndoing(true);
    try {
      const sheetRes = await syncOrderStatusToSheets(undoTarget.id, 'cancelled_undo');
      if (!sheetRes.ok && !sheetRes.offlineFallback) {
        setIsUndoing(false);
        return;
      }
      await undoOrder(undoTarget);
      onRefreshData();
      onShowToast(
        'info',
        `Order #${undoTarget.id.slice(-6)} undone! Stock restored and sales updated.`
      );
      setUndoTarget(null);
    } catch (err) {
      console.error('Failed to undo order:', err);
      onShowToast('error', 'Failed to undo order');
    } finally {
      setIsUndoing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* 1. Compact Header: Pre-Orders on Left & Compact Button on Right */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-emerald-600" />
            <h3 className="font-black text-slate-900 text-lg tracking-tight">
              Pre-Orders
            </h3>
            {preOrders.length > 0 && (
              <span className="text-xs font-bold text-slate-500 bg-slate-200/80 px-2 py-0.5 rounded-full">
                {preOrders.length}
              </span>
            )}
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsFormOpen(true)}
            icon={<Plus className="w-4 h-4" />}
          >
            Log Pre-Order
          </Button>
        </div>

        {/* Pre-Orders List (with All, Pending, Ready, Delivered filter pills inside) */}
        <PreOrderList
          preOrders={preOrders}
          onUpdateStatus={handleUpdateStatus}
          onDeliverAndDeduct={handleOpenPreOrderCheckout}
        />
      </div>

      {/* 2. Today's Order History Section */}
      <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 shadow-xs overflow-hidden">
        {/* Section Header */}
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-emerald-300/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-700" />
            <h4 className="font-black text-sm sm:text-base text-slate-900">
              Today's Order History
            </h4>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="text-slate-700 bg-white border border-emerald-200/80 px-2.5 py-1 rounded-xl">
              {todayOrders.length} {todayOrders.length === 1 ? 'order' : 'orders'}
            </span>
            <span className="text-emerald-800 bg-white border border-emerald-300 px-2.5 py-1 rounded-xl font-black">
              ₹{todayRevenue}
            </span>
          </div>
        </div>

        {/* Orders List: Single column on mobile, clean 2-column grid on desktop */}
        <div className="max-h-[540px] overflow-y-auto p-3.5 sm:p-4">
          {todayOrders.length === 0 ? (
            <div className="py-8 text-center text-emerald-950/60 text-xs sm:text-sm">
              <ShoppingBag className="w-7 h-7 mx-auto mb-1.5 text-emerald-700/40" />
              <p className="font-bold text-slate-700">No orders completed today yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {todayOrders.map(order => {
                const timeStr = new Date(order.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                const itemsSummary = (order.items || [])
                  .map(item => `${item.name} (${item.qty}x)`)
                  .join(', ');

                return (
                  <div
                    key={order.id}
                    className="p-3.5 sm:p-4 rounded-2xl border border-emerald-200/80 bg-white hover:border-emerald-400 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {timeStr}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                          #{order.id.slice(-6)}
                        </span>
                        <h5 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                          {order.customerTag || order.presetBowlName || 'Custom Salad Bowl'}
                        </h5>
                      </div>

                      <p className="text-xs text-slate-500 line-clamp-2">
                        {itemsSummary || `${order.items?.length || 0} items`}
                      </p>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-semibold pt-0.5 flex-wrap">
                        <span className="text-emerald-700 font-bold">{order.totalProtein}g Protein</span>
                        <span>•</span>
                        <span className="text-amber-700 font-bold">{order.totalFiber}g Fiber</span>
                        <span>•</span>
                        <span>{order.totalKcal} kcal</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70">
                      <div className="text-left sm:text-right">
                        <div className="text-base sm:text-lg font-black text-slate-900">
                          ₹{order.totalPrice}
                        </div>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            order.paymentMethod === 'UPI'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : order.paymentMethod === 'Cash'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {order.paymentMethod}
                        </span>
                      </div>

                      {/* Undo Order Action */}
                      <button
                        type="button"
                        onClick={() => setUndoTarget(order)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-red-300 text-slate-600 hover:text-red-700 hover:bg-red-50 text-xs font-bold transition-all shadow-2xs"
                        title="Undo this order"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Undo</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pre-Order Logger Modal */}
      <PreOrderFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        menuItems={menuItems}
        presets={presets}
        stalls={stalls}
        onSavePreOrder={handleSavePreOrder}
      />

      {/* Unified Pre-Order Pickup Delivery Screen */}
      {checkoutPreOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="fixed inset-0" onClick={() => setCheckoutPreOrder(null)} />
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

      {/* Undo Order Confirmation Modal */}
      {undoTarget && (
        <Modal
          isOpen={true}
          onClose={() => !isUndoing && setUndoTarget(null)}
          title={`Undo Order #${undoTarget.id.slice(-6)}?`}
          maxWidth="sm"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 bg-amber-50 rounded-2xl border border-amber-200">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 leading-relaxed">
                <p className="font-bold mb-1">Stock and sales will be restored</p>
                This will cancel the order, restore inventory stock in the background, and remove ₹{undoTarget.totalPrice} from sales summaries.
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between font-bold text-slate-800">
                <span>{undoTarget.customerTag || undoTarget.presetBowlName || 'Salad Bowl'}</span>
                <span>₹{undoTarget.totalPrice}</span>
              </div>
              <p className="text-slate-500 text-[11px]">
                {undoTarget.items?.map(i => `${i.name} (${i.qty}x)`).join(', ')}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUndoTarget(null)}
                disabled={isUndoing}
              >
                Keep Order
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmUndoOrder}
                disabled={isUndoing}
                className="bg-red-600 hover:bg-red-500 text-white"
              >
                {isUndoing ? 'Undoing...' : 'Confirm Undo'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
