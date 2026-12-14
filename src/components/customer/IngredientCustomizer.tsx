import React, { useState, useRef, useEffect } from 'react';
import { MenuItem } from '../../types/menu';
import { Plus, Minus, Salad, Dumbbell, Carrot, Sparkles, Droplets, Ban, ChevronLeft, ChevronRight } from 'lucide-react';

export type UnifiedCustomerTab = 'all' | 'protein' | 'veggies' | 'dressing' | 'topping';

interface IngredientCustomizerProps {
  items: MenuItem[];
  selectedCounts: Map<string, number>;
  onAddItem: (item: MenuItem) => void;
  onDecreaseItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

export const IngredientCustomizer: React.FC<IngredientCustomizerProps> = ({
  items,
  selectedCounts,
  onAddItem,
  onDecreaseItem,
  onRemoveItem,
}) => {
  const [activeTab, setActiveTab] = useState<UnifiedCustomerTab>('all');
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScrollPosition = () => {
    if (tabsContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = tabsContainerRef.current;
      setCanScrollLeft(scrollLeft > 2);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
    }
  };

  useEffect(() => {
    checkScrollPosition();
    window.addEventListener('resize', checkScrollPosition);
    return () => window.removeEventListener('resize', checkScrollPosition);
  }, [items]);

  const handleScrollLeft = () => {
    if (tabsContainerRef.current) {
      tabsContainerRef.current.scrollBy({ left: -140, behavior: 'smooth' });
    }
  };

  const handleScrollRight = () => {
    if (tabsContainerRef.current) {
      tabsContainerRef.current.scrollBy({ left: 140, behavior: 'smooth' });
    }
  };

  const categories: { id: UnifiedCustomerTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All', icon: <Salad className="w-3.5 h-3.5" /> },
    { id: 'protein', label: 'Proteins', icon: <Dumbbell className="w-3.5 h-3.5" /> },
    { id: 'veggies', label: 'Fiber & Veggies', icon: <Carrot className="w-3.5 h-3.5" /> },
    { id: 'dressing', label: 'Dressings', icon: <Droplets className="w-3.5 h-3.5" /> },
    { id: 'topping', label: 'Toppings & Add-Ons', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const filteredItems = items.filter(item => {
    if (activeTab === 'all') return true;
    if (activeTab === 'protein') return item.category === 'protein';
    if (activeTab === 'veggies') return item.category === 'base' || item.category === 'veggie';
    if (activeTab === 'dressing') return item.category === 'dressing';
    if (activeTab === 'topping') return item.category === 'topping';
    return true;
  });

  return (
    <div className="space-y-2.5">
      {/* Compact Section Heading */}
      <div className="flex items-center justify-between px-1">
        <h3 className="font-black text-slate-900 text-base sm:text-lg tracking-tight">
          Customize Ingredients
        </h3>
        <span className="text-xs font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded-full border border-slate-200/80">
          {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* 2. Unified Category Filter Tabs (Scrollable on Mobile, Clean Wrap on Desktop) */}
      <div className="relative flex items-center gap-1">
        <button
          type="button"
          onClick={handleScrollLeft}
          disabled={!canScrollLeft}
          aria-label="Scroll tabs left"
          className={`md:hidden w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-all ${
            canScrollLeft
              ? 'bg-white border-slate-200 text-slate-700 shadow-xs hover:bg-slate-100 hover:text-emerald-700 active:scale-95'
              : 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-40'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={tabsContainerRef}
          onScroll={checkScrollPosition}
          className="flex items-center gap-1.5 overflow-x-auto md:flex-wrap md:overflow-visible pb-1 md:pb-0 scroll-smooth no-scrollbar flex-1"
        >
          {categories.map(cat => {
            const isActive = activeTab === cat.id;
            const count = items.filter(item => {
              if (cat.id === 'all') return true;
              if (cat.id === 'protein') return item.category === 'protein';
              if (cat.id === 'veggies') return item.category === 'base' || item.category === 'veggie';
              if (cat.id === 'dressing') return item.category === 'dressing';
              if (cat.id === 'topping') return item.category === 'topping';
              return true;
            }).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all shrink-0 ${
                  isActive
                    ? 'bg-emerald-950 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50'
                }`}
              >
                {cat.icon}
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-emerald-800 text-emerald-100' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleScrollRight}
          disabled={!canScrollRight}
          aria-label="Scroll tabs right"
          className={`md:hidden w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-all ${
            canScrollRight
              ? 'bg-white border-slate-200 text-slate-700 shadow-xs hover:bg-slate-100 hover:text-emerald-700 active:scale-95'
              : 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-40'
          }`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Responsive Grid: 2 Columns on Mobile, 3 Columns on Tablet & Desktop */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3.5 items-stretch">
        {filteredItems.map(item => {
          const qty = selectedCounts.get(item.id) || 0;
          const isSelected = qty > 0;
          const isSoldOut = Boolean(item.isSoldOut);

          const baseServing = item.servingSize > 0 ? item.servingSize : 50;
          const activeMultiplier = isSelected ? qty : 1;

          const currentGrams = isSelected ? Math.round(baseServing * qty) : baseServing;
          const currentPrice = isSelected ? Math.round(item.price * qty) : item.price;
          const currentProtein = Number((item.protein * activeMultiplier).toFixed(1));
          const currentFiber = Number((item.fiber * activeMultiplier).toFixed(1));
          const currentKcal = Math.round(item.kcal * activeMultiplier);

          return (
            <div
              key={item.id}
              className={`h-full flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 transition-all select-none relative overflow-hidden ${
                isSelected
                  ? 'bg-emerald-50/90 border-emerald-500 shadow-xs'
                  : isSoldOut
                  ? 'bg-slate-50 border-slate-200 opacity-60'
                  : 'bg-white border-slate-200/90 hover:border-slate-300'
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

              {/* Top: Name & Weight Row, Highlights, and Single-Line Macros */}
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-1.5">
                  <h4
                    className={`font-black text-xs sm:text-sm leading-snug break-words ${
                      isSoldOut ? 'text-slate-500' : 'text-slate-900'
                    }`}
                  >
                    {item.name}
                  </h4>
                  <span
                    className={`text-[11px] font-bold shrink-0 ${
                      isSelected ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {currentGrams}{item.unit}
                    {isSelected && qty > 1 && (
                      <span className="text-[10px] text-emerald-700 font-bold ml-0.5">({qty}x)</span>
                    )}
                  </span>
                </div>

                {/* Highlight Tag & Sold Out Badge */}
                {(item.highlight || isSoldOut) && (
                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                    {item.highlight && !isSoldOut && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 leading-tight">
                        {item.highlight}
                      </span>
                    )}
                    {isSoldOut && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded-md border border-rose-200">
                        <Ban className="w-2.5 h-2.5 text-rose-600" />
                        <span>Sold Out</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Single-Line Macros (Protein | Fiber | kcal) */}
                <div className="mt-2.5 pt-1.5 border-t border-slate-100/90">
                  <div className="text-[10px] sm:text-[11px] font-semibold tabular-nums text-slate-600 flex items-center justify-between gap-1 whitespace-nowrap overflow-hidden leading-tight">
                    <span className="text-emerald-700 font-bold">{currentProtein}g P</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-amber-700 font-bold">{currentFiber}g F</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-600 font-semibold">{currentKcal} kcal</span>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Explicit Customer Action (+ Add or - qty +) and Price (₹) - Fixed Exact Height to Eliminate Layout Shifts */}
              <div className="relative z-10 mt-auto pt-2 border-t border-slate-100/90 flex items-center justify-between gap-2 h-10">
                {isSelected ? (
                  <div className="flex items-center justify-between h-8 bg-white border border-emerald-400 rounded-xl p-0.5 shadow-2xs w-24 sm:w-28 transition-all">
                    {/* Decrease button */}
                    <button
                      type="button"
                      onClick={() => onDecreaseItem(item.id)}
                      className="h-full w-7 flex items-center justify-center rounded-lg bg-slate-50 hover:bg-slate-200 text-slate-700 active:scale-90 font-bold transition-transform"
                      title="Decrease"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    {/* Quantity portion indicator */}
                    <span className="flex-1 text-center font-black text-xs text-emerald-800 select-none">
                      {qty}
                    </span>

                    {/* Increase button */}
                    <button
                      type="button"
                      onClick={() => onAddItem(item)}
                      disabled={isSoldOut}
                      className="h-full w-7 flex items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all active:scale-90 shadow-2xs"
                      title="Increase"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddItem(item)}
                    disabled={isSoldOut}
                    className={`h-8 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1 transition-all active:scale-95 shadow-2xs border ${
                      isSoldOut
                        ? 'bg-slate-200 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                        : 'bg-emerald-600 border-emerald-600 hover:bg-emerald-700 hover:border-emerald-700 text-white'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                )}

                {/* Price placed at Bottom-Right */}
                <span className="font-extrabold text-slate-900 text-xs sm:text-sm tracking-[-0.02em] tabular-nums shrink-0">
                  ₹{currentPrice}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
