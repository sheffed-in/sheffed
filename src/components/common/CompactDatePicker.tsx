import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';

export interface CompactDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  minDate?: string; // YYYY-MM-DD
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export const CompactDatePicker: React.FC<CompactDatePickerProps> = ({
  value,
  onChange,
  minDate,
  label,
  required = false,
  disabled = false,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const now = new Date();
  const formatYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = formatYMD(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = formatYMD(tomorrow);

  const effectiveMin = minDate || todayStr;

  const handleOpenPicker = () => {
    if (disabled) return;
    if (inputRef.current) {
      if (typeof inputRef.current.showPicker === 'function') {
        inputRef.current.showPicker();
      } else {
        inputRef.current.focus();
      }
    }
  };

  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label className="text-xs font-bold text-slate-700 block">
          {label} {required && '*'}
        </label>
      )}

      {/* Date input with leftmost clickable calendar icon */}
      <div className="relative flex items-center">
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={handleOpenPicker}
          title="Open calendar picker"
          className="absolute left-2.5 p-1 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-slate-100 transition-colors z-10"
        >
          <Calendar className="w-4 h-4" />
        </button>

        <input
          ref={inputRef}
          type="date"
          required={required}
          disabled={disabled}
          min={effectiveMin}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none font-medium text-slate-800 transition-all cursor-pointer"
        />
      </div>

      {/* Quick Today & Tomorrow shortcut pills */}
      <div className="flex items-center gap-1.5 pt-0.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(todayStr)}
          className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all ${
            value === todayStr
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Today
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(tomorrowStr)}
          className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all ${
            value === tomorrowStr
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Tomorrow
        </button>
      </div>
    </div>
  );
};
