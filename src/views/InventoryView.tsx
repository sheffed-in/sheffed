import React, { useState } from 'react';
import { MenuItem } from '../types/menu';
import { InventoryItem, InventoryLog } from '../types/inventory';
import { StockTable } from '../components/inventory/StockTable';
import { BatchStockModal } from '../components/inventory/BatchStockModal';
import { WastageModal } from '../components/inventory/WastageModal';
import { updateInventoryStock } from '../services/db';
import { syncIngredientToSheets, logInventoryToSheets } from '../services/sheetsSync';
import { Package, AlertTriangle, CheckCircle, ShieldAlert } from 'lucide-react';

interface InventoryViewProps {
  menuItems: MenuItem[];
  inventoryMap: Map<string, InventoryItem>;
  inventoryLogs: InventoryLog[];
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  menuItems,
  inventoryMap,
  inventoryLogs,
  onRefreshData,
  onShowToast,
}) => {
  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [isWastageOpen, setIsWastageOpen] = useState(false);

  // Calculate quick summary metrics
  const totalItems = menuItems.length;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const item of menuItems) {
    const inv = inventoryMap.get(item.id);
    const stock = inv?.currentStock ?? 0;
    if (stock <= 0) outOfStockCount++;
    else if (stock <= 300) lowStockCount++;
  }

  const handleAddStock = async (itemId: string, addQty: number, itemName: string, note?: string) => {
    const existing = inventoryMap.get(itemId);
    const current = existing ? existing.currentStock : 0;
    const newStock = current + addQty;
    const matchedMenu = menuItems.find((m) => m.id === itemId);

    if (matchedMenu) {
      const sheetRes = await syncIngredientToSheets(matchedMenu, {
        itemId,
        currentStock: Math.max(0, newStock),
        minThreshold: existing?.minThreshold ?? 300,
        unit: existing?.unit ?? 'g',
        lastUpdated: new Date().toISOString(),
      });
      if (!sheetRes.ok && !sheetRes.offlineFallback) return;
      await logInventoryToSheets({
        id: `log-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        itemId,
        itemName,
        deltaQty: addQty,
        unit: existing?.unit ?? 'g',
        type: 'restock',
        note,
      });
    }

    await updateInventoryStock(itemId, newStock, 'restock', addQty, itemName, undefined, note);
    onRefreshData();
    onShowToast('success', `Added +${addQty}g stock for ${itemName}.`);
  };

  const handleLogWastage = async (itemId: string, wasteQty: number, itemName: string, reason: string) => {
    const existing = inventoryMap.get(itemId);
    const current = existing ? existing.currentStock : 0;
    const newStock = Math.max(0, current - wasteQty);
    const matchedMenu = menuItems.find((m) => m.id === itemId);

    if (matchedMenu) {
      const sheetRes = await syncIngredientToSheets(matchedMenu, {
        itemId,
        currentStock: Math.max(0, newStock),
        minThreshold: existing?.minThreshold ?? 300,
        unit: existing?.unit ?? 'g',
        lastUpdated: new Date().toISOString(),
      });
      if (!sheetRes.ok && !sheetRes.offlineFallback) return;
      await logInventoryToSheets({
        id: `log-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        itemId,
        itemName,
        deltaQty: -wasteQty,
        unit: existing?.unit ?? 'g',
        type: 'wastage',
        note: reason,
      });
    }

    await updateInventoryStock(itemId, newStock, 'wastage', -wasteQty, itemName, undefined, reason);
    onRefreshData();
    onShowToast('info', `Recorded ${wasteQty}g wastage for ${itemName}.`);
  };

  const handleQuickAdd = async (itemId: string, addQty: number, itemName: string) => {
    const existing = inventoryMap.get(itemId);
    const current = existing ? existing.currentStock : 0;
    const newStock = current + addQty;
    const matchedMenu = menuItems.find((m) => m.id === itemId);

    if (matchedMenu) {
      const sheetRes = await syncIngredientToSheets(matchedMenu, {
        itemId,
        currentStock: Math.max(0, newStock),
        minThreshold: existing?.minThreshold ?? 300,
        unit: existing?.unit ?? 'g',
        lastUpdated: new Date().toISOString(),
      });
      if (!sheetRes.ok && !sheetRes.offlineFallback) return;
      await logInventoryToSheets({
        id: `log-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        itemId,
        itemName,
        deltaQty: addQty,
        unit: existing?.unit ?? 'g',
        type: 'restock',
        note: 'Quick restock',
      });
    }

    await updateInventoryStock(itemId, newStock, 'restock', addQty, itemName, undefined, 'Quick restock');
    onRefreshData();
    onShowToast('success', `+${addQty} added to ${itemName}`);
  };

  return (
    <div className="space-y-4">
      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{totalItems}</div>
            <div className="text-xs font-semibold text-slate-500">Tracked Ingredients</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            lowStockCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
          }`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{lowStockCount}</div>
            <div className="text-xs font-semibold text-slate-500">Low Stock Alert (&le;300g)</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            outOfStockCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
          }`}>
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{outOfStockCount}</div>
            <div className="text-xs font-semibold text-slate-500">Out of Stock</div>
          </div>
        </div>
      </div>

      {/* Main Stock Table */}
      <StockTable
        items={menuItems}
        inventoryMap={inventoryMap}
        logs={inventoryLogs}
        onOpenBatchModal={() => setIsBatchOpen(true)}
        onOpenWastageModal={() => setIsWastageOpen(true)}
        onQuickAdd={handleQuickAdd}
      />

      {/* Modals */}
      <BatchStockModal
        isOpen={isBatchOpen}
        onClose={() => setIsBatchOpen(false)}
        items={menuItems}
        inventoryMap={inventoryMap}
        onAddStock={handleAddStock}
      />

      <WastageModal
        isOpen={isWastageOpen}
        onClose={() => setIsWastageOpen(false)}
        items={menuItems}
        inventoryMap={inventoryMap}
        onLogWastage={handleLogWastage}
      />
    </div>
  );
};
