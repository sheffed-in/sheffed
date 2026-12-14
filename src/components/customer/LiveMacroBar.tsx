import React from 'react';
import { CalculatedTotals } from '../../services/macroCalculator';
import { WhatsAppIcon } from '../common/WhatsAppIcon';

interface LiveMacroBarProps {
  totals: CalculatedTotals;
  itemCount: number;
  onOpenCheckout: () => void;
}

export const LiveMacroBar: React.FC<LiveMacroBarProps> = ({
  totals,
  itemCount,
  onOpenCheckout,
}) => {
  const hasItems = itemCount > 0;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 p-2.5 sm:p-3 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-2xl">
      <div className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto flex items-center justify-between gap-3 sm:gap-4">
        {/* Left Summary Block with Generous Breathing Room */}
        <div className="min-w-0 flex-1">
          {/* Row 1: Total Price + Item Count + Bowl Weight */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] tabular-nums text-slate-900 leading-none">
              ₹{totals.totalPrice}
            </span>
            {hasItems && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                <span>•</span>
                <span>{totals.totalWeightGrams}g bowl</span>
              </div>
            )}
          </div>

          {/* Row 2: Highly Prominent & Legible Protein | Fiber | kcal */}
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold tabular-nums flex-wrap leading-tight mt-1.5">
            <span className="text-emerald-700">
              {totals.totalProtein}g Protein
            </span>
            <span className="text-slate-300 font-normal">|</span>
            <span className="text-amber-700">
              {totals.totalFiber}g Fiber
            </span>
            <span className="text-slate-300 font-normal">|</span>
            <span className="text-slate-800">
              {totals.totalKcal} kcal
            </span>
          </div>
        </div>

        {/* WhatsApp Order Button: Generous Tap Target + Two Lines (Order on / WhatsApp) + Official SVG Logo */}
        <button
          type="button"
          disabled={!hasItems}
          onClick={onOpenCheckout}
          className="py-2.5 px-3.5 sm:py-3 sm:px-5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white rounded-2xl shadow-md flex items-center gap-2 transition-all shrink-0 border border-emerald-500 min-h-[46px]"
        >
          <WhatsAppIcon className="w-5 h-5 text-white shrink-0" />
          <div className="flex flex-col text-left leading-tight">
            <span className="text-[10px] sm:text-[11px] font-bold text-emerald-100">Order on</span>
            <span className="text-xs sm:text-sm font-black text-white">WhatsApp</span>
          </div>
        </button>
      </div>
    </div>
  );
};
