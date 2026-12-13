import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { MenuItem } from '../../types/menu';
import { Scale } from 'lucide-react';

interface ScaleAdjusterModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: MenuItem | null;
  currentGrams?: number;
  onConfirm: (itemId: string, grams: number) => void;
}

export const ScaleAdjusterModal: React.FC<ScaleAdjusterModalProps> = ({
  isOpen,
  onClose,
  item,
  currentGrams,
  onConfirm,
}) => {
  if (!item) return null;

  const defaultGrams = currentGrams || item.servingSize;
  const [grams, setGrams] = useState<number>(defaultGrams);

  const quickPresets = [
    item.servingSize,
    Math.round(item.servingSize * 1.5),
    item.servingSize * 2,
    item.servingSize * 2.5,
  ];

  const handleAdjust = (delta: number) => {
    setGrams(prev => Math.max(5, prev + delta));
  };

  const handleSave = () => {
    onConfirm(item.id, grams);
    onClose();
  };

  const ratio = grams / item.servingSize;
  const scaledPrice = Math.round(item.price * ratio);
  const scaledKcal = Math.round(item.kcal * ratio);
  const scaledProtein = Number((item.protein * ratio).toFixed(1));
  const scaledFiber = Number((item.fiber * ratio).toFixed(1));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Digital Scale: ${item.name}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl border border-emerald-200">
          <div className="flex items-center gap-2 text-emerald-800">
            <Scale className="w-5 h-5 text-emerald-600" />
            <span className="text-sm font-medium">Standard Serving:</span>
          </div>
          <span className="font-bold text-emerald-900">{item.servingSize}{item.unit} (₹{item.price})</span>
        </div>

        {/* Big Weight / Serving Dial */}
        <div className="text-center py-3 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="text-4xl font-extrabold text-slate-800 tracking-tight">
            {grams} <span className="text-xl font-medium text-slate-500">{item.unit}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">Scale Weight Reading</div>

          {/* Stepper buttons */}
          <div className="flex items-center justify-center gap-2 mt-4 px-4">
            <button
              type="button"
              onClick={() => handleAdjust(-25)}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 font-bold rounded-lg text-slate-700 active:scale-95 text-sm"
            >
              -25g
            </button>
            <button
              type="button"
              onClick={() => handleAdjust(-5)}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 font-bold rounded-lg text-slate-700 active:scale-95 text-sm"
            >
              -5g
            </button>
            <button
              type="button"
              onClick={() => handleAdjust(+5)}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 font-bold rounded-lg text-slate-700 active:scale-95 text-sm"
            >
              +5g
            </button>
            <button
              type="button"
              onClick={() => handleAdjust(+25)}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 font-bold rounded-lg text-slate-700 active:scale-95 text-sm"
            >
              +25g
            </button>
          </div>
        </div>

        {/* Quick Presets */}
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2">
            Quick Presets
          </label>
          <div className="grid grid-cols-4 gap-2">
            {quickPresets.map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setGrams(preset)}
                className={`py-2 px-1 text-center font-bold text-sm rounded-xl border transition-all ${
                  grams === preset
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                }`}
              >
                {preset}{item.unit}
              </button>
            ))}
          </div>
        </div>

        {/* Recalculated Preview */}
        <div className="grid grid-cols-4 gap-2 text-center p-3 bg-slate-100/70 rounded-xl text-xs">
          <div>
            <div className="text-slate-500">Price</div>
            <div className="font-bold text-slate-800 text-sm">₹{scaledPrice}</div>
          </div>
          <div>
            <div className="text-slate-500">Calories</div>
            <div className="font-bold text-slate-800 text-sm">{scaledKcal} kcal</div>
          </div>
          <div>
            <div className="text-slate-500">Protein</div>
            <div className="font-bold text-emerald-700 text-sm">{scaledProtein}g</div>
          </div>
          <div>
            <div className="text-slate-500">Fiber</div>
            <div className="font-bold text-amber-700 text-sm">{scaledFiber}g</div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose} fullWidth>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} fullWidth>
            Set {grams}{item.unit}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
