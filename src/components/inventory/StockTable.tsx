import React, { useState } from 'react';
import { MenuItem } from '../../types/menu';
import { InventoryItem, InventoryLog } from '../../types/inventory';
import { Badge } from '../common/Badge';
import { AlertTriangle, Plus, Trash2, History } from 'lucide-react';

interface StockTableProps {
  items: MenuItem[];
  inventoryMap: Map<string, InventoryItem>;
  logs: InventoryLog[];
  onOpenBatchModal: () => void;
  onOpenWastageModal: () => void;
  onQuickAdd: (itemId: string, addQty: number, itemName: string) => void;
}

export const StockTable: React.FC<StockTableProps> = ({
  items,
  inventoryMap,
  logs,
  onOpenBatchModal,
  onOpenWastageModal,
  onQuickAdd,
}) => {
  const [activeTab, setActiveTab] = useState<'inventory' | 'logs'>('inventory');

  return (
    <div className="space-y-4">
      {/* Top action row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'inventory'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Live Stock Table
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'logs'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Inventory Audit Logs</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenWastageModal}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Log Wastage</span>
          </button>
          <button
            type="button"
            onClick={onOpenBatchModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Batch Stock</span>
          </button>
        </div>
      </div>

      {activeTab === 'inventory' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Ingredient</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Current Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Quick Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map(item => {
                  const inv = inventoryMap.get(item.id);
                  const currentStock = inv?.currentStock ?? 0;
                  const unit = item.unit === 'ml' ? 'ml' : 'g';
                  const isLow = currentStock <= 300 && currentStock > 0;
                  const isOut = currentStock <= 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {item.name}
                        <div className="text-[11px] text-slate-400 font-normal">
                          ₹{item.price} per {item.servingSizeDisplay}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="capitalize text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-extrabold text-slate-900 text-base">
                          {currentStock}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">{unit}</span>
                      </td>
                      <td className="py-3 px-4">
                        {item.isSoldOut ? (
                          <Badge variant="red" size="sm">Sold Out</Badge>
                        ) : isOut ? (
                          <Badge variant="red" size="sm">Out of Stock</Badge>
                        ) : isLow ? (
                          <div className="flex items-center gap-1 text-amber-700 text-xs font-bold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Low Stock</span>
                          </div>
                        ) : (
                          <Badge variant="green" size="sm">Healthy</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onQuickAdd(item.id, 500, item.name)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-colors"
                          >
                            +500{unit}
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAdd(item.id, 1000, item.name)}
                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-lg transition-colors"
                          >
                            +1000{unit}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Inventory Logs Table */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <h4 className="font-bold text-sm text-slate-800">Recent Inventory Changes</h4>
            <span className="text-xs text-slate-500">Auto-recorded from sales & prep</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {logs.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                No logs recorded yet.
              </div>
            ) : (
              logs.slice(0, 50).map(log => {
                const isDeduction = log.deltaQty < 0;
                return (
                  <div key={log.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-slate-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{log.itemName}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          log.type === 'sale'
                            ? 'bg-blue-50 text-blue-700'
                            : log.type === 'wastage'
                            ? 'bg-rose-50 text-rose-700'
                            : log.type === 'undo_order'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {log.type}
                        </span>
                      </div>
                      <div className="text-slate-400 text-[11px] mt-0.5">
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {log.note || ''}
                      </div>
                    </div>

                    <div className={`font-black text-sm ${isDeduction ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {isDeduction ? log.deltaQty : `+${log.deltaQty}`} {log.unit}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
