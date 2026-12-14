import React, { useState, useEffect } from 'react';
import { MenuItem, PresetBowl } from './types/menu';
import { InventoryItem, InventoryLog } from './types/inventory';
import { Order, PreOrder } from './types/order';
import { StallSettings, DEFAULT_SETTINGS, BRAND_NAME } from './types/settings';
import {
  initDatabase,
  getAllMenuItems,
  getAllPresetBowls,
  getAllInventory,
  getAllInventoryLogs,
  getAllOrders,
  getAllPreOrders,
  getStallSettings,
} from './services/db';

import { POSView } from './views/POSView';
import { OrdersView } from './views/OrdersView';
import { IngredientsView } from './views/IngredientsView';
import { DailySummaryView } from './views/DailySummaryView';
import { SettingsView } from './views/SettingsView';
import { CustomerMenuView } from './views/CustomerMenuView';
import { ToastContainer, ToastMessage } from './components/common/Toast';

import {
  Salad,
  ClipboardList,
  Carrot,
  TrendingUp,
  Settings as SettingsIcon,
  ExternalLink,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { PinLockModal } from './components/common/PinLockModal';
import {
  pullSheetIntoIndexedDB,
  getSessionPin,
  clearSessionPin,
  subscribeSheetsAuthError,
} from './services/sheetsSync';

type TabType = 'pos' | 'orders' | 'ingredients' | 'summary' | 'settings';

export const App: React.FC = () => {
  // Hash routing detector
  const [currentHash, setCurrentHash] = useState<string>(window.location.hash);

  useEffect(() => {
    const handleHashChange = () => setCurrentHash(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Is Customer QR Menu route?
  const isCustomerRoute = currentHash.startsWith('#/menu');

  // Operator App State
  const [activeTab, setActiveTab] = useState<TabType>('pos');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [presets, setPresets] = useState<PresetBowl[]>([]);
  const [inventoryMap, setInventoryMap] = useState<Map<string, InventoryItem>>(new Map());
  const [inventoryLogs, setInventoryLogs] = useState<InventoryLog[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [preOrders, setPreOrders] = useState<PreOrder[]>([]);
  const [settings, setSettings] = useState<StallSettings>(DEFAULT_SETTINGS);
  const [isDBReady, setIsDBReady] = useState(false);

  // Toast notifications & PIN Lock state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [isOperatorUnlocked, setIsOperatorUnlocked] = useState<boolean>(() => Boolean(getSessionPin()));
  const [pinLockError, setPinLockError] = useState<string>('');

  const showToast = (
    type: 'success' | 'error' | 'info',
    text: string,
    actionLabel?: string,
    onAction?: () => void
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newToast: ToastMessage = { id, type, text, actionLabel, onAction };
    setToasts(prev => [...prev.slice(-4), newToast]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Load all local data from IndexedDB
  const refreshData = async () => {
    try {
      const [items, pBowls, inv, logs, ords, preOrds, sett] = await Promise.all([
        getAllMenuItems(),
        getAllPresetBowls(),
        getAllInventory(),
        getAllInventoryLogs(),
        getAllOrders(),
        getAllPreOrders(),
        getStallSettings(),
      ]);

      setMenuItems(items);
      setPresets(pBowls);
      setInventoryMap(new Map(inv.map(i => [i.itemId, i])));
      setInventoryLogs(logs);
      setOrders(ords);
      setPreOrders(preOrds);
      setSettings(sett);
    } catch (err) {
      console.error('Error refreshing local data:', err);
    }
  };

  // Mount effect to initialize DB
  const handleSyncFromSheets = async (silent = false) => {
    setIsSyncingSheets(true);
    try {
      const result = await pullSheetIntoIndexedDB();
      await refreshData();
      if (!silent) {
        showToast(
          'success',
          `Synced from Google Sheets (${result.ingredientsCount} items, ${result.ordersCount} orders).`
        );
      }
    } catch (err) {
      if (!silent) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Failed to sync with Google Sheets.'
        );
      }
    } finally {
      setIsSyncingSheets(false);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeSheetsAuthError((errMsg) => {
      setPinLockError(errMsg);
      setIsOperatorUnlocked(false);
      showToast('error', errMsg);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isCustomerRoute) {
      setIsOperatorUnlocked(Boolean(getSessionPin()));
    }
  }, [isCustomerRoute]);

  const handleUnlockCounter = () => {
    setPinLockError('');
    setIsOperatorUnlocked(true);
    void handleSyncFromSheets(true);
  };

  const handleLockCounter = () => {
    clearSessionPin();
    setPinLockError('');
    setIsOperatorUnlocked(false);
  };

  useEffect(() => {
    async function setup() {
      await initDatabase();
      await refreshData();
      setIsDBReady(true);
      // Background pull from Google Sheets when operator session is unlocked
      if (!window.location.hash.startsWith('#/menu') && getSessionPin()) {
        void handleSyncFromSheets(true);
      }
    }
    setup();
  }, []);

  // If customer QR route, render CustomerMenuView in complete isolation without PIN prompt
  if (isCustomerRoute) {
    return <CustomerMenuView />;
  }

  // Lock all non-menu operator views behind Partner PIN popup
  if (!isOperatorUnlocked) {
    return (
      <div className="min-h-screen bg-emerald-950 font-sans">
        <PinLockModal
          isOpen={true}
          initialError={pinLockError}
          sheetsUrl={settings.sheetsWebAppUrl}
          onUnlock={handleUnlockCounter}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // Pending count for preorders badge
  const pendingPreOrdersCount = preOrders.filter(p => p.orderStatus === 'Pending').length;

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans pb-20 lg:pb-6">
      {/* Top Header Bar for Stall Operator App */}
      <header className="bg-emerald-950 text-white shadow-sm border-b border-emerald-900 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-xl shrink-0">
              🥗
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-[-0.02em] leading-tight text-white">
                {BRAND_NAME}
              </h1>
              {settings.stallName && (
                <p className="text-[11px] font-semibold text-emerald-300/90 leading-tight truncate max-w-[180px] sm:max-w-xs">
                  {settings.stallName}
                </p>
              )}
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-1 bg-emerald-900/60 p-1.5 rounded-2xl border border-emerald-800/80">
            <button
              type="button"
              onClick={() => setActiveTab('pos')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'pos'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-emerald-100 hover:bg-emerald-800/50'
              }`}
            >
              <Salad className="w-4 h-4" />
              <span>Counter</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all relative ${
                activeTab === 'orders'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-emerald-100 hover:bg-emerald-800/50'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Orders</span>
              {pendingPreOrdersCount > 0 && (
                <span className="bg-amber-400 text-slate-950 font-black text-[10px] px-1.5 py-0.2 rounded-full">
                  {pendingPreOrdersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ingredients')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'ingredients'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-emerald-100 hover:bg-emerald-800/50'
              }`}
            >
              <Carrot className="w-4 h-4" />
              <span>Ingredients</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'summary'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-emerald-100 hover:bg-emerald-800/50'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>Summary</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'settings'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-emerald-100 hover:bg-emerald-800/50'
              }`}
            >
              <SettingsIcon className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSyncFromSheets(false)}
              disabled={isSyncingSheets}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-emerald-100 hover:text-white text-xs font-bold border border-emerald-700/60 transition-colors shrink-0"
              title="Sync live menu, stock & QR pre-orders from Google Sheets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isSyncingSheets ? 'Syncing' : 'Sync'}</span>
            </button>

            <button
              type="button"
              onClick={handleLockCounter}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-900 hover:bg-rose-900/80 text-emerald-100 hover:text-white text-xs font-bold border border-emerald-700/60 hover:border-rose-500/50 transition-colors shrink-0"
              title="Lock Counter & Clear Session PIN"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>

            {/* Quick QR Menu Preview Link */}
            <a
              href="#/menu"
              onClick={(e) => {
                e.preventDefault();
                const targetUrl = new URL('#/menu', window.location.href).href;
                const win = window.open(targetUrl, '_blank', 'noopener,noreferrer');
                if (!win || win.closed || typeof win.closed === 'undefined') {
                  window.location.hash = '#/menu';
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-emerald-200 hover:text-white text-xs font-bold border border-emerald-700/60 transition-colors shrink-0"
              title="Open Customer QR Menu"
            >
              <span>QR Menu</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto w-full px-4 pt-4 flex-1">
        {!isDBReady ? (
          <div className="py-24 text-center space-y-2">
            <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600">Initializing Local Counter Database...</p>
          </div>
        ) : (
          <>
            {activeTab === 'pos' && (
              <POSView
                menuItems={menuItems}
                presets={presets}
                inventoryMap={inventoryMap}
                onRefreshData={refreshData}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'orders' && (
              <OrdersView
                orders={orders}
                preOrders={preOrders}
                menuItems={menuItems}
                presets={presets}
                stalls={settings.stalls}
                onRefreshData={refreshData}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'ingredients' && (
              <IngredientsView
                menuItems={menuItems}
                presets={presets}
                onRefreshData={refreshData}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'summary' && (
              <DailySummaryView
                orders={orders}
                menuItems={menuItems}
                inventoryMap={inventoryMap}
                onRefreshData={refreshData}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onRefreshData={refreshData}
                onShowToast={showToast}
                onLockSession={handleLockCounter}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Phones) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1 shadow-lg">
        <div className="flex items-center justify-around max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'pos' ? 'text-emerald-700 font-bold' : 'text-slate-500'
            }`}
          >
            <Salad className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Counter</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition-all relative ${
              activeTab === 'orders' ? 'text-emerald-700 font-bold' : 'text-slate-500'
            }`}
          >
            <ClipboardList className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Orders</span>
            {pendingPreOrdersCount > 0 && (
              <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ingredients')}
            className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'ingredients' ? 'text-emerald-700 font-bold' : 'text-slate-500'
            }`}
          >
            <Carrot className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Ingredients</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'summary' ? 'text-emerald-700 font-bold' : 'text-slate-500'
            }`}
          >
            <TrendingUp className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Summary</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'settings' ? 'text-emerald-700 font-bold' : 'text-slate-500'
            }`}
          >
            <SettingsIcon className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Settings</span>
          </button>
        </div>
      </nav>

      {/* Floating Global Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
