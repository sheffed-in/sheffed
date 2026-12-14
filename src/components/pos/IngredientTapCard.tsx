import React from 'react';
import { MenuItem } from '../../types/menu';
import { Ban, AlertTriangle, Trash2 } from 'lucide-react';

interface IngredientTapCardProps {
  item: MenuItem;
  qty: number;
  customGrams?: number;
  currentStock?: number;
  onAdd: (item: MenuItem) => void;
  onDecrease: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onOpenScale?: (item: MenuItem) => void;
}

export const IngredientTapCard: React.FC<IngredientTapCardProps> = ({
  item,
  qty,
  customGrams,
  currentStock,
  onAdd,
  onDecrease: _onDecrease,
  onRemove,
}) => {
  const isSelected = qty > 0;
  const isExplicitSoldOut = Boolean(item.isSoldOut);
  const isStockEmpty = currentStock !== undefined && currentStock <= 0;
  const isSoldOut = isExplicitSoldOut || isStockEmpty;
  const isLowStock = !isSoldOut && currentStock !== undefined && currentStock <= 300;

  // Portion and nutrition calculations
  const baseServing = item.servingSize > 0 ? item.servingSize : 50;
  const hasCustomScale = typeof customGrams === 'number' && customGrams > 0;
  const activeMultiplier = isSelected ? (hasCustomScale ? customGrams! / baseServing : qty) : 1;

  const currentPrice = isSelected
    ? hasCustomScale
      ? Math.round(item.price * activeMultiplier)
      : Math.round(item.price * qty)
    : item.price;

  const currentProtein = Number((item.protein * activeMultiplier).toFixed(1));
  const currentFiber = Number((item.fiber * activeMultiplier).toFixed(1));
  const currentKcal = Math.round(item.kcal * activeMultiplier);

  // Counter POS: Tap anywhere on card to increase quantity by 1
  const handleCardClick = () => {
    if (isSoldOut) return;
    onAdd(item);
  };

  // Dedicated trash click resets item back to 0 with e.stopPropagation()
  const handleTrashClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (qty > 0) {
      onRemove(item.id);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className={`h-full flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 transition-all select-none relative overflow-hidden cursor-pointer active:scale-[0.98] ${
        isSelected
          ? 'bg-emerald-50 border-emerald-500 shadow-xs'
          : isSoldOut
          ? 'bg-white/80 border-slate-200 opacity-65 cursor-not-allowed'
          : 'bg-white border-emerald-200/80 hover:border-emerald-400 hover:shadow-xs'
      }`}
    >
      {/* Clear, Recognizable Ingredient Photo Framing (Unblurred, Unclipped with Gentle Scrim Behind Text) */}
      {item.imageUrl && (
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none flex items-center justify-center p-1.5">
          <img
            src={item.imageUrl}
            alt=""
            className="w-full h-full object-contain object-center opacity-60 rounded-xl"
          />
          <div
            className={`absolute inset-0 ${
              isSelected
                ? 'bg-gradient-to-b from-emerald-50/88 via-emerald-50/35 to-emerald-50/90'
                : 'bg-gradient-to-b from-white/88 via-white/30 to-white/90'
            }`}
          />
        </div>
      )}

      {/* Top: Name & Base Serving Size, Highlights, and Single-Line Macros */}
      <div className="relative z-10">
        <div className="flex items-start justify-between gap-1.5">
          <span
            className={`font-black text-xs sm:text-sm leading-snug break-words ${
              isSoldOut ? 'text-slate-500' : 'text-slate-900'
            }`}
          >
            {item.name}
          </span>
          <span className="text-[11px] font-semibold text-slate-400 shrink-0">
            {item.servingSizeDisplay || `${baseServing}${item.unit}`}
          </span>
        </div>

        {/* Highlight Tag & Stock Alerts */}
        {(item.highlight || isSoldOut || isLowStock) && (
          <div className="flex items-center gap-1.5 flex-wrap mt-1">
            {item.highlight && !isSoldOut && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 leading-tight">
                {item.highlight}
              </span>
            )}
            {isSoldOut ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded-md border border-rose-200">
                <Ban className="w-2.5 h-2.5 text-rose-600" />
                <span>Sold Out</span>
              </span>
            ) : isLowStock ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200">
                <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                <span>Low: {currentStock}{item.unit}</span>
              </span>
            ) : null}
          </div>
        )}

        {/* Single-Line Macros (Protein | Fiber | kcal) */}
        <div className="mt-2 pt-1.5 border-t border-slate-100/90">
          <div className="text-[10px] sm:text-[11px] font-semibold tabular-nums text-slate-600 flex items-center justify-between gap-1 whitespace-nowrap overflow-hidden leading-tight">
            <span className="text-emerald-700 font-bold">{currentProtein}g P</span>
            <span className="text-slate-300">|</span>
            <span className="text-amber-700 font-bold">{currentFiber}g F</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600 font-semibold">{currentKcal} kcal</span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Fixed Height (h-10) with Fixed 3-Part Layout */}
      <div className="relative z-10 mt-auto pt-2 border-t border-slate-100/90 flex items-center justify-between gap-1.5 h-10">
        {/* 1. Bottom-left: Quantity count (0, 1, 2, 3...) */}
        <div className="w-10 flex items-center justify-start shrink-0">
          <span
            className={`text-xs sm:text-sm font-bold tabular-nums px-2 py-0.5 rounded-lg min-w-[26px] text-center transition-colors ${
              isSelected
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            {qty}
          </span>
        </div>

        {/* 2. Middle: Price (₹) in a slightly larger font size for quick scanning */}
        <div className="flex-1 flex items-center justify-center px-1">
          <span className="font-extrabold text-slate-900 text-base sm:text-lg tracking-[-0.02em] tabular-nums">
            ₹{currentPrice}
          </span>
        </div>

        {/* 3. Bottom-right: Dustbin (trash) icon always present in fixed position */}
        <div className="w-10 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={handleTrashClick}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
              isSelected
                ? 'text-rose-500 hover:text-rose-700 hover:bg-rose-50 active:scale-90 cursor-pointer'
                : 'text-slate-300 opacity-30 cursor-default'
            }`}
            title={isSelected ? `Reset ${item.name} to 0` : undefined}
            aria-label={isSelected ? `Remove ${item.name}` : undefined}
          >
            <Trash2 className="w-4 h-4 stroke-[2]" />
          </button>
        </div>
      </div>
    </div>
  );
};
