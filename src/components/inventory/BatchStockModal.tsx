import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { MenuItem } from '../../types/menu';
import { InventoryItem } from '../../types/inventory';
import { PlusCircle } from 'lucide-react';

interface BatchStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: MenuItem[];
  inventoryMap: Map<string, InventoryItem>;
  onAddStock: (itemId: string, addQty: number, itemName: string, note?: string) => void;
}

export const BatchStockModal: React.FC<BatchStockModalProps> = ({
  isOpen,
  onClose,
  items,
  inventoryMap,
  onAddStock,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string>(items[0]?.id || '');
  const [addQty, setAddQty] = useState<number>(1000);
  const [note, setNote] = useState<string>('Morning opening prep');

  const selectedItem = items.find(i => i.id === selectedItemId);
  const currentInv = selectedItemId ? inventoryMap.get(selectedItemId) : undefined;
  const unit = selectedItem?.unit === 'ml' ? 'ml' : 'g';

  const quickAdds = [
    { label: '+250g', val: 250 },
    { label: '+500g', val: 500 },
    { label: '+1000g (1kg)', val: 1000 },
    { label: '+2000g (2kg)', val: 2000 },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || addQty <= 0) return;
    onAddStock(selectedItem.id, addQty, selectedItem.name, note);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Opening / Restock Batch">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-bold text-slate-600 block mb-1">
            Select Ingredient
          </label>
          <select
            value={selectedItemId}
            onChange={e => setSelectedItemId(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            {items.map(item => {
              const current = inventoryMap.get(item.id)?.currentStock || 0;
              return (
                <option key={item.id} value={item.id}>
                  {item.name} (Current: {current}{item.unit === 'ml' ? 'ml' : 'g'})
                </option>
              );
            })}
          </select>
        </div>

        {selectedItem && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs flex justify-between items-center">
            <span className="text-slate-600">Current Stock in Box:</span>
            <span className="font-bold text-slate-800 text-sm">
              {currentInv?.currentStock || 0} {unit}
            </span>
          </div>
        )}

        <div>
          <label className="text-xs font-bold text-slate-600 block mb-1">
            Quantity to Add ({unit})
          </label>
          <input
            type="number"
            min="10"
            step="10"
            required
            value={addQty}
            onChange={e => setAddQty(Number(e.target.value))}
            className="w-full px-3 py-2 text-base font-bold bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />

          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {quickAdds.map(q => (
              <button
                key={q.val}
                type="button"
                onClick={() => setAddQty(q.val)}
                className={`py-1.5 text-xs font-bold rounded-lg border transition-all ${
                  addQty === q.val
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600 block mb-1">
            Batch Note
          </label>
          <input
            type="text"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="e.g. Fresh Paneer batch from dairy"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose} fullWidth>
            Cancel
          </Button>
          <Button variant="primary" type="submit" fullWidth icon={<PlusCircle className="w-4 h-4" />}>
            Add {addQty}{unit} Stock
          </Button>
        </div>
      </form>
    </Modal>
  );
};
