import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { MenuItem } from '../../types/menu';
import { InventoryItem } from '../../types/inventory';
import { Trash2 } from 'lucide-react';

interface WastageModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: MenuItem[];
  inventoryMap: Map<string, InventoryItem>;
  onLogWastage: (itemId: string, wasteQty: number, itemName: string, reason: string) => void;
}

export const WastageModal: React.FC<WastageModalProps> = ({
  isOpen,
  onClose,
  items,
  inventoryMap,
  onLogWastage,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string>(items[0]?.id || '');
  const [wasteQty, setWasteQty] = useState<number>(100);
  const [reason, setReason] = useState<string>('Prep trimming / wilted');

  const selectedItem = items.find(i => i.id === selectedItemId);
  const currentInv = selectedItemId ? inventoryMap.get(selectedItemId) : undefined;
  const unit = selectedItem?.unit === 'ml' ? 'ml' : 'g';

  const commonReasons = [
    'Prep trimming / wilted greens',
    'Shelf-life expired',
    'Accidental spill / dropped',
    'Customer return / remade',
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || wasteQty <= 0) return;
    onLogWastage(selectedItem.id, wasteQty, selectedItem.name, reason);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Log Stock Wastage / Trimming">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-bold text-slate-600 block mb-1">
            Ingredient
          </label>
          <select
            value={selectedItemId}
            onChange={e => setSelectedItemId(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            {items.map(item => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        {selectedItem && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs flex justify-between items-center">
            <span className="text-slate-600">Current Stock:</span>
            <span className="font-bold text-slate-800 text-sm">
              {currentInv?.currentStock || 0} {unit}
            </span>
          </div>
        )}

        <div>
          <label className="text-xs font-bold text-slate-600 block mb-1">
            Quantity Wasted ({unit})
          </label>
          <input
            type="number"
            min="5"
            step="5"
            required
            value={wasteQty}
            onChange={e => setWasteQty(Number(e.target.value))}
            className="w-full px-3 py-2 text-base font-bold bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600 block mb-1">
            Reason
          </label>
          <select
            value={reason}
            onChange={e => setReason(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 mb-2"
          >
            {commonReasons.map(r => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose} fullWidth>
            Cancel
          </Button>
          <Button variant="danger" type="submit" fullWidth icon={<Trash2 className="w-4 h-4" />}>
            Deduct {wasteQty}{unit} Wastage
          </Button>
        </div>
      </form>
    </Modal>
  );
};
