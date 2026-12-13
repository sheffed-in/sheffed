import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

export interface ModernDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  minDate?: string; // YYYY-MM-DD
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  align?: 'left' | 'right';
}

export const ModernDatePicker: React.FC<ModernDatePickerProps> = ({
  value,
  onChange,
  minDate,
  label,
  required = false,
  disabled = false,
  className = '',
  placeholder = 'Select date',
  align = 'left',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Compute reference today string in local time
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const effectiveMin = minDate || todayStr;

  // Tomorrow string
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

  // Currently viewed year and month in the calendar
  const initialYear = value ? parseInt(value.split('-')[0], 10) : now.getFullYear();
  const initialMonth = value ? parseInt(value.split('-')[1], 10) - 1 : now.getMonth();
  const [viewYear, setViewYear] = useState<number>(initialYear);
  const [viewMonth, setViewMonth] = useState<number>(initialMonth);

  // Sync viewed year/month if value changes from outside
  useEffect(() => {
    if (value) {
      const [y, m] = value.split('-').map(Number);
      if (!isNaN(y) && !isNaN(m)) {
        setViewYear(y);
        setViewMonth(m - 1);
      }
    }
  }, [value]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Navigate months
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear(y => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear(y => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  // Determine if previous month navigation should be disabled
  const [minY, minM] = effectiveMin.split('-').map(Number);
  const isPrevDisabled = viewYear < minY || (viewYear === minY && viewMonth <= minM - 1);

  // Format readable display text for input
  const getReadableDisplay = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const targetDate = new Date(y, m - 1, d);
      const formatted = targetDate.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      if (dateStr === todayStr) return `Today (${formatted})`;
      if (dateStr === tomorrowStr) return `Tomorrow (${formatted})`;
      return formatted;
    } catch {
      return dateStr;
    }
  };

  // Build calendar matrix
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sun

  const days: { dateStr: string; dayNum: number; isDisabled: boolean; isSelected: boolean; isToday: boolean }[] = [];
  for (let i = 1; i <= daysInMonth; i++) {
    const dStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    const isDisabled = dStr < effectiveMin;
    const isSelected = dStr === value;
    const isToday = dStr === todayStr;
    days.push({
      dateStr: dStr,
      dayNum: i,
      isDisabled,
      isSelected,
      isToday,
    });
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handleSelectDate = (dateStr: string) => {
    onChange(dateStr);
    setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="text-xs font-bold text-slate-700 block mb-1">
          {label} {required && '*'}
        </label>
      )}

      {/* Input container with clickable leftmost calendar icon */}
      <div
        onClick={() => !disabled && setIsOpen(prev => !prev)}
        className={`relative flex items-center cursor-pointer select-none border rounded-xl bg-white transition-all ${
          isOpen
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-200 hover:border-slate-300'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''}`}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Open calendar picker"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) setIsOpen(prev => !prev);
          }}
          className="absolute left-2.5 p-1 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-slate-100 transition-colors z-10"
        >
          <Calendar className="w-4 h-4" />
        </button>

        <input
          type="text"
          readOnly
          required={required}
          value={getReadableDisplay(value)}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full pl-9 pr-3 py-2 text-sm bg-transparent outline-none cursor-pointer text-slate-800 font-medium truncate"
        />
      </div>

      {/* Modern Popover */}
      {isOpen && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } mt-1.5 w-[290px] sm:w-[310px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 z-[60] animate-fadeIn`}
        >
          {/* Quick shortcuts */}
          <div className="flex items-center gap-1.5 pb-2.5 mb-2.5 border-b border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Quick:
            </span>
            <button
              type="button"
              onClick={() => handleSelectDate(todayStr)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                value === todayStr
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleSelectDate(tomorrowStr)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                value === tomorrowStr
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tomorrow
            </button>
          </div>

          {/* Month Header Navigation */}
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-black text-slate-800">
              {monthNames[viewMonth]} {viewYear}
            </h4>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                disabled={isPrevDisabled}
                className={`p-1.5 rounded-lg border transition-colors ${
                  isPrevDisabled
                    ? 'opacity-30 border-slate-200 text-slate-400 cursor-not-allowed'
                    : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
                title="Previous month"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors"
                title="Next month"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Day Names Header */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <span key={d} className="text-[11px] font-bold text-slate-400 py-1">
                {d}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-8 w-8" />
            ))}

            {days.map(({ dateStr, dayNum, isDisabled, isSelected, isToday }) => (
              <button
                key={dateStr}
                type="button"
                disabled={isDisabled}
                onClick={() => handleSelectDate(dateStr)}
                className={`h-8 w-8 rounded-xl text-xs font-bold transition-all flex items-center justify-center relative ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 font-black'
                    : isDisabled
                    ? 'text-slate-300 cursor-not-allowed'
                    : isToday
                    ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-extrabold border border-emerald-300'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {dayNum}
              </button>
            ))}
          </div>

          {/* Footer Close */}
          <div className="mt-3 pt-2 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
