import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { OrderBowlItem } from '../../types/order';
import { StallLocation } from '../../types/settings';
import { CalculatedTotals } from '../../services/macroCalculator';
import { formatWhatsAppMessage, generateWhatsAppUrl } from '../../services/whatsappFormatter';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { CompactDatePicker } from '../common/CompactDatePicker';
import { CompactTimePicker } from '../common/CompactTimePicker';
import { User, MapPin } from 'lucide-react';

interface WhatsAppCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessWhatsapp: string;
  bowlTitle: string;
  items: OrderBowlItem[];
  totals: CalculatedTotals;
  bowlBreakdown?: string[];
  selectedStall?: StallLocation | null;
  stalls?: StallLocation[];
  onSelectStall?: (stall: StallLocation) => void;
}

export const WhatsAppCheckoutModal: React.FC<WhatsAppCheckoutModalProps> = ({
  isOpen,
  onClose,
  businessWhatsapp,
  bowlTitle,
  items,
  totals,
  bowlBreakdown,
  selectedStall,
  stalls,
  onSelectStall,
}) => {
  const [customerName, setCustomerName] = useState('');

  // Default dates
  const today = new Date();
  const formatYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = formatYMD(today);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = formatYMD(tomorrow);

  const [pickupDate, setPickupDate] = useState<string>(todayStr);
  const [pickupTime, setPickupTime] = useState('07:30');
  const [isTimeValid, setIsTimeValid] = useState(true);
  const [notes, setNotes] = useState('');

  const formatTime12h = (timeVal: string) => {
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

  const getReadableDate = (dateStr: string) => {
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

  const handleSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !isTimeValid) return;

    const message = formatWhatsAppMessage({
      customerName,
      pickupDate: getReadableDate(pickupDate),
      pickupTime: formatTime12h(pickupTime),
      bowlTitle,
      items,
      totals,
      notes,
      bowlBreakdown,
      stall: selectedStall
        ? {
            name: selectedStall.name,
            area: selectedStall.area,
            addressNote: selectedStall.addressNote,
          }
        : undefined,
    });

    const targetWhatsapp = selectedStall?.whatsappNumber || businessWhatsapp;
    const url = generateWhatsAppUrl(targetWhatsapp, message);
    window.open(url, '_blank');
    onClose();
  };

  // Determine clean heading: preset bowl name(s) or "Custom Bowl"
  const summaryHeading = bowlTitle && !bowlTitle.toLowerCase().includes('empty')
    ? bowlTitle
    : 'Custom Bowl';

  // Format included ingredients cleanly in text format
  const ingredientsCleanText = items
    .map(i => `${i.name}${i.qty > 1 ? ` (x${i.qty})` : ''}`)
    .join(', ');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Complete WhatsApp Pre-Order">
      <form onSubmit={handleSendWhatsApp} className="space-y-4">
        {/* 1. Pickup Location Block with single full-width dropdown showing name + full address */}
        <div>
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
            <span>Pickup Location</span>
          </label>

          {stalls && stalls.length > 1 && onSelectStall ? (
            <select
              value={selectedStall?.id || ''}
              onChange={e => {
                const found = stalls.find(s => s.id === e.target.value);
                if (found) onSelectStall(found);
              }}
              className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
            >
              {stalls.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.area}{s.addressNote ? ` (${s.addressNote})` : ''}
                </option>
              ))}
            </select>
          ) : (
            <div className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800">
              {selectedStall
                ? `${selectedStall.name} — ${selectedStall.area}${selectedStall.addressNote ? ` (${selectedStall.addressNote})` : ''}`
                : 'Kondapur Counter, Hyderabad'}
            </div>
          )}
        </div>

        {/* 2. Order Summary Card */}
        <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-2">
          {/* Preset bowl name(s) or Custom Bowl as heading */}
          <div className="font-black text-slate-900 text-sm flex items-center gap-1.5">
            <span>🥗</span>
            <span>{summaryHeading}</span>
          </div>

          {/* Included ingredients in clean text format */}
          <p className="text-xs text-slate-600 leading-relaxed font-medium">
            <strong className="text-slate-700">Included: </strong>
            {ingredientsCleanText || 'No ingredients selected'}
          </p>

          {/* Bottom row: weight, Protein | Fiber | kcal on left, Total Amount on right */}
          <div className="pt-2 border-t border-emerald-200/80 flex items-end justify-between gap-2">
            <div className="text-[11px] font-bold text-slate-600 space-y-0.5">
              <div className="text-emerald-900 font-extrabold text-xs">
                ~{totals.totalWeightGrams}g Bowl
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-emerald-700 font-extrabold">{totals.totalProtein}g Protein</span>
                <span className="text-slate-300">|</span>
                <span className="text-amber-700 font-extrabold">{totals.totalFiber}g Fiber</span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-700 font-bold">{totals.totalKcal} kcal</span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Amount</div>
              <div className="text-xl font-black text-slate-900 leading-none mt-0.5">
                ₹{totals.totalPrice}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Customer Form: Name, Pickup Date, Pickup Time, Special Requests */}
        {/* Name input */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Your Name *
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              required
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              placeholder="e.g. Rahul Verma"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        {/* Pickup Date & Time Grid with Lightweight Pickers & Operating Hours Bracket */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CompactDatePicker
            label="Pickup Date"
            required
            value={pickupDate}
            onChange={setPickupDate}
            minDate={todayStr}
          />

          <CompactTimePicker
            label="Pickup Time at Counter"
            required
            value={pickupTime}
            onChange={setPickupTime}
            openTime={selectedStall?.openTime || '07:00'}
            closeTime={selectedStall?.closeTime || '21:00'}
            onValidityChange={setIsTimeValid}
          />
        </div>

        {/* Special Instructions */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Special Instructions (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="e.g. Dressing on side, extra lime, no salt on peanuts"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
        </div>

        {/* Action Buttons: Compact Back + Send pre-order on WhatsApp */}
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-xs rounded-xl transition-all shrink-0"
          >
            Back
          </button>

          <button
            type="submit"
            disabled={!customerName.trim() || !isTimeValid}
            className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white rounded-xl shadow-md flex items-center justify-center gap-2 transition-all font-bold text-xs sm:text-sm border border-emerald-500"
          >
            <WhatsAppIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
            <span className="font-bold truncate">Send pre-order on WhatsApp</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
