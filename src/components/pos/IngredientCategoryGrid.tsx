import React, { useState, useRef, useEffect } from 'react';
import { MenuItem } from '../../types/menu';
import { InventoryItem } from '../../types/inventory';
import { IngredientTapCard } from './IngredientTapCard';
import { Salad, Dumbbell, Carrot, Sparkles, Droplets, ChevronLeft, ChevronRight } from 'lucide-react';

export type UnifiedCategoryTab = 'all' | 'protein' | 'veggies' | 'dressing' | 'topping';

interface IngredientCategoryGridProps {
  items: MenuItem[];
  selectedItemQuantities: Map<string, number>;
  selectedItemCustomGrams: Map<string, number>;
  inventoryMap: Map<string, InventoryItem>;
  onAddItem: (item: MenuItem) => void;
  onDecreaseItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onOpenScale: (item: MenuItem) => void;
}

export const IngredientCategoryGrid: React.FC<IngredientCategoryGridProps> = ({
  items,
  selectedItemQuantities,
  selectedItemCustomGrams,
  inventoryMap,
  onAddItem,
  onDecreaseItem,
  onRemoveItem,
  onOpenScale,
}) => {
  const [activeCategory, setActiveCategory] = useState<UnifiedCategoryTab>('all');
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

  const categories: { id: UnifiedCategoryTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All', icon: <Salad className="w-3.5 h-3.5" /> },
    { id: 'protein', label: 'Proteins', icon: <Dumbbell className="w-3.5 h-3.5" /> },
    { id: 'veggies', label: 'Fiber & Veggies', icon: <Carrot className="w-3.5 h-3.5" /> },
    { id: 'dressing', label: 'Dressings', icon: <Droplets className="w-3.5 h-3.5" /> },
    { id: 'topping', label: 'Toppings & Add-Ons', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const filteredItems = items.filter(item => {
    if (activeCategory === 'all') return true;
    if (activeCategory === 'protein') return item.category === 'protein';
    if (activeCategory === 'veggies') return item.category === 'base' || item.category === 'veggie';
    if (activeCategory === 'dressing') return item.category === 'dressing';
    if (activeCategory === 'topping') return item.category === 'topping';
    return true;
  });

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-3.5 sm:p-5 shadow-xs space-y-3">
      {/* Compact Section Heading + Category Filter Bar directly above Grid */}
      <div className="space-y-2.5 pb-1">
        <div className="flex items-center justify-between pb-2 border-b border-emerald-300/60">
          <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
            Ingredients
          </h3>
          <span className="text-xs font-bold text-emerald-800 bg-white px-2.5 py-0.5 rounded-full border border-emerald-200">
            {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {/* Category Pills: Scrollable on Mobile, Clean Wrap on Desktop */}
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
              const isActive = activeCategory === cat.id;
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
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all shrink-0 border ${
                    isActive
                      ? 'bg-emerald-950 text-white border-emerald-950 shadow-xs'
                      : 'bg-white text-slate-600 border-emerald-200/80 hover:bg-emerald-50 hover:border-emerald-300'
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
      </div>

      {/* Responsive Grid: 2 Cols Mobile, 3 Cols Tablet, 4 Cols Desktop */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch">
        {filteredItems.map(item => {
          const qty = selectedItemQuantities.get(item.id) || 0;
          const customGrams = selectedItemCustomGrams.get(item.id);
          const inv = inventoryMap.get(item.id);

          return (
            <IngredientTapCard
              key={item.id}
              item={item}
              qty={qty}
              customGrams={customGrams}
              currentStock={inv?.currentStock}
              onAdd={onAddItem}
              onDecrease={onDecreaseItem}
              onRemove={onRemoveItem}
              onOpenScale={onOpenScale}
            />
          );
        })}
      </div>
    </div>
  );
};
