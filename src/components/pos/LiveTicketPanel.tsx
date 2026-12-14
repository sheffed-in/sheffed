import React from 'react';
import { OrderBowlItem, PaymentMethod } from '../../types/order';
import { MenuItem } from '../../types/menu';
import { CalculatedTotals } from '../../services/macroCalculator';
import { Trash2, Zap, Banknote, ClipboardCheck, ArrowRight, Plus, Minus, Ban, X } from 'lucide-react';

interface LiveTicketPanelProps {
  bowlTitle: string;
  basePresetName?: string;
  isCustomized?: boolean;
  items: OrderBowlItem[];
  totals: CalculatedTotals;
  customerTag: string;
  paymentMethod: PaymentMethod;
  lastCompletedOrderTitle?: string;
  isUndoAvailable?: boolean;
  menuItemsMap?: Map<string, MenuItem>;
  onCustomerTagChange: (tag: string) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onIncreaseItem: (itemId: string) => void;
  onDecreaseItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onClearBowl: () => void;
  onCompleteOrder: () => void;
  onUndoLastOrder?: () => void;
  onClose?: () => void;
}

export const LiveTicketPanel: React.FC<LiveTicketPanelProps> = ({
  bowlTitle,
  basePresetName,
  isCustomized,
  items,
  totals,
  customerTag,
  paymentMethod,
  lastCompletedOrderTitle,
  isUndoAvailable,
  menuItemsMap,
  onCustomerTagChange,
  onPaymentMethodChange,
  onIncreaseItem,
  onDecreaseItem,
  onRemoveItem,
  onClearBowl,
  onCompleteOrder,
  onUndoLastOrder,
  onClose,
}) => {
  const hasItems = items.length > 0;

  return (
    <div className="flex flex-col h-full min-h-0 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      {/* 1. Compact Header */}
      <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-1.5 truncate">
            <span>🥗</span>
            <span className="truncate max-w-[180px] sm:max-w-xs">{bowlTitle}</span>
          </h3>
          {isCustomized && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
              Customized
            </span>
          )}
          {customerTag && customerTag.trim() && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0 truncate max-w-[160px]">
              👤 {customerTag}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasItems && (
            <button
              type="button"
              onClick={onClearBowl}
              className="flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              title="Close"
              aria-label="Close order review"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Streamlined Items List - Clean & Fast Assembly Sheet */}
      <div className="flex-1 min-h-[140px] overflow-y-auto p-2.5 sm:p-3 space-y-1">
        {!hasItems ? (
          <div className="h-44 flex flex-col items-center justify-center text-center text-slate-400">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-2 text-2xl">
              🥣
            </div>
            <p className="text-sm font-medium text-slate-600">Bowl is empty</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap a preset or pick ingredients on the left
            </p>
          </div>
        ) : (
          items.map(item => {
            const baseServing = item.servingSize && item.servingSize > 0 ? item.servingSize : 50;
            const hasCustomScale = typeof item.customGrams === 'number' && item.customGrams > 0;
            const portionGrams = hasCustomScale ? item.customGrams! : Math.round(baseServing * item.qty);
            const isItemSoldOut = Boolean(menuItemsMap?.get(item.itemId)?.isSoldOut);

            return (
              <div
                key={item.itemId}
                className={`flex items-center justify-between p-2 rounded-xl border transition-colors ${
                  isItemSoldOut
                    ? 'bg-rose-50/70 border-rose-200'
                    : 'bg-slate-50/90 hover:bg-slate-100/90 border-slate-200/70'
                }`}
              >
                {/* Left: Ingredient Name & Weight / Multiplier */}
                <div className="min-w-0 pr-2 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-xs sm:text-sm leading-snug break-words">
                      {item.name}
                    </span>
                    <span className="font-black text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded shrink-0">
                      {portionGrams}g
                      {hasCustomScale ? (
                        <span className="text-[10px] text-emerald-700 font-semibold ml-0.5">(scaled)</span>
                      ) : item.qty > 1 ? (
                        <span className="text-[10px] text-emerald-700 font-semibold ml-0.5">({item.qty}x)</span>
                      ) : null}
                    </span>
                    {isItemSoldOut && (
                      <span className="flex items-center gap-0.5 text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded shrink-0">
                        <Ban className="w-2.5 h-2.5" />
                        Sold Out
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Crisp - / qty / + controls (no redundant '×' button) */}
                <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs shrink-0">
                  <button
                    type="button"
                    onClick={() => onDecreaseItem(item.itemId)}
                    className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-slate-100 text-slate-600 active:scale-90 font-bold transition-transform"
                    title={item.qty === 1 ? 'Remove item' : 'Decrease quantity'}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-5 text-center font-black text-xs text-slate-800 select-none">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onIncreaseItem(item.itemId)}
                    disabled={isItemSoldOut}
                    className={`w-6 h-6 flex items-center justify-center rounded-md text-slate-600 active:scale-90 font-bold transition-transform ${
                      isItemSoldOut
                        ? 'text-slate-300 cursor-not-allowed'
                        : 'hover:bg-slate-100'
                    }`}
                    title={isItemSoldOut ? 'Cannot add more: Sold Out' : 'Increase quantity'}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 3. Clean, Light-Surface Billing Section with Consistent Pipes (|) */}
      <div className="p-3 sm:p-3.5 bg-slate-50/90 border-t border-slate-200 space-y-2.5">
        {/* Single-Strip Summary with Consistent Pipe (|) Separators */}
        <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums text-slate-700 py-1.5 px-3 bg-white rounded-xl border border-slate-200/90 shadow-2xs flex-wrap gap-1">
          <span className="text-slate-800 font-bold">~{totals.totalWeightGrams}g Bowl</span>
          <span className="text-slate-300 font-medium">|</span>
          <span className="text-emerald-700 font-bold">{totals.totalProtein}g Protein</span>
          <span className="text-slate-300 font-medium">|</span>
          <span className="text-amber-700 font-bold">{totals.totalFiber}g Fiber</span>
          <span className="text-slate-300 font-medium">|</span>
          <span className="text-slate-700 font-bold">{totals.totalKcal} kcal</span>
        </div>

        {/* Payment Mode Row (Cleanly Aligned with Bottom Button) */}
        <div className="flex items-center gap-2 w-full">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0">
            Pay:
          </span>
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            <button
              type="button"
              onClick={() => onPaymentMethodChange('UPI')}
              className={`py-1.5 px-2 text-center text-xs rounded-xl flex items-center justify-center gap-1 transition-all border ${
                paymentMethod === 'UPI'
                  ? 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>UPI</span>
            </button>
            <button
              type="button"
              onClick={() => onPaymentMethodChange('Cash')}
              className={`py-1.5 px-2 text-center text-xs rounded-xl flex items-center justify-center gap-1 transition-all border ${
                paymentMethod === 'Cash'
                  ? 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Banknote className="w-3.5 h-3.5" />
              <span>Cash</span>
            </button>
            <button
              type="button"
              onClick={() => onPaymentMethodChange('Prepaid Pre-Order')}
              className={`py-1.5 px-2 text-center text-xs rounded-xl flex items-center justify-center gap-1 transition-all border ${
                paymentMethod === 'Prepaid Pre-Order'
                  ? 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Prepaid</span>
            </button>
          </div>
        </div>

        {/* Deduct & Bill Button - Aligned along same left boundary */}
        <button
          type="button"
          disabled={!hasItems}
          onClick={onCompleteOrder}
          className="w-full py-2.5 px-3.5 bg-emerald-600 hover:bg-emerald-500 active:scale-98 disabled:opacity-40 disabled:pointer-events-none text-white font-black rounded-xl shadow-sm flex items-center justify-between transition-all"
        >
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold tracking-[-0.02em] tabular-nums text-white">₹{totals.totalPrice}</span>
            <span className="text-xs font-semibold text-emerald-100">
              • {paymentMethod === 'Prepaid Pre-Order' ? 'Prepaid' : paymentMethod}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-emerald-950/40 text-white px-3 py-1.5 rounded-lg text-xs font-bold border border-white/20">
            <span>Deduct & Bill</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    </div>
  );
};
