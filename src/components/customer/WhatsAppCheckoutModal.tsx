import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { OrderBowlItem, PreOrder } from '../../types/order';
import { StallLocation } from '../../types/settings';
import { CalculatedTotals } from '../../services/macroCalculator';
import { formatWhatsAppMessage, generateWhatsAppUrl } from '../../services/whatsappFormatter';
import { createQrMenuOrderInSheets } from '../../services/sheetsSync';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { CompactDatePicker } from '../common/CompactDatePicker';
import { CompactTimePicker } from '../common/CompactTimePicker';
import { User, Phone, MapPin, CheckCircle2, AlertCircle } from 'lucide-react';

interface WhatsAppCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessWhatsapp: string;
  upiVpa?: string;
  sheetsUrl?: string;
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
  upiVpa,
  sheetsUrl,
  bowlTitle,
  items,
  totals,
  bowlBreakdown,
  selectedStall,
  stalls,
  onSelectStall,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedOrderId, setSubmittedOrderId] = useState<string | null>(null);
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState<string>('');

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

  const buildWhatsappUrl = () => {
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
    return generateWhatsAppUrl(targetWhatsapp, message);
  };

  const handleCloseModal = () => {
    setSubmittedOrderId(null);
    setSubmitError('');
    onClose();
  };

  const handlePlacePreOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !isTimeValid || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError('');

    const readableDate = getReadableDate(pickupDate);
    const formattedTime = formatTime12h(pickupTime);
    const localOrderId = `QR-${Date.now().toString().slice(-6)}`;
    const preOrder: PreOrder = {
      id: localOrderId,
      customerName: customerName.trim(),
      phone: customerPhone.trim() || undefined,
      pickupDate: readableDate,
      pickupTime: formattedTime,
      bowlSummary: summaryHeading,
      items,
      totalPrice: totals.totalPrice,
      totalKcal: totals.totalKcal,
      totalProtein: totals.totalProtein,
      totalFiber: totals.totalFiber,
      paymentStatus: 'Pay at Pickup',
      orderStatus: 'Pending',
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const waUrl = buildWhatsappUrl();
    setLastWhatsappUrl(waUrl);

    try {
      const response = await createQrMenuOrderInSheets(sheetsUrl, preOrder, selectedStall);
      setSubmittedOrderId(String(response.orderId || localOrderId));
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message} You can still send your order via WhatsApp below.`
          : 'Could not reach counter directly. Please send via WhatsApp below.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenWhatsAppOnly = () => {
    const url = lastWhatsappUrl || buildWhatsappUrl();
    window.open(url, '_blank');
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
    <Modal isOpen={isOpen} onClose={handleCloseModal} title="Complete Pre-Order">
      {submittedOrderId ? (
        <div className="space-y-4 py-2 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h4 className="font-extrabold text-lg text-slate-900">
              Pre-Order Sent to Counter!
            </h4>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Order ID: <span className="font-bold text-slate-800">{submittedOrderId}</span> • Pickup {formatTime12h(pickupTime)}
            </p>
          </div>

          <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 text-left text-xs space-y-1">
            <div className="font-bold text-emerald-950">{summaryHeading}</div>
            <div className="text-slate-600 font-medium">{ingredientsCleanText}</div>
            <div className="pt-1 font-extrabold text-slate-900">
              Amount: ₹{totals.totalPrice} (Pay at pickup{upiVpa ? ` or UPI: ${upiVpa}` : ''})
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={handleOpenWhatsAppOnly}
              className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
              <span>Send Copy on WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs sm:text-sm"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
      <form onSubmit={handlePlacePreOrder} className="space-y-4">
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
                : 'Sheffed Counter'}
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

        {/* 3. Customer Form: Name, Mobile (Optional), Pickup Date, Pickup Time, Special Requests */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Mobile Number (Optional)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="tel"
                value={customerPhone}
                onChange={e => setCustomerPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>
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

        {submitError && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Action Buttons: Compact Back + Place Pre-Order + WhatsApp fallback */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={handleCloseModal}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-xs rounded-xl transition-all shrink-0"
          >
            Back
          </button>

          <button
            type="submit"
            disabled={!customerName.trim() || !isTimeValid || isSubmitting}
            className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white rounded-xl shadow-md flex items-center justify-center gap-2 transition-all font-bold text-xs sm:text-sm border border-emerald-500"
          >
            <span>{isSubmitting ? 'Placing Order...' : 'Place Pre-Order'}</span>
          </button>

          <button
            type="button"
            disabled={!customerName.trim() || !isTimeValid}
            onClick={handleOpenWhatsAppOnly}
            className="px-3 py-2.5 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-800 rounded-xl border border-emerald-200 flex items-center justify-center gap-1.5 font-bold text-xs shrink-0"
            title="Send on WhatsApp instead"
          >
            <WhatsAppIcon className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>
        </div>
      </form>
      )}
    </Modal>
  );
};
