import React, { useEffect } from 'react';
import { Clock, AlertCircle } from 'lucide-react';

export interface CompactTimePickerProps {
  value: string; // 24-hour HH:mm, e.g. "07:30"
  onChange: (time24h: string) => void;
  openTime?: string; // e.g. "07:00"
  closeTime?: string; // e.g. "21:00"
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  onValidityChange?: (isValid: boolean) => void;
}

export const formatTime12h = (timeVal: string) => {
  if (!timeVal) return '07:30 AM';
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

export const CompactTimePicker: React.FC<CompactTimePickerProps> = ({
  value,
  onChange,
  openTime = '07:00',
  closeTime = '21:00',
  label = 'Pickup Time at Counter',
  required = false,
  disabled = false,
  className = '',
  onValidityChange,
}) => {
  const effectiveOpen = openTime || '07:00';
  const effectiveClose = closeTime || '21:00';

  // Parse 24-hour value into hour12, minute, isPM
  const parseTime = (timeStr: string) => {
    if (!timeStr) return { hour12: 7, minute: 30, isPM: false };
    const [hRaw, mRaw] = timeStr.split(':').map(Number);
    const h = isNaN(hRaw) ? 7 : hRaw;
    const m = isNaN(mRaw) ? 0 : mRaw;
    const isPM = h >= 12;
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return { hour12, minute: m, isPM };
  };

  const { hour12, minute, isPM } = parseTime(value);

  // Check whether current value is within operating hours bracket
  const isTimeValid = Boolean(value && value >= effectiveOpen && value <= effectiveClose);

  // Notify parent of validity changes
  useEffect(() => {
    if (onValidityChange) {
      onValidityChange(isTimeValid);
    }
  }, [isTimeValid, onValidityChange]);

  const updateTime = (newH12: number, newM: number, newIsPM: boolean) => {
    let h24 = newH12 % 12;
    if (newIsPM) h24 += 12;
    const timeStr = `${String(h24).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
    onChange(timeStr);
  };

  const handleHourChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newH = parseInt(e.target.value, 10);
    updateTime(newH, minute, isPM);
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newM = parseInt(e.target.value, 10);
    updateTime(hour12, newM, isPM);
  };

  const handleToggleAMPM = (targetPM: boolean) => {
    if (isPM !== targetPM) {
      updateTime(hour12, minute, targetPM);
    }
  };

  // 5-minute interval minute options
  const minuteOptions = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  return (
    <div className={`space-y-1 ${className}`}>
      {/* Label and Operating Hours Badge */}
      <div className="flex items-center justify-between gap-1 flex-wrap">
        {label && (
          <label className="text-xs font-bold text-slate-700">
            {label} {required && '*'}
          </label>
        )}
        <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/70 shrink-0">
          Open: {formatTime12h(effectiveOpen)} – {formatTime12h(effectiveClose)}
        </span>
      </div>

      {/* Compact Segmented Time Input Control */}
      <div
        className={`relative flex items-center justify-between border rounded-xl bg-white px-2.5 py-1.5 transition-all ${
          !isTimeValid
            ? 'border-rose-300 ring-2 ring-rose-500/20 bg-rose-50/20'
            : 'border-slate-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''}`}
      >
        {/* Leftmost Clock Icon */}
        <div className="flex items-center gap-1.5 shrink-0 pr-1.5">
          <Clock
            className={`w-4 h-4 ${
              !isTimeValid ? 'text-rose-500' : 'text-slate-400'
            }`}
          />
        </div>

        {/* Hour & Minute Dropdown Selectors */}
        <div className="flex items-center gap-1 text-slate-800 font-bold text-sm">
          {/* Hour Select */}
          <select
            value={hour12}
            onChange={handleHourChange}
            disabled={disabled}
            className="bg-transparent font-extrabold text-slate-800 text-sm outline-none cursor-pointer hover:text-emerald-700 py-0.5 px-1 rounded-md hover:bg-slate-100 transition-colors"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}
              </option>
            ))}
          </select>

          <span className="text-slate-400 font-bold select-none">:</span>

          {/* Minute Select */}
          <select
            value={
              minuteOptions.includes(minute)
                ? minute
                : minuteOptions.reduce((prev, curr) =>
                    Math.abs(curr - minute) < Math.abs(prev - minute) ? curr : prev
                  )
            }
            onChange={handleMinuteChange}
            disabled={disabled}
            className="bg-transparent font-extrabold text-slate-800 text-sm outline-none cursor-pointer hover:text-emerald-700 py-0.5 px-1 rounded-md hover:bg-slate-100 transition-colors"
          >
            {minuteOptions.map((m) => (
              <option key={m} value={m}>
                {String(m).padStart(2, '0')}
              </option>
            ))}
          </select>
        </div>

        {/* AM / PM Segmented Toggle Buttons */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 shrink-0 ml-auto">
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleToggleAMPM(false)}
            className={`px-2.5 py-0.5 text-xs font-black rounded-md transition-all ${
              !isPM
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AM
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleToggleAMPM(true)}
            className={`px-2.5 py-0.5 text-xs font-black rounded-md transition-all ${
              isPM
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            PM
          </button>
        </div>
      </div>

      {/* Warning message if selected time is outside operating hours */}
      {!isTimeValid && (
        <div className="flex items-start gap-1.5 p-2 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold animate-fadeIn">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
          <div className="leading-tight">
            <strong>Outside Stall Hours: </strong>
            Selected time ({formatTime12h(value)}) is outside operating hours ({formatTime12h(effectiveOpen)} – {formatTime12h(effectiveClose)}). Please choose a time during open hours.
          </div>
        </div>
      )}
    </div>
  );
};
