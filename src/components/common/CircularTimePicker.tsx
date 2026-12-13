import React, { useState, useRef, useEffect } from 'react';
import { Clock, Check } from 'lucide-react';

export interface CircularTimePickerProps {
  value: string; // 24-hour HH:mm format, e.g. "07:30" or "18:00"
  onChange: (time24h: string) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  align?: 'left' | 'right';
}

export const CircularTimePicker: React.FC<CircularTimePickerProps> = ({
  value,
  onChange,
  label,
  required = false,
  disabled = false,
  className = '',
  align = 'right',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'hours' | 'minutes'>('hours');
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse 24-hour value into 12-hour components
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

  // Convert 12-hour components back to 24-hour HH:mm
  const emitChange = (newH12: number, newM: number, newIsPM: boolean) => {
    let h24 = newH12 % 12;
    if (newIsPM) h24 += 12;
    const timeStr = `${String(h24).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
    onChange(timeStr);
  };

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

  // Display text formatted for the input
  const displayFormattedTime = `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${isPM ? 'PM' : 'AM'}`;

  // Clock dial dimensions
  const DIAL_SIZE = 220; // px
  const CENTER = DIAL_SIZE / 2; // 110px
  const RADIUS = 80; // px distance from center to number

  // Quick preset options
  const presets = [
    { label: '7:00 AM (Gym)', h24: '07:00' },
    { label: '8:30 AM (Bfast)', h24: '08:30' },
    { label: '12:30 PM (Lunch)', h24: '12:30' },
    { label: '6:30 PM (Evening)', h24: '18:30' },
    { label: '7:30 PM (Dinner)', h24: '19:30' },
  ];

  // Calculate coordinates for hours (1-12)
  const hoursData = Array.from({ length: 12 }, (_, i) => {
    const h = i + 1; // 1 to 12
    const angleRad = (h * 30 * Math.PI) / 180;
    const x = CENTER + RADIUS * Math.sin(angleRad);
    const y = CENTER - RADIUS * Math.cos(angleRad);
    return { h, x, y };
  });

  // Calculate coordinates for 5-minute intervals (00, 05, ..., 55)
  const minutesData = Array.from({ length: 12 }, (_, i) => {
    const m = i * 5; // 0, 5, 10, ..., 55
    const angleRad = (m * 6 * Math.PI) / 180;
    const x = CENTER + RADIUS * Math.sin(angleRad);
    const y = CENTER - RADIUS * Math.cos(angleRad);
    return { m, x, y };
  });

  // Active hand coordinates
  const activeAngleRad =
    mode === 'hours'
      ? (hour12 * 30 * Math.PI) / 180
      : (minute * 6 * Math.PI) / 180;
  const handEndX = CENTER + RADIUS * Math.sin(activeAngleRad);
  const handEndY = CENTER - RADIUS * Math.cos(activeAngleRad);

  const handleHourSelect = (newH: number) => {
    emitChange(newH, minute, isPM);
    // Smooth auto-advance to minutes mode
    setMode('minutes');
  };

  const handleMinuteSelect = (newM: number) => {
    emitChange(hour12, newM, isPM);
  };

  const handleToggleAMPM = (targetPM: boolean) => {
    if (isPM !== targetPM) {
      emitChange(hour12, minute, targetPM);
    }
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="text-xs font-bold text-slate-700 block mb-1">
          {label} {required && '*'}
        </label>
      )}

      {/* Input container with clickable leftmost clock icon */}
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
          aria-label="Open circular time picker"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) setIsOpen(prev => !prev);
          }}
          className="absolute left-2.5 p-1 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-slate-100 transition-colors z-10"
        >
          <Clock className="w-4 h-4" />
        </button>

        <input
          type="text"
          readOnly
          required={required}
          value={displayFormattedTime}
          disabled={disabled}
          className="w-full pl-9 pr-3 py-2 text-sm bg-transparent outline-none cursor-pointer text-slate-800 font-semibold"
        />
      </div>

      {/* Circular Clock Popover */}
      {isOpen && (
        <div
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } mt-1.5 w-[280px] sm:w-[300px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 z-[60] animate-fadeIn`}
        >
          {/* Header row: Digits readout + AM / PM toggle */}
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
            {/* Hour & Minute Digits */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMode('hours')}
                className={`px-2.5 py-1 rounded-xl text-lg font-black transition-all ${
                  mode === 'hours'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {String(hour12).padStart(2, '0')}
              </button>
              <span className="text-lg font-black text-slate-400">:</span>
              <button
                type="button"
                onClick={() => setMode('minutes')}
                className={`px-2.5 py-1 rounded-xl text-lg font-black transition-all ${
                  mode === 'minutes'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {String(minute).padStart(2, '0')}
              </button>
            </div>

            {/* Dedicated AM / PM Toggle Pill Buttons */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => handleToggleAMPM(false)}
                className={`px-3 py-1 text-xs font-black rounded-lg transition-all ${
                  !isPM
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                AM
              </button>
              <button
                type="button"
                onClick={() => handleToggleAMPM(true)}
                className={`px-3 py-1 text-xs font-black rounded-lg transition-all ${
                  isPM
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                PM
              </button>
            </div>
          </div>

          {/* Quick presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-2.5 border-b border-slate-100 no-scrollbar">
            {presets.map((preset) => {
              const isActive = value === preset.h24;
              return (
                <button
                  key={preset.h24}
                  type="button"
                  onClick={() => {
                    onChange(preset.h24);
                  }}
                  className={`px-2 py-0.5 whitespace-nowrap rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Mode indication label */}
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold mb-2">
            <span>Select {mode === 'hours' ? 'Hour' : 'Minutes'}</span>
            <button
              type="button"
              onClick={() => setMode(mode === 'hours' ? 'minutes' : 'hours')}
              className="text-emerald-700 hover:underline font-extrabold"
            >
              Switch to {mode === 'hours' ? 'Minutes' : 'Hours'}
            </button>
          </div>

          {/* Circular Clock Dial */}
          <div className="flex justify-center my-1 select-none">
            <div
              className="relative rounded-full bg-slate-50/90 border border-slate-200/90 shadow-inner"
              style={{ width: `${DIAL_SIZE}px`, height: `${DIAL_SIZE}px` }}
            >
              {/* SVG Clock Hand & Center Pivot */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{ width: `${DIAL_SIZE}px`, height: `${DIAL_SIZE}px` }}
              >
                {/* Hand line */}
                <line
                  x1={CENTER}
                  y1={CENTER}
                  x2={handEndX}
                  y2={handEndY}
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {/* Target circle highlight under active number */}
                <circle
                  cx={handEndX}
                  cy={handEndY}
                  r="15"
                  fill="#059669"
                />
                {/* Center pivot dot */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r="4.5"
                  fill="#047857"
                />
              </svg>

              {/* Numbers overlay */}
              {mode === 'hours'
                ? hoursData.map(({ h, x, y }) => {
                    const isSelected = h === hour12;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleHourSelect(h)}
                        style={{
                          left: `${x}px`,
                          top: `${y}px`,
                        }}
                        className={`w-7 h-7 -translate-x-1/2 -translate-y-1/2 absolute rounded-full flex items-center justify-center text-xs font-bold transition-all z-10 ${
                          isSelected
                            ? 'text-white font-black'
                            : 'text-slate-700 hover:bg-emerald-100 hover:text-emerald-900'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })
                : minutesData.map(({ m, x, y }) => {
                    const isSelected = m === minute || (minute >= m && minute < m + 5 && minute % 5 !== 0);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleMinuteSelect(m)}
                        style={{
                          left: `${x}px`,
                          top: `${y}px`,
                        }}
                        className={`w-7 h-7 -translate-x-1/2 -translate-y-1/2 absolute rounded-full flex items-center justify-center text-[11px] font-bold transition-all z-10 ${
                          isSelected
                            ? 'text-white font-black'
                            : 'text-slate-700 hover:bg-emerald-100 hover:text-emerald-900'
                        }`}
                      >
                        {String(m).padStart(2, '0')}
                      </button>
                    );
                  })}
            </div>
          </div>

          {/* Footer controls */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-medium">
              Time: <strong className="text-slate-800">{displayFormattedTime}</strong>
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
