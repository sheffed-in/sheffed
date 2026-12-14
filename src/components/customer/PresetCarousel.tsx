import React, { useMemo } from 'react';
import { MenuItem, PresetBowl } from '../../types/menu';
import { calculatePresetTotals } from '../../services/macroCalculator';
import { Check, Utensils } from 'lucide-react';

interface PresetCarouselProps {
  presets: PresetBowl[];
  menuItems: MenuItem[];
  selectedPresetIds: string[];
  onTogglePreset: (preset: PresetBowl) => void;
}

export const PresetCarousel: React.FC<PresetCarouselProps> = ({
  presets,
  menuItems,
  selectedPresetIds,
  onTogglePreset,
}) => {
  const menuItemsMap = useMemo(() => new Map(menuItems.map(m => [m.id, m])), [menuItems]);

  return (
    <div className="space-y-2.5">
      {/* Compact Section Heading */}
      <div className="flex items-center justify-between px-1">
        <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
          Preset Bowls
        </h3>
        {selectedPresetIds.length > 0 && (
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            {selectedPresetIds.length} selected
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
        {presets.map(preset => {
          const isSelected = selectedPresetIds.includes(preset.id);
          const dynamicTotals = calculatePresetTotals(preset, menuItemsMap);
          const hasSoldOutItem = preset.ingredients.some(ing => menuItemsMap.get(ing.itemId)?.isSoldOut);

          // Get human readable ingredient names
          const ingredientNames = preset.ingredients
            .map(ing => menuItemsMap.get(ing.itemId)?.name)
            .filter(Boolean)
            .join(', ');

          return (
            <div
              key={preset.id}
              onClick={() => onTogglePreset(preset)}
              className={`p-4 rounded-3xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${
                isSelected
                  ? 'bg-emerald-950 text-white border-emerald-500 shadow-md ring-2 ring-emerald-500/40'
                  : 'bg-white border-slate-200/90 hover:border-emerald-300 text-slate-800 shadow-xs'
              }`}
            >
              <div className="space-y-2.5">
                {/* Header: Name, Tagline & Checkmark */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className={`text-base font-bold tracking-[-0.015em] leading-snug ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                      {preset.name}
                    </h4>
                    {/* Compact tagline directly below name */}
                    <p className={`text-[11px] sm:text-xs font-semibold mt-0.5 leading-tight ${isSelected ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      {preset.tagline}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>

                {/* 50/50 Split: Ingredients List on Left (~50%), Image + Macros + Price on Right (~50%) */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 items-start pt-0.5">
                  <div className="flex flex-col justify-between h-full min-w-0 pr-1">
                    <p className={`text-xs leading-relaxed ${isSelected ? 'text-emerald-100/90' : 'text-slate-600'}`}>
                      <strong className={`block mb-1 font-bold ${isSelected ? 'text-emerald-200' : 'text-slate-800'}`}>Ingredients:</strong>
                      {ingredientNames || preset.description}
                    </p>
                    {hasSoldOutItem && (
                      <span className="inline-block text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 mt-2">
                        ⚠️ Contains sold out item
                      </span>
                    )}
                  </div>

                  {/* Right Column: Bowl Image Slot + Macros & Price Underneath */}
                  <div className="flex flex-col items-center min-w-0">
                    <div className={`w-full h-24 sm:h-28 lg:h-32 rounded-2xl overflow-hidden border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-emerald-500/60 shadow-md ring-1 ring-emerald-400/40 bg-emerald-900/50'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}>
                      {preset.imageUrl ? (
                        <img
                          src={preset.imageUrl}
                          alt={preset.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center p-2 text-slate-400">
                          <Utensils className={`w-6 h-6 mb-1 ${isSelected ? 'text-emerald-400/60' : 'text-slate-300'}`} />
                          <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-300/70' : 'text-slate-400'}`}>Preset Bowl</span>
                        </div>
                      )}
                    </div>

                    {/* Directly below image slot: Protein | Fiber | kcal */}
                    <div className={`w-full mt-2 text-center text-[10px] sm:text-[11px] font-semibold tabular-nums flex items-center justify-center gap-1 flex-wrap ${
                      isSelected ? 'text-emerald-200' : 'text-slate-600'
                    }`}>
                      <span className={isSelected ? 'text-emerald-300 font-bold' : 'text-emerald-700 font-bold'}>
                        {dynamicTotals.totalProtein}g P
                      </span>
                      <span className={isSelected ? 'text-emerald-600' : 'text-slate-300'}>|</span>
                      <span className={isSelected ? 'text-emerald-300 font-bold' : 'text-amber-700 font-bold'}>
                        {dynamicTotals.totalFiber}g F
                      </span>
                      <span className={isSelected ? 'text-emerald-600' : 'text-slate-300'}>|</span>
                      <span className={isSelected ? 'text-emerald-100' : 'text-slate-700'}>
                        {dynamicTotals.totalKcal} kcal
                      </span>
                    </div>

                    {/* Directly below macros: Price (₹) */}
                    <div className={`w-full mt-1 text-center text-lg sm:text-xl font-extrabold tracking-[-0.02em] tabular-nums ${
                      isSelected ? 'text-emerald-300' : 'text-slate-900'
                    }`}>
                      ₹{dynamicTotals.totalPrice}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
