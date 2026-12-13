import React, { useState } from 'react';
import { StallLocation } from '../../types/settings';
import { MapPin, Plus, Trash2, Edit3, Check, Star, Navigation, Phone, Clock } from 'lucide-react';
import { Button } from '../common/Button';

const formatTime12h = (timeVal: string) => {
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

interface StallLocationsCardProps {
  stalls: StallLocation[];
  defaultBusinessWhatsapp: string;
  onUpdateStalls: (updated: StallLocation[]) => Promise<void>;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const StallLocationsCard: React.FC<StallLocationsCardProps> = ({
  stalls,
  defaultBusinessWhatsapp,
  onUpdateStalls,
  onShowToast,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [addressNote, setAddressNote] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [openTime, setOpenTime] = useState('07:00');
  const [closeTime, setCloseTime] = useState('21:00');
  const [lat, setLat] = useState<string>('');
  const [lng, setLng] = useState<string>('');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  const resetForm = () => {
    setName('');
    setArea('');
    setAddressNote('');
    setWhatsappNumber('');
    setOpenTime('07:00');
    setCloseTime('21:00');
    setLat('');
    setLng('');
    setIsAdding(false);
    setEditingId(null);
  };

  const handleStartEdit = (stall: StallLocation) => {
    setEditingId(stall.id);
    setName(stall.name);
    setArea(stall.area);
    setAddressNote(stall.addressNote || '');
    setWhatsappNumber(stall.whatsappNumber || '');
    setOpenTime(stall.openTime || '07:00');
    setCloseTime(stall.closeTime || '21:00');
    setLat(stall.lat !== undefined ? String(stall.lat) : '');
    setLng(stall.lng !== undefined ? String(stall.lng) : '');
    setIsAdding(false);
  };

  const handleDetectCoordinates = () => {
    if (!navigator.geolocation) {
      onShowToast('error', 'Geolocation is not supported by your browser.');
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLng(pos.coords.longitude.toFixed(5));
        setIsDetectingLocation(false);
        onShowToast('info', 'GPS Coordinates captured from current spot!');
      },
      (err) => {
        setIsDetectingLocation(false);
        onShowToast('error', `Could not fetch GPS: ${err.message}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleSaveStall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !area.trim()) {
      onShowToast('error', 'Stall name and area/landmark are required.');
      return;
    }

    const parsedLat = lat.trim() ? parseFloat(lat.trim()) : undefined;
    const parsedLng = lng.trim() ? parseFloat(lng.trim()) : undefined;

    let updatedList: StallLocation[];

    if (editingId) {
      updatedList = stalls.map(s => {
        if (s.id === editingId) {
          return {
            ...s,
            name: name.trim(),
            area: area.trim(),
            addressNote: addressNote.trim() || undefined,
            whatsappNumber: whatsappNumber.trim() || undefined,
            openTime: openTime.trim() || '07:00',
            closeTime: closeTime.trim() || '21:00',
            lat: parsedLat,
            lng: parsedLng,
          };
        }
        return s;
      });
      onShowToast('success', `Updated stall: ${name.trim()}`);
    } else {
      const newStall: StallLocation = {
        id: `stall-${Date.now().toString().slice(-6)}`,
        name: name.trim(),
        area: area.trim(),
        addressNote: addressNote.trim() || undefined,
        whatsappNumber: whatsappNumber.trim() || undefined,
        openTime: openTime.trim() || '07:00',
        closeTime: closeTime.trim() || '21:00',
        isDefault: stalls.length === 0, // first stall becomes default
        lat: parsedLat,
        lng: parsedLng,
      };
      updatedList = [...stalls, newStall];
      onShowToast('success', `Added new stall: ${name.trim()}`);
    }

    await onUpdateStalls(updatedList);
    resetForm();
  };

  const handleSetDefault = async (stallId: string) => {
    const updated = stalls.map(s => ({
      ...s,
      isDefault: s.id === stallId,
    }));
    await onUpdateStalls(updated);
    onShowToast('success', 'Default stall updated!');
  };

  const handleDeleteStall = async (stallId: string) => {
    if (stalls.length <= 1) {
      onShowToast('error', 'You must maintain at least one stall location.');
      return;
    }
    const stallToDelete = stalls.find(s => s.id === stallId);
    if (!window.confirm(`Delete stall spot "${stallToDelete?.name}"?`)) return;

    let updated = stalls.filter(s => s.id !== stallId);
    // If the deleted stall was default, make the first one default
    if (stallToDelete?.isDefault && updated.length > 0) {
      updated[0].isDefault = true;
    }
    await onUpdateStalls(updated);
    onShowToast('info', 'Stall location removed.');
  };

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-emerald-300/60 flex-wrap gap-2">
        <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
          <MapPin className="w-5 h-5 text-emerald-700" />
          <span>Stall Locations & Counters</span>
        </h4>

        {!isAdding && !editingId && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetForm();
              setIsAdding(true);
            }}
            icon={<Plus className="w-4 h-4" />}
            className="bg-white"
          >
            Add Stall Spot
          </Button>
        )}
      </div>

      {/* Add / Edit Form Modal / Box */}
      {(isAdding || editingId) && (
        <form onSubmit={handleSaveStall} className="p-4 bg-white rounded-2xl border border-emerald-300 space-y-3 animate-in fade-in duration-150 shadow-xs">
          <div className="flex items-center justify-between border-b border-emerald-200/70 pb-2">
            <span className="font-bold text-xs uppercase text-emerald-900 tracking-wider">
              {editingId ? 'Edit Stall Location' : 'New Stall Location'}
            </span>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:text-slate-700 font-semibold"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Stall / Counter Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Cult.fit Gym Counter - Kondapur"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Area / Landmark *
              </label>
              <input
                type="text"
                required
                value={area}
                onChange={e => setArea(e.target.value)}
                placeholder="e.g. Raghavendra Colony / Gachibowli Road"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Pickup Spot / Address Note (Optional)
              </label>
              <input
                type="text"
                value={addressNote}
                onChange={e => setAddressNote(e.target.value)}
                placeholder="e.g. Main gate outside gym entrance"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Stall WhatsApp Number (Optional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={e => setWhatsappNumber(e.target.value)}
                  placeholder={defaultBusinessWhatsapp || "919999999999"}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Leave blank to use main business WhatsApp ({defaultBusinessWhatsapp})
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Opening Time *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="time"
                  required
                  value={openTime}
                  onChange={e => setOpenTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Stall opens at: {formatTime12h(openTime)}
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Closing Time *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="time"
                  required
                  value={closeTime}
                  onChange={e => setCloseTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Stall closes at: {formatTime12h(closeTime)}
              </span>
            </div>
          </div>

          {/* GPS Coordinates (Optional) */}
          <div className="pt-2 border-t border-emerald-200/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={lat}
                onChange={e => setLat(e.target.value)}
                placeholder="Latitude (e.g. 17.4699)"
                className="w-36 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              />
              <input
                type="text"
                value={lng}
                onChange={e => setLng(e.target.value)}
                placeholder="Longitude (e.g. 78.3578)"
                className="w-36 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              />
              <button
                type="button"
                onClick={handleDetectCoordinates}
                disabled={isDetectingLocation}
                className="px-2.5 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-lg flex items-center gap-1 transition-colors"
                title="Detect GPS coordinates using current device location"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{isDetectingLocation ? 'Locating...' : 'Set Current GPS'}</span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" type="button" onClick={resetForm}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" icon={<Check className="w-4 h-4" />}>
                {editingId ? 'Save Changes' : 'Add Stall'}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Stalls Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {stalls.map(stall => {
          const isDef = Boolean(stall.isDefault);
          return (
            <div
              key={stall.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                isDef
                  ? 'bg-white border-emerald-500 ring-1 ring-emerald-300/70 shadow-xs'
                  : 'bg-white border-emerald-200/80 hover:border-emerald-400 shadow-2xs'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <MapPin className={`w-4 h-4 shrink-0 ${isDef ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <h5 className="font-extrabold text-sm text-slate-900 leading-snug">
                      {stall.name}
                    </h5>
                  </div>

                  {isDef && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white px-2 py-0.5 rounded-full shrink-0 shadow-2xs">
                      <Star className="w-3 h-3 fill-white" />
                      Default
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 font-semibold mb-1">
                  📍 {stall.area}
                </p>

                {stall.addressNote && (
                  <p className="text-[11px] text-slate-500 mb-1">
                    ℹ️ {stall.addressNote}
                  </p>
                )}

                <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50/80 px-2 py-0.5 rounded-md border border-emerald-200/70 inline-flex items-center gap-1.5 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Hours: {formatTime12h(stall.openTime || '07:00')} – {formatTime12h(stall.closeTime || '21:00')}</span>
                </div>

                <div className="text-[11px] text-slate-500 flex items-center gap-3 pt-1 border-t border-slate-100 flex-wrap">
                  <span>📱 WA: {stall.whatsappNumber || defaultBusinessWhatsapp}</span>
                  {stall.lat && stall.lng && (
                    <span>🌐 {stall.lat}, {stall.lng}</span>
                  )}
                </div>
              </div>

              {/* Actions row */}
              <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100">
                {!isDef ? (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(stall.id)}
                    className="text-xs font-bold text-slate-600 hover:text-emerald-700 flex items-center gap-1"
                  >
                    <Star className="w-3.5 h-3.5" />
                    <span>Set as Primary</span>
                  </button>
                ) : (
                  <span className="text-xs font-bold text-emerald-700">Primary Stall</span>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(stall)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                    title="Edit stall details"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {stalls.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStall(stall.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete stall spot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
