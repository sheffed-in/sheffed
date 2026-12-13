import React from 'react';
import { StallLocation } from '../../types/settings';
import { MapPin, Check, X, Navigation, Star, Clock } from 'lucide-react';

const formatTime12h = (timeVal?: string) => {
  if (!timeVal) return '07:00 AM';
  if (timeVal.includes('AM') || timeVal.includes('PM')) return timeVal;
  const parts = timeVal.split(':');
  if (parts.length >= 2) {
    let h = parseInt(parts[0], 10);
    const m = parts[1];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
  }
  return timeVal;
};

interface StallSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  stalls: StallLocation[];
  selectedStallId: string;
  onSelectStall: (stall: StallLocation) => void;
  distancesMap: Map<string, number>;
  onDetectLocation?: () => void;
  isDetectingLocation?: boolean;
}

export const StallSelectorModal: React.FC<StallSelectorModalProps> = ({
  isOpen,
  onClose,
  stalls,
  selectedStallId,
  onSelectStall,
  distancesMap,
  onDetectLocation,
  isDetectingLocation,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">
                Select Pickup Stall
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Choose the counter spot where you will collect your fresh salad
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-all shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* GPS location hint */}
        {onDetectLocation && (
          <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between text-xs">
            <span className="text-emerald-900 font-semibold">
              Find nearest counter to you:
            </span>
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={isDetectingLocation}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 transition-all active:scale-95 text-[11px]"
            >
              <Navigation className="w-3 h-3" />
              <span>{isDetectingLocation ? 'Locating...' : 'Use My GPS'}</span>
            </button>
          </div>
        )}

        {/* Stall cards list */}
        <div className="p-4 overflow-y-auto space-y-2.5">
          {stalls.map(stall => {
            const isSelected = stall.id === selectedStallId;
            const dist = distancesMap.get(stall.id);

            return (
              <div
                key={stall.id}
                onClick={() => {
                  onSelectStall(stall);
                  onClose();
                }}
                className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-extrabold text-sm text-slate-900">
                        {stall.name}
                      </h4>
                      {stall.isDefault && (
                        <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 fill-emerald-700" />
                          Main Spot
                        </span>
                      )}
                      {dist !== undefined && (
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded">
                          ~{dist} km
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 font-medium mt-1">
                      📍 {stall.area}
                    </p>

                    {stall.addressNote && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        ℹ️ {stall.addressNote}
                      </p>
                    )}

                    <div className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/70 inline-flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span>Hours: {formatTime12h(stall.openTime || '07:00')} – {formatTime12h(stall.closeTime || '21:00')}</span>
                    </div>
                  </div>

                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                    isSelected ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                  }`}>
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
