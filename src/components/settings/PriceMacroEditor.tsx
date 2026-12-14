import React, { useState } from 'react';
import { MenuItem, IngredientCategory } from '../../types/menu';
import { calculateIngredientEconomics, formatRupeeAmount } from '../../services/macroCalculator';
import { compressImageFile } from '../../services/imageCompression';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import {
  Edit3,
  Check,
  X,
  Trash2,
  Plus,
  Search,
  Salad,
  Dumbbell,
  Carrot,
  Sparkles,
  Droplets,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';

const renderEconomicsPreview = (form: {
  unit?: string;
  servingSize?: number;
  servingMeasurement?: number;
  servingMeasurementUnit?: 'g' | 'ml';
  price?: number;
  purchasePrice?: number;
  purchaseQuantity?: number;
}) => {
  const econ = calculateIngredientEconomics(form);
  const unit = form.unit || 'g';
  const sellingRate = Math.max(0, Number(form.price) || 0);

  if (!econ.hasServingMeasurement && !econ.hasPurchasePrice) {
    return (
      <div className="px-2.5 py-1.5 rounded-lg bg-slate-100/80 border border-slate-200/80 text-[11px] text-slate-500 font-medium">
        <strong>--</strong> • Enter Purchase Price (₹) and Pack {econ.servingMeasurementUnit} to preview cost & profit.
      </div>
    );
  }

  if (!econ.hasServingMeasurement) {
    return (
      <div className="px-2.5 py-1.5 rounded-lg bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900 font-medium">
        <strong>--</strong> • Enter actual g/ml for 1 {unit} (e.g., 35) to compute cost & profit.
      </div>
    );
  }

  if (!econ.hasPurchasePrice) {
    return (
      <div className="px-2.5 py-1.5 rounded-lg bg-slate-100/80 border border-slate-200/80 text-[11px] text-slate-500 font-medium">
        <strong>--</strong> • Enter Purchase Price (₹) & Pack ({econ.servingMeasurementUnit}) to preview per {econ.servingMeasurement}{econ.servingMeasurementUnit} profit.
      </div>
    );
  }

  return (
    <div
      className={`px-2.5 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
        econ.isLoss
          ? 'bg-rose-50/90 border-rose-200 text-rose-900'
          : 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
      }`}
    >
      <div className="flex items-center gap-2.5 flex-wrap">
        <span>
          Cost/{econ.servingMeasurement}{econ.servingMeasurementUnit}: <strong className="font-black">₹{formatRupeeAmount(econ.costPerServing)}</strong>
        </span>
        <span className="opacity-40">|</span>
        <span>
          Rate: <strong className="font-black">₹{formatRupeeAmount(sellingRate)}</strong>
        </span>
      </div>

      <span
        className={`font-black ${
          econ.isLoss
            ? 'text-rose-700'
            : econ.profitPerServing === 0
            ? 'text-slate-600'
            : 'text-emerald-700'
        }`}
      >
        {econ.isLoss
          ? `Loss -₹${formatRupeeAmount(Math.abs(econ.profitPerServing))} (${econ.marginPercent}%)`
          : `Profit +₹${formatRupeeAmount(econ.profitPerServing)} (${econ.marginPercent}%)`}
      </span>
    </div>
  );
};

interface CostSectionProps {
  form: {
    unit?: 'g' | 'ml' | 'serving' | 'scoop';
    servingSize?: number;
    servingMeasurement?: number;
    servingMeasurementUnit?: 'g' | 'ml';
    price?: number;
    purchasePrice?: number;
    purchaseQuantity?: number;
  };
  onChange: (patch: Partial<MenuItem>) => void;
}

const CostTrackingFields: React.FC<CostSectionProps> = ({ form, onChange }) => {
  const unit = form.unit || 'g';
  const isDirectMetric = unit === 'g' || unit === 'ml';
  const measureUnit: 'g' | 'ml' = isDirectMetric ? (unit as 'g' | 'ml') : (form.servingMeasurementUnit || 'g');
  const servingWeightVal = isDirectMetric ? form.servingSize : form.servingMeasurement;

  return (
    <div className="space-y-2">
      <div className={`grid grid-cols-1 ${isDirectMetric ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2`}>
        {/* Show actual g/ml per serving ONLY when unit is scoop or serving (no duplicate when already g or ml) */}
        {!isDirectMetric && (
          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">
              1 {unit} = g/ml *
            </label>
            <div className="flex gap-1">
              <input
                type="number"
                min="0.1"
                step="0.5"
                value={form.servingMeasurement ?? ''}
                onChange={e =>
                  onChange({
                    servingMeasurement:
                      e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                  })
                }
                placeholder="e.g. 35"
                className="w-2/3 px-2.5 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              />
              <select
                value={measureUnit}
                onChange={e => onChange({ servingMeasurementUnit: e.target.value as 'g' | 'ml' })}
                className="w-1/3 px-1.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
              >
                <option value="g">g</option>
                <option value="ml">ml</option>
              </select>
            </div>
          </div>
        )}

        {/* Purchase Price (₹) */}
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">
            Purchase Price (₹)
          </label>
          <div className="relative">
            <span className="absolute left-2.5 top-1.5 font-bold text-slate-500 text-xs sm:text-sm">₹</span>
            <input
              type="number"
              min="0"
              step="0.5"
              value={form.purchasePrice ?? ''}
              onChange={e =>
                onChange({
                  purchasePrice:
                    e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                })
              }
              placeholder="e.g. 200"
              className="w-full pl-6 pr-2.5 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        {/* Purchased Pack/Batch Weight or Volume (g/ml) */}
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">
            Purchased Pack ({measureUnit})
          </label>
          <div className="relative">
            <input
              type="number"
              min="1"
              step="1"
              value={form.purchaseQuantity ?? ''}
              onChange={e =>
                onChange({
                  purchaseQuantity:
                    e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                })
              }
              placeholder={
                servingWeightVal && servingWeightVal > 0
                  ? `Default: ${servingWeightVal}${measureUnit}`
                  : `e.g. 500${measureUnit}`
              }
              className="w-full pl-2.5 pr-8 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
            />
            <span className="absolute right-2.5 top-1.5 text-[11px] font-bold text-slate-400">
              {measureUnit}
            </span>
          </div>
        </div>
      </div>

      {renderEconomicsPreview(form)}
    </div>
  );
};

interface PriceMacroEditorProps {
  items: MenuItem[];
  onSaveItem: (item: MenuItem) => Promise<boolean> | boolean | void;
  onDeleteItem: (itemId: string) => Promise<void> | void;
  onAddNewItem: (item: MenuItem) => Promise<boolean> | boolean | void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const PriceMacroEditor: React.FC<PriceMacroEditorProps> = ({
  items,
  onSaveItem,
  onDeleteItem,
  onAddNewItem,
  onShowToast,
}) => {
  const [activeCategory, setActiveCategory] = useState<IngredientCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<MenuItem | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<MenuItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New item form state
  const [newItemForm, setNewItemForm] = useState<Partial<MenuItem>>({
    name: '',
    category: 'veggie',
    unit: 'g',
    servingSize: 50,
    servingMeasurement: undefined,
    servingMeasurementUnit: 'g',
    price: 20,
    purchasePrice: undefined,
    purchaseQuantity: undefined,
    kcal: 20,
    protein: 1.0,
    fiber: 1.0,
    active: true,
    isSoldOut: false,
    highlight: '',
  });

  const categories: { id: IngredientCategory | 'all'; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All Items', icon: <Salad className="w-3.5 h-3.5" /> },
    { id: 'protein', label: 'Proteins', icon: <Dumbbell className="w-3.5 h-3.5" /> },
    { id: 'base', label: 'Bases & Greens', icon: <Salad className="w-3.5 h-3.5" /> },
    { id: 'veggie', label: 'Veggies', icon: <Carrot className="w-3.5 h-3.5" /> },
    { id: 'topping', label: 'Toppings', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'dressing', label: 'Hung Curd Dressings', icon: <Droplets className="w-3.5 h-3.5" /> },
  ];

  const filteredItems = items.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    return matchesCategory && matchesSearch;
  });

  const handleStartEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditForm({ ...item });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm(null);
  };

  const handleSaveEdit = async () => {
    if (!editForm || !editForm.name.trim()) {
      onShowToast('error', 'Ingredient name cannot be empty.');
      return;
    }

    const isDirectMetric = editForm.unit === 'g' || editForm.unit === 'ml';
    const parsedServingMeasurement = isDirectMetric
      ? undefined
      : editForm.servingMeasurement !== undefined && Number(editForm.servingMeasurement) > 0
      ? Number(editForm.servingMeasurement)
      : undefined;
    const parsedPurchasePrice =
      editForm.purchasePrice !== undefined && !Number.isNaN(Number(editForm.purchasePrice))
        ? Math.max(0, Number(editForm.purchasePrice))
        : undefined;
    const parsedPurchaseQty =
      editForm.purchaseQuantity !== undefined && Number(editForm.purchaseQuantity) > 0
        ? Number(editForm.purchaseQuantity)
        : undefined;
    const finalServingSize = Math.max(1, Number(editForm.servingSize) || 50);

    const updated: MenuItem = {
      ...editForm,
      name: editForm.name.trim(),
      servingSize: finalServingSize,
      servingSizeDisplay:
        editForm.unit === 'scoop' || editForm.unit === 'serving'
          ? `${finalServingSize} ${editForm.unit}`
          : `${finalServingSize}${editForm.unit}`,
      servingMeasurement: parsedServingMeasurement,
      servingMeasurementUnit: isDirectMetric ? undefined : (editForm.servingMeasurementUnit || 'g'),
      price: Math.max(0, Number(editForm.price) || 0),
      purchasePrice: parsedPurchasePrice,
      purchaseQuantity: parsedPurchasePrice !== undefined ? parsedPurchaseQty : undefined,
      kcal: Math.max(0, Number(editForm.kcal) || 0),
      protein: Math.max(0, Number(Number(editForm.protein).toFixed(1)) || 0),
      fiber: Math.max(0, Number(Number(editForm.fiber).toFixed(1)) || 0),
    };

    const ok = await onSaveItem(updated);
    if (ok === false) return;
    setEditingId(null);
    setEditForm(null);
    onShowToast('success', `Saved changes for ${updated.name}.`);
  };

  const handleToggleSoldOut = async (item: MenuItem) => {
    const updated: MenuItem = {
      ...item,
      isSoldOut: !item.isSoldOut,
    };
    const ok = await onSaveItem(updated);
    if (ok === false) return;
    onShowToast(
      updated.isSoldOut ? 'info' : 'success',
      `${item.name} is now marked ${updated.isSoldOut ? 'SOLD OUT' : 'AVAILABLE'}.`
    );
  };

  const handleImageFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    isEdit: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onShowToast('error', 'Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    try {
      const compressed = await compressImageFile(file);
      if (isEdit && editForm) {
        setEditForm({ ...editForm, imageUrl: compressed });
      } else {
        setNewItemForm(prev => ({ ...prev, imageUrl: compressed }));
      }
      onShowToast('success', 'Ingredient photo attached.');
    } catch (err) {
      console.error('Image compression failed:', err);
      onShowToast('error', 'Could not process image.');
    }
  };

  const handleClearImage = (isEdit: boolean) => {
    if (isEdit && editForm) {
      setEditForm({ ...editForm, imageUrl: undefined });
    } else {
      setNewItemForm(prev => ({ ...prev, imageUrl: undefined }));
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirmItem) return;
    onDeleteItem(deleteConfirmItem.id);
    onShowToast('info', `Deleted ${deleteConfirmItem.name} from menu.`);
    setDeleteConfirmItem(null);
  };

  const handleCreateNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemForm.name?.trim()) return;

    const unit = newItemForm.unit || 'g';
    const isDirectMetric = unit === 'g' || unit === 'ml';
    const servingSize = Math.max(1, Number(newItemForm.servingSize) || 50);
    const parsedServingMeasurement = isDirectMetric
      ? undefined
      : newItemForm.servingMeasurement !== undefined && Number(newItemForm.servingMeasurement) > 0
      ? Number(newItemForm.servingMeasurement)
      : undefined;
    const parsedPurchasePrice =
      newItemForm.purchasePrice !== undefined && !Number.isNaN(Number(newItemForm.purchasePrice))
        ? Math.max(0, Number(newItemForm.purchasePrice))
        : undefined;
    const parsedPurchaseQty =
      newItemForm.purchaseQuantity !== undefined && Number(newItemForm.purchaseQuantity) > 0
        ? Number(newItemForm.purchaseQuantity)
        : undefined;

    const created: MenuItem = {
      id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: newItemForm.name.trim(),
      category: newItemForm.category || 'veggie',
      unit: unit,
      servingSize: servingSize,
      servingSizeDisplay:
        unit === 'scoop' || unit === 'serving'
          ? `${servingSize} ${unit}`
          : `${servingSize}${unit}`,
      servingMeasurement: parsedServingMeasurement,
      servingMeasurementUnit: isDirectMetric ? undefined : (newItemForm.servingMeasurementUnit || 'g'),
      price:
        newItemForm.price !== undefined && !Number.isNaN(Number(newItemForm.price))
          ? Math.max(0, Number(newItemForm.price))
          : 20,
      purchasePrice: parsedPurchasePrice,
      purchaseQuantity: parsedPurchasePrice !== undefined ? parsedPurchaseQty : undefined,
      kcal: Math.max(0, Number(newItemForm.kcal) || 20),
      protein: Math.max(0, Number(newItemForm.protein) || 1.0),
      fiber: Math.max(0, Number(newItemForm.fiber) || 1.0),
      active: true,
      isSoldOut: false,
      highlight: newItemForm.highlight?.trim() || undefined,
      imageUrl: newItemForm.imageUrl || undefined,
    };

    const ok = await onAddNewItem(created);
    if (ok === false) return;
    setIsAddModalOpen(false);
    setNewItemForm({
      name: '',
      category: 'veggie',
      unit: 'g',
      servingSize: 50,
      servingMeasurement: undefined,
      servingMeasurementUnit: 'g',
      price: 20,
      purchasePrice: undefined,
      purchaseQuantity: undefined,
      kcal: 20,
      protein: 1.0,
      fiber: 1.0,
      active: true,
      isSoldOut: false,
      highlight: '',
      imageUrl: undefined,
    });
    onShowToast('success', `Added new ingredient: ${created.name}`);
  };

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-4 sm:p-6 shadow-xs space-y-4">
      {/* Header and Add button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-emerald-300/60">
        <h4 className="font-black text-slate-900 text-base sm:text-lg tracking-tight flex items-center gap-2">
          <span>🥗</span>
          <span>Ingredient Manager</span>
        </h4>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsAddModalOpen(true)}
          icon={<Plus className="w-4 h-4" />}
          className="shrink-0"
        >
          Add New Ingredient
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
          {categories.map(cat => {
            const isActive = activeCategory === cat.id;
            const count = cat.id === 'all'
              ? items.length
              : items.filter(i => i.category === cat.id).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-emerald-950 text-white border-emerald-950 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200/90 hover:bg-emerald-50 hover:border-emerald-300'
                }`}
              >
                {cat.icon}
                <span>{cat.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-emerald-800 text-emerald-100' : 'bg-slate-100 text-slate-600'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search ingredient..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none shadow-2xs"
          />
        </div>
      </div>

      {/* Compact Ingredient Cards Grid: Dense 2-Col on Desktop so neighbors flow naturally around expanded edits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:grid-flow-dense gap-2.5 sm:gap-3 items-start lg:max-h-none max-h-[42rem] overflow-y-auto lg:overflow-visible pr-1 lg:pr-0">
        {filteredItems.length === 0 ? (
          <div className="lg:col-span-2 py-12 text-center text-slate-400 text-sm">
            No ingredients found matching your search.
          </div>
        ) : (
          filteredItems.map(item => {
            const isEditing = editingId === item.id;
            const isSoldOut = Boolean(item.isSoldOut);

            if (isEditing && editForm) {
              return (
                <div
                  key={item.id}
                  className="lg:row-span-3 p-3.5 bg-white rounded-2xl border-2 border-blue-500/80 shadow-md space-y-2.5 animate-fadeIn"
                >
                  {/* Compact Header */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-black uppercase text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full shrink-0">
                        Editing
                      </span>
                      <span className="text-sm font-black text-slate-900 truncate">
                        {editForm.name || item.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelEdit}
                        icon={<X className="w-3.5 h-3.5" />}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={handleSaveEdit}
                        icon={<Check className="w-3.5 h-3.5" />}
                      >
                        Save
                      </Button>
                    </div>
                  </div>

                  {/* Row 1: Name, Category, Highlight */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Category *
                      </label>
                      <select
                        value={editForm.category}
                        onChange={e => setEditForm({ ...editForm, category: e.target.value as IngredientCategory })}
                        className="w-full px-2 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                      >
                        <option value="protein">Protein</option>
                        <option value="base">Base</option>
                        <option value="veggie">Veggie</option>
                        <option value="topping">Topping</option>
                        <option value="dressing">Dressing</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Highlight
                      </label>
                      <input
                        type="text"
                        value={editForm.highlight || ''}
                        onChange={e => setEditForm({ ...editForm, highlight: e.target.value })}
                        placeholder="e.g. Classic Crunch"
                        className="w-full px-2.5 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                      />
                    </div>
                  </div>

                  {/* Row 2: Serving Size & Selling Rate */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Serving Size *
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={editForm.servingSize}
                          onChange={e => setEditForm({ ...editForm, servingSize: Number(e.target.value) })}
                          className="w-2/3 px-2.5 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                        />
                        <select
                          value={editForm.unit}
                          onChange={e => setEditForm({ ...editForm, unit: e.target.value as any })}
                          className="w-1/3 px-1.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                        >
                          <option value="g">g</option>
                          <option value="ml">ml</option>
                          <option value="serving">serving</option>
                          <option value="scoop">scoop</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Selling Rate (₹) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1.5 font-bold text-slate-500 text-xs sm:text-sm">₹</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={editForm.price}
                          onChange={e => setEditForm({ ...editForm, price: Number(e.target.value) })}
                          className="w-full pl-6 pr-2.5 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Cost & Pack Volume (+ actual g/ml only for scoop/serving) + Live Profit Preview */}
                  <CostTrackingFields
                    form={editForm}
                    onChange={patch => setEditForm({ ...editForm, ...patch })}
                  />

                  {/* Row 3: Nutrition & Optional Photo */}
                  <div className="grid grid-cols-4 gap-2 items-end">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        kcal
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={editForm.kcal}
                        onChange={e => setEditForm({ ...editForm, kcal: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 text-xs sm:text-sm font-bold bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Protein (g)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={editForm.protein}
                        onChange={e => setEditForm({ ...editForm, protein: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 text-xs sm:text-sm font-bold text-emerald-800 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Fiber (g)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={editForm.fiber}
                        onChange={e => setEditForm({ ...editForm, fiber: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 text-xs sm:text-sm font-bold text-amber-800 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                      />
                    </div>

                    {/* Compact Inline Photo Control */}
                    <div className="flex items-center justify-end gap-1.5">
                      {editForm.imageUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearImage(true)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200"
                          title="Remove Photo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <label
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl text-[11px] font-bold text-slate-700 cursor-pointer shrink-0"
                        title={editForm.imageUrl ? 'Change Photo' : 'Upload Photo'}
                      >
                        {editForm.imageUrl ? (
                          <img
                            src={editForm.imageUrl}
                            alt=""
                            className="w-4 h-4 rounded object-cover"
                          />
                        ) : (
                          <Upload className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        <span>{editForm.imageUrl ? 'Photo' : 'Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={e => handleImageFileChange(e, true)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            }

            const econ = calculateIngredientEconomics(item);
            const isDirectMetric = item.unit === 'g' || item.unit === 'ml';
            const servingText = isDirectMetric
              ? item.servingSizeDisplay || `${item.servingSize}${item.unit}`
              : econ.hasServingMeasurement
              ? `${item.servingSizeDisplay || `${item.servingSize} ${item.unit}`} (${econ.servingMeasurement}${econ.servingMeasurementUnit})`
              : item.servingSizeDisplay || `${item.servingSize} ${item.unit}`;

            const missingPromptText =
              !econ.hasServingMeasurement && !econ.hasPurchasePrice
                ? 'Set serving g/ml & cost'
                : !econ.hasServingMeasurement
                ? 'Set serving g/ml'
                : 'Set cost';

            return (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2 shadow-2xs ${
                  isSoldOut
                    ? 'bg-white/90 border-emerald-200/70 opacity-80'
                    : 'bg-white border-emerald-200/80 hover:border-emerald-400 hover:shadow-xs'
                }`}
              >
                {/* Header Row: Thumbnail + Name + Serving Size + Category + Highlight | Uniform Action Icons */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {item.imageUrl && (
                      <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 shadow-2xs shrink-0">
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <h5 className={`font-bold text-sm truncate max-w-[160px] sm:max-w-xs ${isSoldOut ? 'text-slate-500' : 'text-slate-900'}`}>
                        {item.name}
                      </h5>
                      <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded shrink-0">
                        {servingText}
                      </span>
                      <span className="text-[10px] font-bold capitalize px-1.5 py-0.2 rounded bg-slate-100/80 text-slate-500 shrink-0">
                        {item.category}
                      </span>
                      {item.highlight && (
                        <span className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                          {item.highlight}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Action Buttons: Uniform Square Icons (Green Tick / Red Cross, Blue Edit, Red Delete) */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Stock / Availability Toggle Icon */}
                    <button
                      type="button"
                      onClick={() => handleToggleSoldOut(item)}
                      title={isSoldOut ? 'Out of Stock — Tap to mark Available' : 'Available — Tap to mark Out of Stock'}
                      aria-label={isSoldOut ? `Mark ${item.name} available` : `Mark ${item.name} out of stock`}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-all active:scale-95 ${
                        isSoldOut
                          ? 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                          : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {isSoldOut ? (
                        <XCircle className="w-4 h-4 stroke-[2.2]" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                      )}
                    </button>

                    {/* Blue Icon-Only Edit Button */}
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="w-7 h-7 flex items-center justify-center bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 rounded-lg transition-all active:scale-95"
                      title="Edit Name, Category, Serving, Cost, Rate & Macros"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Edit3 className="w-3.5 h-3.5 stroke-[2.2]" />
                    </button>

                    {/* Red Icon-Only Delete Button */}
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmItem(item)}
                      className="w-7 h-7 flex items-center justify-center bg-rose-50/70 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg transition-all active:scale-95"
                      title="Delete Ingredient"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5 stroke-[2.2]" />
                    </button>
                  </div>
                </div>

                {/* Bottom Row: 3 Balanced Columns Separated by 2 Vertical Dividers */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar whitespace-nowrap text-[11px]">
                  {/* Left Section: Calories, Protein & Fiber */}
                  <div className="text-slate-600 font-medium shrink-0">
                    {item.kcal} kcal · <strong className="text-emerald-700">{item.protein}g P</strong> · <strong className="text-amber-700">{item.fiber}g F</strong>
                  </div>

                  {/* Vertical Divider 1 */}
                  <span className="h-3.5 w-px bg-slate-200 shrink-0" />

                  {/* Middle Section: Cost & Compact Profit Text (no arrow icon or heavy pill) */}
                  <div className="flex items-center justify-center gap-1.5 shrink-0">
                    {econ.hasCostData ? (
                      <>
                        <span
                          className="font-semibold text-slate-600"
                          title={`Bought at ₹${formatRupeeAmount(item.purchasePrice!)} per ${econ.effectivePurchaseQuantity}${econ.servingMeasurementUnit}`}
                        >
                          Cost ₹{formatRupeeAmount(econ.costPerServing)}
                        </span>
                        <span
                          className={`font-black ${
                            econ.isLoss
                              ? 'text-rose-600'
                              : econ.profitPerServing === 0
                              ? 'text-slate-500'
                              : 'text-emerald-700'
                          }`}
                        >
                          {econ.isLoss
                            ? `-₹${formatRupeeAmount(Math.abs(econ.profitPerServing))} (${econ.marginPercent}%)`
                            : `+₹${formatRupeeAmount(econ.profitPerServing)} (${econ.marginPercent}%)`}
                        </span>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        className="font-bold text-amber-700 hover:text-amber-800 hover:underline transition-colors"
                      >
                        {missingPromptText}
                      </button>
                    )}
                  </div>

                  {/* Vertical Divider 2 */}
                  <span className="h-3.5 w-px bg-slate-200 shrink-0" />

                  {/* Right Section: Selling Rate (₹) */}
                  <div className="flex items-baseline gap-1 shrink-0">
                    <span className="text-[10px] font-semibold text-slate-400">Rate</span>
                    <span className="font-black text-slate-900 text-xs">₹{item.price}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <Modal
          isOpen={Boolean(deleteConfirmItem)}
          onClose={() => setDeleteConfirmItem(null)}
          title="Confirm Safe Deletion"
        >
          <div className="space-y-4">
            <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 flex items-start gap-2.5 text-rose-900 text-xs">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">Delete "{deleteConfirmItem.name}"?</p>
                <p className="mt-1 text-rose-700">
                  This will remove the ingredient from your counter menu, inventory, and future exports. Past completed orders and pre-orders are preserved safely.
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setDeleteConfirmItem(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                fullWidth
                onClick={handleConfirmDelete}
                icon={<Trash2 className="w-4 h-4" />}
              >
                Yes, Delete Ingredient
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Add New Ingredient Modal */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Add New Menu Ingredient"
          maxWidth="lg"
        >
          <form onSubmit={handleCreateNewItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Ingredient Name *
                </label>
                <input
                  type="text"
                  required
                  value={newItemForm.name}
                  onChange={e => setNewItemForm({ ...newItemForm, name: e.target.value })}
                  placeholder="e.g. Fresh Avocado / Feta Cheese"
                  className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Category *
                </label>
                <select
                  value={newItemForm.category}
                  onChange={e => setNewItemForm({ ...newItemForm, category: e.target.value as any })}
                  className="w-full px-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                >
                  <option value="protein">Veg Proteins</option>
                  <option value="base">Bases & Greens</option>
                  <option value="veggie">Fresh Veggies</option>
                  <option value="topping">Toppings & Crunch</option>
                  <option value="dressing">Healthy Hung Curd Dressings</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Serving Size & Unit *
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    required
                    value={newItemForm.servingSize}
                    onChange={e => setNewItemForm({ ...newItemForm, servingSize: Number(e.target.value) })}
                    className="w-2/3 px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                  />
                  <select
                    value={newItemForm.unit}
                    onChange={e => setNewItemForm({ ...newItemForm, unit: e.target.value as any })}
                    className="w-1/3 px-2 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                  >
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                    <option value="serving">serving</option>
                    <option value="scoop">scoop</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Selling Rate (₹ per serving) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 font-bold text-slate-500 text-sm">₹</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newItemForm.price}
                    onChange={e => setNewItemForm({ ...newItemForm, price: Number(e.target.value) })}
                    className="w-full pl-7 pr-3 py-2 text-sm font-bold border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              {/* Purchase Cost & Pack Size Section */}
              <div className="sm:col-span-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <CostTrackingFields
                  form={newItemForm}
                  onChange={patch => setNewItemForm(prev => ({ ...prev, ...patch }))}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Calories (kcal)
                </label>
                <input
                  type="number"
                  min="0"
                  value={newItemForm.kcal}
                  onChange={e => setNewItemForm({ ...newItemForm, kcal: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Protein (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={newItemForm.protein}
                  onChange={e => setNewItemForm({ ...newItemForm, protein: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-bold text-emerald-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Fiber (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={newItemForm.fiber}
                  onChange={e => setNewItemForm({ ...newItemForm, fiber: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-bold text-amber-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Highlight Tag (Optional)
                </label>
                <input
                  type="text"
                  value={newItemForm.highlight || ''}
                  onChange={e => setNewItemForm({ ...newItemForm, highlight: e.target.value })}
                  placeholder="e.g. Omega-3 Rich"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>

              {/* Upload Image Option */}
              <div className="sm:col-span-2 pt-1 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-700 block mb-1.5 uppercase tracking-wide">
                  Ingredient Photo (Optional)
                </label>
                <div className="flex items-center gap-3">
                  {newItemForm.imageUrl ? (
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-300 shadow-2xs group shrink-0">
                      <img src={newItemForm.imageUrl} alt="New Ingredient" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleClearImage(false)}
                        className="absolute inset-0 bg-slate-900/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold"
                        title="Remove Image"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                      <ImageIcon className="w-5 h-5 text-slate-400" />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 cursor-pointer shadow-2xs transition-colors">
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{newItemForm.imageUrl ? 'Change Photo' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={e => handleImageFileChange(e, false)}
                        className="hidden"
                      />
                    </label>
                    {newItemForm.imageUrl && (
                      <button
                        type="button"
                        onClick={() => handleClearImage(false)}
                        className="block text-[11px] font-bold text-rose-600 hover:text-rose-700"
                      >
                        Clear photo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => setIsAddModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                fullWidth
                icon={<Plus className="w-4 h-4" />}
              >
                Add Ingredient to Menu
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
