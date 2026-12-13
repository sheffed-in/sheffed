import React, { useState, useMemo, useEffect } from 'react';
import { MenuItem, PresetBowl } from '../../types/menu';
import { calculatePresetTotals } from '../../services/macroCalculator';
import { X, Check, ArrowRight } from 'lucide-react';

export interface MultiBowlAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: MenuItem | null;
  selectedPresets: PresetBowl[];
  menuItemsMap: Map<string, MenuItem>;
  bowlCustomizations?: Map<string, string[]>;
  onConfirmAdd: (targetPresetId: string, item: MenuItem) => void;
}

export const MultiBowlAddModal: React.FC<MultiBowlAddModalProps> = ({
  isOpen,
  onClose,
  item,
  selectedPresets,
  menuItemsMap,
  bowlCustomizations,
  onConfirmAdd,
}) => {
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    selectedPresets[0]?.id || ''
  );

  // Sync default selection when modal opens or presets change
  useEffect(() => {
    if (selectedPresets.length > 0 && !selectedPresets.some(p => p.id === selectedTargetId)) {
      setSelectedTargetId(selectedPresets[0].id);
    }
  }, [selectedPresets, selectedTargetId, isOpen]);

  // Compute current bowl totals (base + existing additions for each bowl)
  const bowlDataMap = useMemo(() => {
    const map = new Map<string, { currentPrice: number; currentProtein: number; currentFiber: number; currentKcal: number }>();

    for (const preset of selectedPresets) {
      const base = calculatePresetTotals(preset, menuItemsMap);
      let p = base.totalPrice;
      let prot = base.totalProtein;
      let fib = base.totalFiber;
      let kc = base.totalKcal;

      // Add existing additions if any
      const existingAdds = bowlCustomizations?.get(preset.id) || [];
      for (const addedName of existingAdds) {
        for (const mi of menuItemsMap.values()) {
          if (mi.name === addedName) {
            p += mi.price;
            prot += mi.protein;
            fib += mi.fiber;
            kc += mi.kcal;
            break;
          }
        }
      }

      map.set(preset.id, {
        currentPrice: p,
        currentProtein: Number(prot.toFixed(1)),
        currentFiber: Number(fib.toFixed(1)),
        currentKcal: kc,
      });
    }

    return map;
  }, [selectedPresets, menuItemsMap, bowlCustomizations]);

  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* 1. Header Row: Add <Ingredient Name> & Close button */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-white">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
              Add {item.name}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-all shrink-0 active:scale-90"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 2. Ingredient Nutrition & Price Summary Row */}
          <div className="flex items-center justify-between pt-1 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap font-bold text-slate-600">
              <span className="text-slate-500 font-medium">
                {item.servingSizeDisplay || `${item.servingSize}${item.unit}`}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-emerald-700 font-extrabold">{item.protein}g Protein</span>
              <span className="text-slate-300">|</span>
              <span className="text-amber-700 font-extrabold">{item.fiber}g Fiber</span>
              <span className="text-slate-300">|</span>
              <span className="text-slate-700 font-bold">{item.kcal} kcal</span>
            </div>

            <div className="text-base sm:text-lg font-black text-slate-900 shrink-0">
              ₹{item.price}
            </div>
          </div>
        </div>

        {/* 3. Target Bowl Selection (Only Selected Presets) */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 bg-slate-50/50">
          <p className="text-xs font-black text-slate-700 uppercase tracking-wider">
            Select Target Bowl
          </p>

          {selectedPresets.map(preset => {
            const isTarget = selectedTargetId === preset.id;
            const currentData = bowlDataMap.get(preset.id) || { currentPrice: 0, currentProtein: 0, currentFiber: 0, currentKcal: 0 };

            const updatedPrice = currentData.currentPrice + item.price;
            const updatedProtein = Number((currentData.currentProtein + item.protein).toFixed(1));
            const updatedFiber = Number((currentData.currentFiber + item.fiber).toFixed(1));
            const updatedKcal = currentData.currentKcal + item.kcal;

            return (
              <div
                key={preset.id}
                onClick={() => setSelectedTargetId(preset.id)}
                className={`p-3.5 sm:p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                  isTarget
                    ? 'border-emerald-600 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <h4 className="font-black text-sm sm:text-base text-slate-900 flex items-center gap-1.5">
                      <span>🥣</span>
                      <span className="truncate">{preset.name}</span>
                    </h4>
                    <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                      {preset.tagline}
                    </p>
                  </div>

                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                    isTarget ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                  }`}>
                    {isTarget && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>

                {/* Current vs Updated Live Preview */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center justify-between text-slate-500 font-medium">
                    <span>Current Bowl:</span>
                    <span>
                      ₹{currentData.currentPrice} • {currentData.currentProtein}g P • {currentData.currentFiber}g F • {currentData.currentKcal} kcal
                    </span>
                  </div>

                  <div className="flex items-center justify-between font-extrabold text-slate-900 bg-white p-2 rounded-xl border border-emerald-200/80 shadow-2xs">
                    <span className="text-emerald-800 flex items-center gap-1">
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
                      <span>New Total:</span>
                    </span>
                    <div className="flex items-center gap-1.5 text-right">
                      <span className="text-emerald-700 font-black">₹{updatedPrice}</span>
                      <span className="text-slate-300 font-normal">|</span>
                      <span className="text-emerald-800 font-black">{updatedProtein}g P</span>
                      <span className="text-slate-300 font-normal">|</span>
                      <span className="text-amber-800 font-black">{updatedFiber}g F</span>
                      <span className="text-slate-300 font-normal">|</span>
                      <span className="text-slate-700">{updatedKcal} kcal</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4. Simple Confirm Action */}
        <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 text-sm active:scale-95 transition-all"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!selectedTargetId}
            onClick={() => {
              if (selectedTargetId) {
                onConfirmAdd(selectedTargetId, item);
                onClose();
              }
            }}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-sm shadow-md active:scale-95 transition-all"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};
