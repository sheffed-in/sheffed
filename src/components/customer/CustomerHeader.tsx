import React from 'react';
import { StallLocation, BRAND_NAME } from '../../types/settings';
import { MapPin, ChevronDown } from 'lucide-react';

interface CustomerHeaderProps {
  brandName?: string;
  stallName: string;
  selectedStall: StallLocation | null;
  hasMultipleStalls?: boolean;
  onOpenStallSelector?: () => void;
  nearestDistanceKm?: number | null;
}

export const CustomerHeader: React.FC<CustomerHeaderProps> = ({
  brandName = BRAND_NAME,
  stallName,
  selectedStall,
  hasMultipleStalls,
  onOpenStallSelector,
  nearestDistanceKm,
}) => {
  const cleanStallName = stallName.trim();
  const hasLocationDetails = Boolean(selectedStall || cleanStallName);

  return (
    <div className="bg-gradient-to-b from-emerald-900 via-emerald-900 to-emerald-950 text-white pt-8 pb-9 px-5 text-center relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-32 bg-emerald-500/20 blur-3xl pointer-events-none rounded-full" />

      <div className="relative z-10 max-w-md md:max-w-3xl lg:max-w-5xl mx-auto space-y-2">
        {/* 1. Fixed Brand Name FIRST */}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-white leading-tight">
          {brandName}
        </h1>

        {/* Optional manually configured Stall Name if distinct from selectedStall name */}
        {cleanStallName && cleanStallName !== selectedStall?.name && (
          <p className="text-sm font-bold text-emerald-200 leading-tight">
            {cleanStallName}
          </p>
        )}

        {/* 2. Selected Stall Name & Location RIGHT BELOW */}
        {hasLocationDetails && (
          <div className="flex items-center justify-center pt-0.5">
            {hasMultipleStalls ? (
              <button
                type="button"
                onClick={onOpenStallSelector}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-800/80 hover:bg-emerald-700/80 border border-emerald-600/60 text-xs font-bold text-white transition-all active:scale-95 shadow-2xs group"
                title="Tap to switch stall location"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="truncate max-w-[220px] sm:max-w-xs">
                  {selectedStall ? `${selectedStall.name} (${selectedStall.area})` : cleanStallName}
                </span>
                {nearestDistanceKm !== null && nearestDistanceKm !== undefined && (
                  <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 shrink-0">
                    ~{nearestDistanceKm} km
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-emerald-300 group-hover:translate-y-0.5 transition-transform shrink-0" />
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>
                  {selectedStall ? `${selectedStall.name} • ${selectedStall.area}` : cleanStallName}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3. Clean highlight statement */}
        <p className="text-xs sm:text-sm text-emerald-200/90 font-medium pt-1">
          Fresh high-protein salad bowls • Probiotic hung curd dressing • Zero mayo
        </p>
      </div>
    </div>
  );
};
