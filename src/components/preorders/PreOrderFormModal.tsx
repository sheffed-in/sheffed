import React, { useState, useMemo } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { MenuItem, PresetBowl } from '../../types/menu';
import { StallLocation } from '../../types/settings';
import { OrderBowlItem, PreOrder, PreOrderPaymentStatus } from '../../types/order';
import { calculateItemsTotals, menuItemToOrderItem, calculatePresetTotals } from '../../services/macroCalculator';
import { CompactDatePicker } from '../common/CompactDatePicker';
import { CompactTimePicker } from '../common/CompactTimePicker';
import { Plus, Minus, User, Phone, CheckCircle, Check, Salad, Dumbbell, Carrot, Droplets, Sparkles } from 'lucide-react';

interface PreOrderFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  menuItems: MenuItem[];
  presets: PresetBowl[];
  stalls?: StallLocation[];
  onSavePreOrder: (preOrder: PreOrder) => void;
}

type IngredientTab = 'all' | 'protein' | 'veggies' | 'dressing' | 'topping';

export const PreOrderFormModal: React.FC<PreOrderFormModalProps> = ({
  isOpen,
  onClose,
  menuItems,
  presets,
  stalls,
  onSavePreOrder,
}) => {
  // Today and Tomorrow strings (YYYY-MM-DD)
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

  // Stall operating hours
  const defaultStall = stalls?.find(s => s.isDefault) || stalls?.[0];
  const stallOpenTime = defaultStall?.openTime || '07:00';
  const stallCloseTime = defaultStall?.closeTime || '21:00';

  // Form State
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [pickupDate, setPickupDate] = useState<string>(todayStr);
  const [pickupTime, setPickupTime] = useState<string>('07:30');
  const [isTimeValid, setIsTimeValid] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState<PreOrderPaymentStatus>('Paid (UPI)');
  const [selectedItems, setSelectedItems] = useState<Map<string, number>>(new Map());
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>([]);
  const [bowlSummary, setBowlSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<IngredientTab>('all');

  const itemMap = useMemo(() => new Map(menuItems.map(m => [m.id, m])), [menuItems]);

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

  // Toggle Chef's Preset Bowl (Independent multi-select)
  const handleTogglePreset = (preset: PresetBowl) => {
    const isAlreadySelected = selectedPresetIds.includes(preset.id);
    let updatedPresetIds: string[];
    const nextItems = new Map(selectedItems);

    if (isAlreadySelected) {
      updatedPresetIds = selectedPresetIds.filter(id => id !== preset.id);
      for (const ing of preset.ingredients) {
        const curr = nextItems.get(ing.itemId) || 0;
        const remaining = curr - ing.qty;
        if (remaining <= 0) {
          nextItems.delete(ing.itemId);
        } else {
          nextItems.set(ing.itemId, remaining);
        }
      }
    } else {
      updatedPresetIds = [...selectedPresetIds, preset.id];
      for (const ing of preset.ingredients) {
        const curr = nextItems.get(ing.itemId) || 0;
        nextItems.set(ing.itemId, curr + ing.qty);
      }
    }

    setSelectedPresetIds(updatedPresetIds);
    setSelectedItems(nextItems);

    if (updatedPresetIds.length === 0) {
      setBowlSummary(nextItems.size > 0 ? 'Custom Salad Bowl' : '');
    } else if (updatedPresetIds.length === 1) {
      const active = presets.find(p => p.id === updatedPresetIds[0]);
      setBowlSummary(active?.name || 'Preset Bowl');
    } else {
      const names = updatedPresetIds
        .map(id => presets.find(p => p.id === id)?.name.replace(' Bowl', ''))
        .filter(Boolean)
        .join(' + ');
      setBowlSummary(`${names} Bowl`);
    }
  };

  const handleAddItem = (item: MenuItem) => {
    setSelectedItems(prev => {
      const next = new Map(prev);
      const current = next.get(item.id) || 0;
      next.set(item.id, current + 1);
      return next;
    });
    if (!bowlSummary) setBowlSummary('Custom Salad Bowl');
  };

  const handleRemoveItem = (itemId: string) => {
    setSelectedItems(prev => {
      const next = new Map(prev);
      const current = next.get(itemId) || 0;
      if (current <= 1) {
        next.delete(itemId);
      } else {
        next.set(itemId, current - 1);
      }
      return next;
    });
  };

  // Convert selected map to OrderBowlItem list
  const orderBowlItems: OrderBowlItem[] = Array.from(selectedItems.entries())
    .map(([id, qty]) => {
      const m = itemMap.get(id);
      if (!m) return null;
      return menuItemToOrderItem(m, qty);
    })
    .filter(Boolean) as OrderBowlItem[];

  const totals = calculateItemsTotals(orderBowlItems);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || orderBowlItems.length === 0 || !isTimeValid) return;

    const newPreOrder: PreOrder = {
      id: `PRE-${Date.now().toString().slice(-5)}`,
      customerName: customerName.trim(),
      phone: phone.trim(),
      pickupDate: getReadableDate(pickupDate),
      pickupTime: formatTime12h(pickupTime),
      bowlSummary: bowlSummary || (selectedPresetIds.length > 0 ? 'Preset Bowl' : 'Custom Fitness Bowl'),
      items: orderBowlItems,
      totalPrice: totals.totalPrice,
      totalKcal: totals.totalKcal,
      totalProtein: totals.totalProtein,
      totalFiber: totals.totalFiber,
      paymentStatus,
      orderStatus: 'Pending',
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onSavePreOrder(newPreOrder);
    onClose();

    // Reset form
    setCustomerName('');
    setPhone('');
    setPickupDate(todayStr);
    setPickupTime('07:30');
    setSelectedItems(new Map());
    setSelectedPresetIds([]);
    setBowlSummary('');
    setNotes('');
  };

  const categories: { id: IngredientTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All', icon: <Salad className="w-3.5 h-3.5" /> },
    { id: 'protein', label: 'Proteins', icon: <Dumbbell className="w-3.5 h-3.5" /> },
    { id: 'veggies', label: 'Fiber & Veggies', icon: <Carrot className="w-3.5 h-3.5" /> },
    { id: 'dressing', label: 'Dressings', icon: <Droplets className="w-3.5 h-3.5" /> },
    { id: 'topping', label: 'Toppings & Add-Ons', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const filteredItems = menuItems.filter(item => {
    if (activeTab === 'all') return true;
    if (activeTab === 'protein') return item.category === 'protein';
    if (activeTab === 'veggies') return item.category === 'base' || item.category === 'veggie';
    if (activeTab === 'dressing') return item.category === 'dressing';
    if (activeTab === 'topping') return item.category === 'topping';
    return true;
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Log WhatsApp Pre-Order" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. 2×2 Grid for Customer & Pickup Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50/80 rounded-2xl border border-slate-200">
          {/* Row 1, Col 1: Customer Name */}
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Customer Name *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                required
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                placeholder="e.g. Vikram (Gold Gym)"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          {/* Row 1, Col 2: Required Phone Number */}
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Phone Number *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="tel"
                required
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          {/* Row 2, Col 1: Pickup Date with Shared Compact Date Picker */}
          <CompactDatePicker
            label="Pickup Date"
            required
            value={pickupDate}
            onChange={setPickupDate}
            minDate={todayStr}
          />

          {/* Row 2, Col 2: Pickup Time with Shared Compact Time Picker & Stall Operating Hours */}
          <CompactTimePicker
            label="Pickup Time"
            required
            value={pickupTime}
            onChange={setPickupTime}
            openTime={stallOpenTime}
            closeTime={stallCloseTime}
            onValidityChange={setIsTimeValid}
          />
        </div>

        {/* Payment Status Toggle */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            Payment Status
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaymentStatus('Paid (UPI)')}
              className={`py-2 px-3 text-sm font-bold rounded-xl border flex items-center justify-center gap-1.5 transition-all ${
                paymentStatus === 'Paid (UPI)'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle className="w-4 h-4" />
              <span>Prepaid (UPI)</span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentStatus('Pay at Pickup')}
              className={`py-2 px-3 text-sm font-bold rounded-xl border flex items-center justify-center gap-1.5 transition-all ${
                paymentStatus === 'Pay at Pickup'
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>Pay at Pickup</span>
            </button>
          </div>
        </div>

        {/* Step 1: Quick Presets Selection (Synced with dynamic pricing & multi-select) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Step 1: Pick Preset Bowls (Tap to Toggle / Combine)
            </label>
            {selectedPresetIds.length > 0 && (
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                {selectedPresetIds.length} selected
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {presets.map(p => {
              const dyn = calculatePresetTotals(p, itemMap);
              const isSelected = selectedPresetIds.includes(p.id);

              return (
                <div
                  key={p.id}
                  onClick={() => handleTogglePreset(p)}
                  className={`p-3 text-left rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-emerald-950 text-white border-emerald-500 ring-2 ring-emerald-500/40 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start gap-1 mb-1">
                    <div>
                      <span className="font-black text-xs leading-tight block">{p.name}</span>
                      <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-300' : 'text-emerald-700'}`}>
                        {p.tagline}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-xs font-black ${isSelected ? 'text-emerald-300' : 'text-slate-900'}`}>
                        ₹{dyn.totalPrice}
                      </span>
                      {isSelected && (
                        <span className="w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={`text-[10px] font-medium flex items-center gap-1 flex-wrap ${
                    isSelected ? 'text-emerald-200/80' : 'text-slate-500'
                  }`}>
                    <span>{dyn.totalProtein}g P</span>
                    <span>|</span>
                    <span>{dyn.totalFiber}g F</span>
                    <span>|</span>
                    <span>{dyn.totalKcal} kcal</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Add / Adjust Ingredients (Category Filtered) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Step 2: Add / Adjust Ingredients
            </label>
            <span className="text-[11px] text-slate-500">
              {orderBowlItems.length} items in pre-order
            </span>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-2 no-scrollbar">
            {categories.map(cat => {
              const isActive = activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-xs whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat.icon}
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable ingredient items */}
          <div className="max-h-48 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {filteredItems.map(item => {
              const count = selectedItems.get(item.id) || 0;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                    count > 0 ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-200/90'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <span className="truncate font-bold text-slate-800 block text-xs">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      {item.servingSizeDisplay || `${item.servingSize}${item.unit}`} • ₹{item.price} • {item.protein}g P
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {count > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="w-6 h-6 flex items-center justify-center rounded-lg bg-white border border-slate-300 text-slate-700 font-bold active:scale-90"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-black text-emerald-800 text-xs">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddItem(item)}
                          className="w-6 h-6 flex items-center justify-center rounded-lg bg-emerald-600 text-white font-bold active:scale-90 shadow-2xs"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddItem(item)}
                        className="px-2.5 py-1 flex items-center gap-1 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 active:scale-95 shadow-2xs"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Notes */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Customer Special Requests / Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="e.g. Dressing on the side, extra spicy dressing, no onion"
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
        </div>

        {/* Live Total & Save Actions Bar */}
        <div className="p-3.5 bg-emerald-950 text-white rounded-2xl flex items-center justify-between gap-3 shadow-sm flex-wrap">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-300 leading-none">
                ₹{totals.totalPrice}
              </span>
              <span className="text-[11px] font-extrabold text-emerald-100 bg-emerald-900 px-2 py-0.5 rounded-md border border-emerald-700">
                {totals.totalWeightGrams}g bowl
              </span>
            </div>

            <div className="text-xs text-emerald-200/90 font-bold mt-1 flex items-center gap-1 flex-wrap">
              <span>{totals.totalProtein}g Protein</span>
              <span>|</span>
              <span>{totals.totalFiber}g Fiber</span>
              <span>|</span>
              <span>{totals.totalKcal} kcal</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" type="button" onClick={onClose} size="sm" className="text-slate-300 hover:text-white">
              Cancel
            </Button>
            <Button
              variant="success"
              type="submit"
              disabled={!customerName.trim() || !phone.trim() || orderBowlItems.length === 0 || !isTimeValid}
              size="sm"
              icon={<Check className="w-4 h-4" />}
            >
              Save Pre-Order
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
