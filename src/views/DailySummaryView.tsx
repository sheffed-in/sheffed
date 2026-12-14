import React, { useState, useMemo } from 'react';
import { Order } from '../types/order';
import { InventoryItem } from '../types/inventory';
import { MenuItem } from '../types/menu';
import {
  IndianRupee,
  Zap,
  Banknote,
  ShoppingBag,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  AlertTriangle,
  X,
  Utensils,
} from 'lucide-react';
import { undoOrder } from '../services/inventoryManager';
import { syncOrderStatusToSheets } from '../services/sheetsSync';

interface DailySummaryViewProps {
  orders: Order[];
  menuItems: MenuItem[];
  inventoryMap: Map<string, InventoryItem>;
  onRefreshData?: () => void;
  onShowToast?: (type: 'success' | 'error' | 'info', text: string) => void;
}

const getLocalDateKey = (isoOrDate: string | Date): string => {
  const d = new Date(isoOrDate);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const DailySummaryView: React.FC<DailySummaryViewProps> = ({
  orders,
  menuItems,
  inventoryMap,
  onRefreshData,
  onShowToast,
}) => {
  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [daysOffset, setDaysOffset] = useState<number>(0); // 0 = current 7-day window ending today
  const [undoOrderTarget, setUndoOrderTarget] = useState<Order | null>(null);
  const [isUndoing, setIsUndoing] = useState<boolean>(false);
  const [showCancelledList, setShowCancelledList] = useState<boolean>(false);

  // Build the 7-day rolling window for the Day-Wise Orders Graph
  const daysWindow = useMemo(() => {
    const result: {
      dateKey: string;
      dateObj: Date;
      dayName: string;
      dayNum: string;
      fullLabel: string;
      isToday: boolean;
      orderCount: number;
      revenue: number;
    }[] = [];

    const now = new Date();
    // 7 days ending with (today - daysOffset)
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - daysOffset - i);
      const key = getLocalDateKey(d);
      const isToday = key === todayKey;

      const dayOrders = orders.filter(
        o => o.status === 'completed' && getLocalDateKey(o.timestamp) === key
      );
      const dayRevenue = dayOrders.reduce((sum, o) => sum + o.totalPrice, 0);

      const dayName = isToday ? 'Today' : d.toLocaleDateString([], { weekday: 'short' });
      const dayNum = String(d.getDate());
      const fullLabel = d.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      result.push({
        dateKey: key,
        dateObj: d,
        dayName,
        dayNum,
        fullLabel,
        isToday,
        orderCount: dayOrders.length,
        revenue: dayRevenue,
      });
    }

    return result;
  }, [orders, daysOffset, todayKey]);

  // Compute maximum orders in the active window for bar height scaling (minimum 5)
  const maxWindowOrders = useMemo(() => {
    const highest = Math.max(...daysWindow.map(d => d.orderCount), 0);
    return Math.max(highest, 5);
  }, [daysWindow]);

  // Filter orders for the selected date
  const selectedDayOrders = useMemo(() => {
    return orders.filter(
      o => o.status === 'completed' && getLocalDateKey(o.timestamp) === selectedDate
    );
  }, [orders, selectedDate]);

  const selectedDayCancelledOrders = useMemo(() => {
    return orders.filter(
      o => o.status === 'cancelled_undo' && getLocalDateKey(o.timestamp) === selectedDate
    );
  }, [orders, selectedDate]);

  // 4 Summary Metrics for the Selected Day
  const totalRevenue = useMemo(() => {
    return selectedDayOrders.reduce((sum, o) => sum + o.totalPrice, 0);
  }, [selectedDayOrders]);

  const upiRevenue = useMemo(() => {
    return selectedDayOrders
      .filter(o => o.paymentMethod === 'UPI')
      .reduce((sum, o) => sum + o.totalPrice, 0);
  }, [selectedDayOrders]);

  const cashRevenue = useMemo(() => {
    return selectedDayOrders
      .filter(o => o.paymentMethod === 'Cash')
      .reduce((sum, o) => sum + o.totalPrice, 0);
  }, [selectedDayOrders]);

  const ordersCompleted = selectedDayOrders.length;

  // Selected date human-readable label
  const formattedSelectedDate = useMemo(() => {
    if (selectedDate === todayKey) return 'Today';
    const parts = selectedDate.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return selectedDate;
  }, [selectedDate, todayKey]);

  // Aggregate daily ingredient usage for selectedDayOrders
  const dailyIngredientUsage = useMemo(() => {
    const map = new Map<
      string,
      {
        itemId: string;
        name: string;
        category: string;
        totalPortions: number;
        totalQuantity: number;
        unit: string;
        orderCount: number;
      }
    >();

    for (const order of selectedDayOrders) {
      if (!order.items) continue;
      const seenInOrder = new Set<string>();

      for (const item of order.items) {
        const baseServing = item.servingSize && item.servingSize > 0 ? item.servingSize : 50;
        const totalGramsOrMl =
          typeof item.customGrams === 'number' && item.customGrams > 0
            ? item.customGrams
            : baseServing * item.qty;

        const existing = map.get(item.itemId) || {
          itemId: item.itemId,
          name: item.name,
          category: item.category || 'other',
          totalPortions: 0,
          totalQuantity: 0,
          unit: item.unit || 'g',
          orderCount: 0,
        };

        existing.totalPortions += item.qty;
        existing.totalQuantity += totalGramsOrMl;
        if (!seenInOrder.has(item.itemId)) {
          existing.orderCount += 1;
          seenInOrder.add(item.itemId);
        }

        map.set(item.itemId, existing);
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalQuantity - a.totalQuantity);
  }, [selectedDayOrders]);

  // Execute undo order
  const handleConfirmUndo = async () => {
    if (!undoOrderTarget) return;
    setIsUndoing(true);
    try {
      const sheetRes = await syncOrderStatusToSheets(undoOrderTarget.id, 'cancelled_undo');
      if (!sheetRes.ok && !sheetRes.offlineFallback) {
        return;
      }
      await undoOrder(undoOrderTarget);
      onRefreshData?.();
      onShowToast?.(
        'info',
        `Order #${undoOrderTarget.id.slice(-6)} undone! Inventory stock restored and sales adjusted.`
      );
      setUndoOrderTarget(null);
    } catch (err) {
      console.error('Failed to undo order:', err);
      onShowToast?.('error', 'Failed to undo order. Please check inventory ledger.');
    } finally {
      setIsUndoing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* 1. Day-Wise Orders Graph Card */}
      <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-950 text-white p-4 sm:p-5 rounded-3xl shadow-sm border border-emerald-900/60 space-y-4">
        {/* Graph Header with Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-white flex items-center gap-2">
                <span>Day-Wise Orders Graph</span>
              </h3>
              <p className="text-xs text-emerald-300/80">
                Selected: <span className="font-bold text-emerald-300">{formattedSelectedDate}</span> •{' '}
                <span className="font-semibold text-white">{ordersCompleted} {ordersCompleted === 1 ? 'order' : 'orders'}</span> (₹{totalRevenue})
              </p>
            </div>
          </div>

          {/* Time Navigation / Jump to Today */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDaysOffset(prev => prev + 7)}
              className="p-1.5 rounded-xl bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 hover:text-white border border-emerald-800 transition-colors"
              title="Previous 7 Days"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {daysOffset > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDaysOffset(0);
                  setSelectedDate(todayKey);
                }}
                className="px-2.5 py-1 text-xs font-bold rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-xs"
              >
                Today
              </button>
            )}

            <button
              type="button"
              disabled={daysOffset <= 0}
              onClick={() => setDaysOffset(prev => Math.max(0, prev - 7))}
              className={`p-1.5 rounded-xl border transition-colors ${
                daysOffset <= 0
                  ? 'bg-emerald-950/40 text-emerald-700/50 border-emerald-900/30 cursor-not-allowed'
                  : 'bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 hover:text-white border-emerald-800'
              }`}
              title="Next 7 Days"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7-Day Interactive Bar Chart */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 pt-2 items-end h-44">
          {daysWindow.map(day => {
            const isSelected = day.dateKey === selectedDate;
            const barHeightPercent = day.orderCount > 0
              ? Math.max(16, Math.round((day.orderCount / maxWindowOrders) * 100))
              : 6;

            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDate(day.dateKey)}
                className={`group flex flex-col items-center justify-end h-full p-1 sm:p-1.5 rounded-2xl transition-all cursor-pointer select-none ${
                  isSelected
                    ? 'bg-emerald-900/60 ring-2 ring-emerald-400 shadow-md'
                    : 'hover:bg-emerald-900/30'
                }`}
                title={`${day.fullLabel}: ${day.orderCount} orders (₹${day.revenue})`}
              >
                {/* Order Count Label Above Bar */}
                <div className="mb-1.5 text-center">
                  {day.orderCount > 0 ? (
                    <span
                      className={`text-[10px] sm:text-xs font-black px-1.5 py-0.2 rounded-md ${
                        isSelected
                          ? 'bg-emerald-400 text-slate-950 shadow-xs'
                          : 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60'
                      }`}
                    >
                      {day.orderCount}
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-600/60 font-semibold">0</span>
                  )}
                </div>

                {/* Vertical Bar Container */}
                <div className="w-full flex-1 flex flex-col justify-end items-center py-0.5">
                  <div className="w-full max-w-[28px] sm:max-w-[40px] h-full flex flex-col justify-end items-center">
                    <div
                      className={`w-full rounded-xl transition-all duration-300 flex items-center justify-center ${
                        isSelected
                          ? 'bg-gradient-to-t from-emerald-500 to-emerald-300 shadow-md shadow-emerald-500/30'
                          : day.orderCount > 0
                          ? 'bg-emerald-600/80 group-hover:bg-emerald-500'
                          : 'bg-emerald-950/50 group-hover:bg-emerald-900/50'
                      }`}
                      style={{ height: `${barHeightPercent}%` }}
                    />
                  </div>
                </div>

                {/* Day Label at Bottom */}
                <div
                  className={`mt-2 w-full text-center py-1 rounded-xl transition-colors ${
                    isSelected
                      ? 'bg-emerald-400 text-slate-950 font-black shadow-xs'
                      : 'text-emerald-200/90 group-hover:text-white'
                  }`}
                >
                  <span className="block text-[10px] font-bold uppercase leading-tight">
                    {day.dayName}
                  </span>
                  <span className="block text-[11px] font-black leading-none mt-0.5">
                    {day.dayNum}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Compact 4 Summary Cards for the Selected Day */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Card 1: Total Revenue */}
        <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-500 mb-1">
            <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
            <span>Total Revenue</span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900">₹{totalRevenue}</div>
        </div>

        {/* Card 2: UPI Split */}
        <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-500 mb-1">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>UPI Split</span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900">₹{upiRevenue}</div>
        </div>

        {/* Card 3: Cash Split */}
        <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-500 mb-1">
            <Banknote className="w-3.5 h-3.5 text-emerald-600" />
            <span>Cash Split</span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900">₹{cashRevenue}</div>
        </div>

        {/* Card 4: Orders Completed */}
        <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-500 mb-1">
            <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
            <span>Orders Completed</span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900">
            {ordersCompleted} <span className="text-xs font-bold text-slate-400">bowls</span>
          </div>
        </div>
      </div>

      {/* 3. Daily Ingredient Usage for the Selected Day */}
      <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 sm:px-5 border-b border-emerald-300/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-emerald-700" />
            <h4 className="font-bold text-sm text-slate-900">
              Daily Ingredient Usage — {formattedSelectedDate}
            </h4>
          </div>
          {dailyIngredientUsage.length > 0 && (
            <span className="text-xs font-bold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-0.5 rounded-full">
              {dailyIngredientUsage.length} {dailyIngredientUsage.length === 1 ? 'item' : 'items'} used
            </span>
          )}
        </div>

        <div className="p-3 sm:p-4">
          {dailyIngredientUsage.length === 0 ? (
            <div className="py-5 text-center text-emerald-950/60 text-xs sm:text-sm font-medium">
              No ingredient usage recorded on {formattedSelectedDate}.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {dailyIngredientUsage.map(ing => (
                <div
                  key={ing.itemId}
                  className="p-3 rounded-xl border border-emerald-200/80 bg-white flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-xs sm:text-sm text-slate-900 block truncate">
                      {ing.name}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      In {ing.orderCount} {ing.orderCount === 1 ? 'bowl' : 'bowls'} • {ing.totalPortions}x servings
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-black text-xs sm:text-sm text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                      {Math.round(ing.totalQuantity)}{ing.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Clean Order History for the Selected Day */}
      <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 sm:px-5 border-b border-emerald-300/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-700" />
            <h4 className="font-bold text-sm text-slate-900">
              Order History — {formattedSelectedDate} ({ordersCompleted})
            </h4>
          </div>

          {selectedDayCancelledOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCancelledList(!showCancelledList)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-emerald-200 px-2.5 py-1 rounded-lg transition-colors"
            >
              {showCancelledList ? 'Hide Undone' : `Undone (${selectedDayCancelledOrders.length})`}
            </button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto p-3 sm:p-4">
          {selectedDayOrders.length === 0 ? (
            <div className="py-6 text-center text-emerald-950/60 text-sm font-medium">
              No completed orders recorded on {formattedSelectedDate}.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {selectedDayOrders.map(order => (
                <div
                  key={order.id}
                  className="p-3.5 rounded-2xl border border-emerald-200/80 bg-white hover:border-emerald-400 flex items-center justify-between text-xs transition-colors gap-3 shadow-2xs"
                >
                  {/* Order Details: Item/bowl summary, time, item count */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900 text-sm">
                        {order.bowlType === 'preset'
                          ? order.presetBowlName
                          : order.presetBowlName || 'Custom Salad Bowl'}
                      </span>
                      {order.customerTag && (
                        <span className="text-[11px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full font-semibold truncate max-w-[180px]">
                          {order.customerTag}
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>
                        {new Date(order.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span>•</span>
                      <span>
                        {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  </div>

                  {/* Amount, Payment Mode & Undo Action */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="font-black text-slate-900 text-sm block">
                        ₹{order.totalPrice}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        {order.paymentMethod}
                      </span>
                    </div>

                    {/* Immediate Undo Button */}
                    <button
                      type="button"
                      onClick={() => setUndoOrderTarget(order)}
                      className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1 transition-all active:scale-95 shadow-2xs"
                      title="Undo this order and restore stock"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                      <span>Undo</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Optional Cancelled / Undone Orders for the Selected Day */}
      {showCancelledList && selectedDayCancelledOrders.length > 0 && (
        <div className="bg-slate-50 rounded-2xl border border-slate-200/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-bold text-xs text-slate-600 uppercase tracking-wider">
              Undone / Cancelled Orders — {formattedSelectedDate} ({selectedDayCancelledOrders.length})
            </h5>
            <span className="text-[11px] text-slate-400">Stock restored to inventory</span>
          </div>

          <div className="divide-y divide-slate-200/60 bg-white rounded-xl border border-slate-200 overflow-hidden">
            {selectedDayCancelledOrders.map(order => (
              <div
                key={order.id}
                className="p-3 flex items-center justify-between text-xs opacity-70"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700 line-through">
                      {order.bowlType === 'preset'
                        ? order.presetBowlName
                        : 'Custom Salad Bowl'}
                    </span>
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                      Undone
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {order.customerTag ? `${order.customerTag} • ` : ''}
                    {order.notes ||
                      `Reversed on ${new Date(order.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`}
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-500 line-through">
                    ₹{order.totalPrice}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {order.paymentMethod}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Modal for Undoing an Order */}
      {undoOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div
            className="fixed inset-0"
            onClick={() => !isUndoing && setUndoOrderTarget(null)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-600">
                <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                </div>
                <h4 className="font-black text-slate-900 text-base">Undo Order?</h4>
              </div>
              <button
                type="button"
                onClick={() => !isUndoing && setUndoOrderTarget(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 text-xs space-y-1.5 border border-slate-100">
              <div className="flex justify-between font-bold text-slate-800">
                <span>{undoOrderTarget.presetBowlName || 'Custom Salad Bowl'}</span>
                <span className="font-black">₹{undoOrderTarget.totalPrice}</span>
              </div>
              {undoOrderTarget.customerTag && (
                <div className="text-slate-500">
                  Customer:{' '}
                  <span className="font-semibold text-slate-700">
                    {undoOrderTarget.customerTag}
                  </span>
                </div>
              )}
              <div className="text-slate-500">
                Items:{' '}
                <span className="font-semibold text-slate-700">
                  {undoOrderTarget.items.length} portions
                </span>{' '}
                • Payment:{' '}
                <span className="font-semibold text-slate-700">
                  {undoOrderTarget.paymentMethod}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This will{' '}
              <span className="font-bold text-emerald-800">
                automatically restore inventory stock
              </span>{' '}
              for all {undoOrderTarget.items.length} items and{' '}
              <span className="font-bold text-rose-700">
                deduct ₹{undoOrderTarget.totalPrice}
              </span>{' '}
              from sales metrics.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isUndoing}
                onClick={() => setUndoOrderTarget(null)}
                className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-xs rounded-xl transition-all"
              >
                Keep Order
              </button>

              <button
                type="button"
                disabled={isUndoing}
                onClick={handleConfirmUndo}
                className="flex-1 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isUndoing ? 'animate-spin' : ''}`} />
                <span>{isUndoing ? 'Undoing...' : 'Yes, Undo Order'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
