import React, { useRef } from 'react';
import { getDB, getAllOrders, getAllPreOrders, getAllInventory, getAllMenuItems, getAllPresetBowls, getStallSettings, saveOrder, savePreOrder, saveMenuItem, savePresetBowl, saveStallSettings } from '../../services/db';
import { extractMenuImageUrl, normalizePublicMenuPayload } from '../../services/githubSync';
import { Button } from '../common/Button';
import { Download, Upload, FileSpreadsheet, Database } from 'lucide-react';

interface DataBackupCardProps {
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onRefreshData: () => void;
}

export const DataBackupCard: React.FC<DataBackupCardProps> = ({
  onShowToast,
  onRefreshData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJSON = async () => {
    try {
      const backup = {
        exportedAt: new Date().toISOString(),
        version: 1,
        settings: await getStallSettings(),
        menuItems: await getAllMenuItems(),
        presetBowls: await getAllPresetBowls(),
        inventory: await getAllInventory(),
        orders: await getAllOrders(),
        preOrders: await getAllPreOrders(),
      };

      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kondapur-salad-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onShowToast('success', 'Full database backup downloaded.');
    } catch (err: any) {
      onShowToast('error', `Backup failed: ${err.message}`);
    }
  };

  const handleExportCSV = async () => {
    try {
      const orders = await getAllOrders();
      if (orders.length === 0) {
        onShowToast('info', 'No orders available to export.');
        return;
      }

      const headers = ['Order ID', 'Date & Time', 'Bowl Type', 'Customer Tag', 'Payment Method', 'Price (₹)', 'Calories (kcal)', 'Protein (g)', 'Fiber (g)', 'Status'];
      const rows = orders.map(o => [
        o.id,
        new Date(o.timestamp).toLocaleString(),
        o.bowlType === 'preset' ? (o.presetBowlName || 'Preset') : 'Custom',
        `"${(o.customerTag || '').replace(/"/g, '""')}"`,
        o.paymentMethod,
        o.totalPrice,
        o.totalKcal,
        o.totalProtein,
        o.totalFiber,
        o.status,
      ]);

      const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kondapur-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onShowToast('success', 'Orders CSV exported.');
    } catch (err: any) {
      onShowToast('error', `CSV export failed: ${err.message}`);
    }
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (!Array.isArray(data.menuItems)) {
          throw new Error('Invalid JSON file: menuItems missing');
        }

        const isFullBackup = Array.isArray(data.orders);

        if (isFullBackup) {
          if (data.settings) await saveStallSettings(data.settings);
          for (const item of data.menuItems) {
            const img = extractMenuImageUrl(item);
            await saveMenuItem({ ...item, ...(img ? { imageUrl: img } : {}) });
          }
          for (const preset of data.presetBowls || []) {
            const img = extractMenuImageUrl(preset);
            await savePresetBowl({ ...preset, ...(img ? { imageUrl: img } : {}) });
          }
          for (const order of data.orders || []) await saveOrder(order);
          for (const preOrder of data.preOrders || []) await savePreOrder(preOrder);
          onShowToast('success', 'Full backup restored successfully!');
        } else {
          // Support importing standalone menu.json with optional image/photo fields
          const normalized = normalizePublicMenuPayload(data);
          for (const item of normalized.menuItems || []) await saveMenuItem(item);
          for (const preset of normalized.presetBowls || []) await savePresetBowl(preset);
          onShowToast('success', 'Menu & photos imported from menu.json!');
        }

        onRefreshData();
      } catch (err: any) {
        onShowToast('error', `Restore failed: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-emerald-300/60">
        <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
          <Database className="w-5 h-5 text-emerald-700" />
          <span>Database Backup & Reports</span>
        </h4>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCSV}
          icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          className="bg-white"
        >
          Export Orders to CSV
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={handleExportJSON}
          icon={<Download className="w-4 h-4 text-slate-600" />}
          className="bg-white"
        >
          Download JSON Backup
        </Button>

        <div>
          <input
            type="file"
            ref={fileInputRef}
            accept=".json"
            onChange={handleImportJSON}
            className="hidden"
          />
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={() => fileInputRef.current?.click()}
            icon={<Upload className="w-4 h-4 text-slate-600" />}
            className="bg-white"
          >
            Restore Backup (.json)
          </Button>
        </div>
      </div>
    </div>
  );
};
