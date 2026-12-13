import React, { useState } from 'react';
import { StallSettings, StallLocation, DEFAULT_STALLS } from '../types/settings';
import { saveStallSettings } from '../services/db';
import { StallLocationsCard } from '../components/settings/StallLocationsCard';
import { GitHubSyncCard } from '../components/settings/GitHubSyncCard';
import { DataBackupCard } from '../components/settings/DataBackupCard';
import { Button } from '../components/common/Button';
import { Store, Phone, IndianRupee, QrCode, ExternalLink, Save } from 'lucide-react';

interface SettingsViewProps {
  settings: StallSettings;
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onRefreshData,
  onShowToast,
}) => {
  const [stallName, setStallName] = useState(settings.stallName);
  const [businessWhatsapp, setBusinessWhatsapp] = useState(settings.businessWhatsapp);
  const [upiVpa, setUpiVpa] = useState(settings.upiVpa);
  const [scaleModeEnabled, setScaleModeEnabled] = useState(settings.scaleModeEnabled);

  const customerMenuUrl = `${window.location.origin}${window.location.pathname}#/menu`;

  const handleSaveStallInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: StallSettings = {
      ...settings,
      stallName: stallName.trim(),
      businessWhatsapp: businessWhatsapp.trim(),
      upiVpa: upiVpa.trim(),
      scaleModeEnabled,
    };
    await saveStallSettings(updated);
    onRefreshData();
    onShowToast('success', 'Stall info and WhatsApp number updated!');
  };

  const handleUpdateStalls = async (updatedStalls: StallLocation[]) => {
    const updated: StallSettings = {
      ...settings,
      stalls: updatedStalls,
    };
    await saveStallSettings(updated);
    onRefreshData();
  };


  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Customer QR Link Card */}
      <div className="bg-emerald-900 text-white p-5 rounded-3xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-emerald-300" />
            <h4 className="font-extrabold text-base">Customer QR Menu</h4>
          </div>
          <div className="font-mono text-xs bg-emerald-950/60 px-3 py-1.5 rounded-lg text-emerald-300 select-all break-all">
            {customerMenuUrl}
          </div>
        </div>

        <a
          href="#/menu"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0"
        >
          <span>Preview QR Menu</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      {/* Stall Business Info Form */}
      <form onSubmit={handleSaveStallInfo} className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-emerald-300/60">
          <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-700" />
            <span>Stall & WhatsApp Settings</span>
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Stall Name
            </label>
            <input
              type="text"
              required
              value={stallName}
              onChange={e => setStallName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Business WhatsApp Number (with 91 country code) *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={businessWhatsapp}
                onChange={e => setBusinessWhatsapp(e.target.value)}
                placeholder="919876543210"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Stall UPI ID (for QR payment)
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={upiVpa}
                onChange={e => setUpiVpa(e.target.value)}
                placeholder="saladbar@upi"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-emerald-300/60">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="scaleMode"
              checked={scaleModeEnabled}
              onChange={e => setScaleModeEnabled(e.target.checked)}
              className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
            />
            <label htmlFor="scaleMode" className="text-xs font-semibold text-slate-700">
              Enable Digital Scale exact gram adjustments on counter POS
            </label>
          </div>

          <Button variant="primary" type="submit" size="sm" icon={<Save className="w-4 h-4" />}>
            Save Stall Info
          </Button>
        </div>
      </form>

      {/* Multiple Stall Locations Manager */}
      <StallLocationsCard
        stalls={settings.stalls && settings.stalls.length > 0 ? settings.stalls : DEFAULT_STALLS}
        defaultBusinessWhatsapp={settings.businessWhatsapp}
        onUpdateStalls={handleUpdateStalls}
        onShowToast={onShowToast}
      />

      {/* GitHub Contents API Sync Card */}
      <GitHubSyncCard
        settings={settings}
        onUpdateSettings={async (updated) => {
          await saveStallSettings(updated);
          onRefreshData();
        }}
        onShowToast={onShowToast}
      />

      {/* Backup & Restore */}
      <DataBackupCard
        onShowToast={onShowToast}
        onRefreshData={onRefreshData}
      />
    </div>
  );
};
