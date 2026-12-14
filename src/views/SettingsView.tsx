import React, { useState } from 'react';
import {
  StallSettings,
  StallLocation,
  DEFAULT_STALLS,
  BRAND_NAME,
  DEFAULT_SHEETS_WEBAPP_URL,
} from '../types/settings';
import { saveStallSettings } from '../services/db';
import {
  getStoredSheetsConfig,
  saveStoredSheetsConfig,
  pullSheetIntoIndexedDB,
  pushAllLocalToSheets,
  syncSettingsToSheets,
} from '../services/sheetsSync';
import { StallLocationsCard } from '../components/settings/StallLocationsCard';
import { GitHubSyncCard } from '../components/settings/GitHubSyncCard';
import { DataBackupCard } from '../components/settings/DataBackupCard';
import { Button } from '../components/common/Button';
import {
  Store,
  Phone,
  IndianRupee,
  QrCode,
  ExternalLink,
  Save,
  RefreshCw,
  UploadCloud,
  Lock,
  Link2,
} from 'lucide-react';

interface SettingsViewProps {
  settings: StallSettings;
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onLockSession?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onRefreshData,
  onShowToast,
  onLockSession,
}) => {
  const initialSheetsConfig = getStoredSheetsConfig(settings);
  const [stallName, setStallName] = useState(settings.stallName);
  const [businessWhatsapp, setBusinessWhatsapp] = useState(settings.businessWhatsapp);
  const [upiVpa, setUpiVpa] = useState(settings.upiVpa);
  const [scaleModeEnabled, setScaleModeEnabled] = useState(settings.scaleModeEnabled);
  const [sheetsWebAppUrl, setSheetsWebAppUrl] = useState(initialSheetsConfig.url);
  const [isPullingSheets, setIsPullingSheets] = useState(false);
  const [isPushingSheets, setIsPushingSheets] = useState(false);

  const customerMenuUrl = `${window.location.origin}${window.location.pathname}#/menu`;

  const handleSaveStallInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: StallSettings = {
      ...settings,
      stallName: stallName.trim(),
      businessWhatsapp: businessWhatsapp.trim(),
      upiVpa: upiVpa.trim(),
      scaleModeEnabled,
      sheetsWebAppUrl: sheetsWebAppUrl.trim() || DEFAULT_SHEETS_WEBAPP_URL,
    };
    const res = await syncSettingsToSheets(updated);
    if (!res.ok && !res.offlineFallback) {
      return;
    }
    await saveStallSettings(updated);
    saveStoredSheetsConfig(updated.sheetsWebAppUrl || '');
    onRefreshData();
    onShowToast(
      'success',
      res.ok ? 'Stall info saved & synced to Google Sheets!' : 'Stall info saved locally (offline)!'
    );
  };

  const handleUpdateStalls = async (updatedStalls: StallLocation[]) => {
    const updated: StallSettings = {
      ...settings,
      stalls: updatedStalls,
    };
    const res = await syncSettingsToSheets(updated);
    if (!res.ok && !res.offlineFallback) {
      return;
    }
    await saveStallSettings(updated);
    onRefreshData();
  };

  const handleSaveSheetsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = sheetsWebAppUrl.trim() || DEFAULT_SHEETS_WEBAPP_URL;
    setSheetsWebAppUrl(cleanUrl);
    saveStoredSheetsConfig(cleanUrl);

    const updated: StallSettings = {
      ...settings,
      sheetsWebAppUrl: cleanUrl,
    };
    const res = await syncSettingsToSheets(updated);
    if (!res.ok && !res.offlineFallback) {
      return;
    }
    await saveStallSettings(updated);
    onRefreshData();
    onShowToast(
      res.ok ? 'success' : 'info',
      res.ok
        ? 'Google Sheets bridge connected & settings synced!'
        : 'Sheets URL saved locally (offline).'
    );
  };

  const handlePullFromSheets = async () => {
    setIsPullingSheets(true);
    try {
      const cleanUrl = sheetsWebAppUrl.trim() || DEFAULT_SHEETS_WEBAPP_URL;
      saveStoredSheetsConfig(cleanUrl);
      const res = await pullSheetIntoIndexedDB(cleanUrl);
      onRefreshData();
      onShowToast(
        'success',
        `Pulled ${res.ingredientsCount} ingredients, ${res.presetsCount} bowls, ${res.ordersCount} orders from Google Sheets.`
      );
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Could not pull from Google Sheets.'
      );
    } finally {
      setIsPullingSheets(false);
    }
  };

  const handlePushAllToSheets = async () => {
    setIsPushingSheets(true);
    try {
      const cleanUrl = sheetsWebAppUrl.trim() || DEFAULT_SHEETS_WEBAPP_URL;
      saveStoredSheetsConfig(cleanUrl);
      const updated: StallSettings = {
        ...settings,
        sheetsWebAppUrl: cleanUrl,
      };
      const res = await pushAllLocalToSheets(updated);
      await saveStallSettings(updated);
      onShowToast(
        'success',
        `Pushed ${res.ingredientsPushed} ingredients, ${res.presetsPushed} preset bowls, and ${res.ordersPushed} orders to Sheets!`
      );
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed pushing data to Google Sheets.'
      );
    } finally {
      setIsPushingSheets(false);
    }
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
        <div className="flex items-center justify-between pb-3 border-b border-emerald-300/60 gap-2 flex-wrap">
          <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-700" />
            <span>Stall & WhatsApp Settings</span>
          </h4>
          <span className="text-xs font-black text-emerald-900 bg-white border border-emerald-300 px-2.5 py-1 rounded-full">
            Brand: {BRAND_NAME}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Stall Name (Optional)
            </label>
            <input
              type="text"
              value={stallName}
              onChange={e => setStallName(e.target.value)}
              placeholder="e.g. Cult.fit Counter - Kondapur"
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

      {/* Google Sheets Live Bridge */}
      <form
        onSubmit={handleSaveSheetsConfig}
        className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 shadow-xs p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-emerald-700" />
              <span>Google Sheets Live Bridge</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Syncs menu prices, sold-out toggles, preset bowls, stock, and customer QR pre-orders across devices.
            </p>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white text-emerald-800 border border-emerald-200">
            Active Backend
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
              <Link2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Apps Script Web App URL</span>
            </label>
            <input
              type="url"
              required
              value={sheetsWebAppUrl}
              onChange={(e) => setSheetsWebAppUrl(e.target.value)}
              placeholder={DEFAULT_SHEETS_WEBAPP_URL}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                <Lock className="w-3.5 h-3.5" />
                <span>Session PIN Active</span>
              </span>
              {onLockSession && (
                <button
                  type="button"
                  onClick={onLockSession}
                  className="text-xs font-bold text-rose-700 hover:text-rose-800 underline underline-offset-2"
                >
                  Lock & Re-enter PIN
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="primary" type="submit" size="sm" icon={<Save className="w-4 h-4" />}>
                Save Bridge URL
              </Button>
              <Button
                variant="secondary"
                type="button"
                size="sm"
                onClick={handlePullFromSheets}
                disabled={isPullingSheets}
                icon={<RefreshCw className={`w-4 h-4 ${isPullingSheets ? 'animate-spin' : ''}`} />}
              >
                {isPullingSheets ? 'Pulling...' : 'Pull Sheet'}
              </Button>
              <Button
                variant="secondary"
                type="button"
                size="sm"
                onClick={handlePushAllToSheets}
                disabled={isPushingSheets}
                icon={<UploadCloud className="w-4 h-4" />}
              >
                {isPushingSheets ? 'Pushing...' : 'Push All'}
              </Button>
            </div>
          </div>
        </div>
      </form>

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
