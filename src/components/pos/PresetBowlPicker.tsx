import React, { useMemo } from 'react';
import { MenuItem, PresetBowl } from '../../types/menu';
import { calculatePresetTotals } from '../../services/macroCalculator';
import { Check, Utensils } from 'lucide-react';

interface PresetBowlPickerProps {
  presets: PresetBowl[];
  menuItems: MenuItem[];
  selectedPresetIds: string[];
  onTogglePreset: (preset: PresetBowl) => void;
}

export const PresetBowlPicker: React.FC<PresetBowlPickerProps> = ({
  presets,
  menuItems,
  selectedPresetIds,
  onTogglePreset,
}) => {
  const menuItemsMap = useMemo(() => new Map(menuItems.map(m => [m.id, m])), [menuItems]);

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-3.5 sm:p-5 shadow-xs space-y-3">
      {/* Compact Section Heading */}
      <div className="flex items-center justify-between pb-2 border-b border-emerald-300/60">
        <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
          Preset Bowls
        </h3>
        {selectedPresetIds.length > 0 && (
          <span className="text-xs font-bold text-emerald-800 bg-white px-2.5 py-0.5 rounded-full border border-emerald-300">
            {selectedPresetIds.length} selected
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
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
              className={`p-3 sm:p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer active:scale-98 relative flex flex-col justify-between ${
                isSelected
                  ? 'bg-emerald-950 text-white border-emerald-500 shadow-md ring-2 ring-emerald-500/40'
                  : 'bg-white border-emerald-200/80 text-slate-800 hover:border-emerald-400 hover:shadow-xs'
              }`}
            >
              <div className="space-y-1.5">
                {/* Header: Name, Tagline & Checkmark */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h5 className={`text-sm font-bold tracking-[-0.015em] leading-snug ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                      {preset.name}
                    </h5>
                    <p className={`text-[11px] font-semibold leading-tight ${isSelected ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      {preset.tagline}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>

                {/* Compact 50/50 Split: Ingredients on Left, Image + Macros + Price on Right */}
                <div className="grid grid-cols-2 gap-2.5 items-start pt-0.5">
                  <div className="flex flex-col justify-between h-full min-w-0 pr-0.5">
                    <p className={`text-[11px] leading-snug ${isSelected ? 'text-emerald-100/90' : 'text-slate-600'}`}>
                      <strong className={`block mb-0.5 font-bold ${isSelected ? 'text-emerald-200' : 'text-slate-800'}`}>Ingredients:</strong>
                      {ingredientNames || preset.description}
                    </p>
                    {hasSoldOutItem && (
                      <span className="inline-block text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 mt-1.5">
                        ⚠️ Sold out item
                      </span>
                    )}
                  </div>

                  {/* Right Column: Compact Bowl Image Slot + Macros & Price Underneath */}
                  <div className="flex flex-col items-center min-w-0">
                    <div className={`w-full h-20 sm:h-24 rounded-xl overflow-hidden border flex items-center justify-center shrink-0 ${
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
                        <div className="flex flex-col items-center justify-center text-center p-1.5 text-slate-400">
                          <Utensils className={`w-5 h-5 mb-0.5 ${isSelected ? 'text-emerald-400/60' : 'text-slate-300'}`} />
                          <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-300/70' : 'text-slate-400'}`}>Preset Bowl</span>
                        </div>
                      )}
                    </div>

                    {/* Directly below image slot: Protein | Fiber | kcal */}
                    <div className={`w-full mt-1.5 text-center text-[10px] font-semibold tabular-nums flex items-center justify-center gap-1 flex-wrap ${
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
                    <div className={`w-full mt-0.5 text-center text-base sm:text-lg font-extrabold tracking-[-0.02em] tabular-nums ${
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
