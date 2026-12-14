import React, { useState, useMemo } from 'react';
import { MenuItem, PresetBowl, PresetIngredient } from '../../types/menu';
import { calculatePresetTotals } from '../../services/macroCalculator';
import { compressImageFile } from '../../services/imageCompression';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import {
  Edit3,
  Trash2,
  Plus,
  Search,
  Upload,
  Image as ImageIcon,
  X,
  Utensils,
  Sparkles,
  Info,
} from 'lucide-react';

interface PresetBowlEditorProps {
  presets: PresetBowl[];
  menuItems: MenuItem[];
  onSavePreset: (preset: PresetBowl) => Promise<boolean | void>;
  onDeletePreset: (presetId: string) => Promise<void>;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const PresetBowlEditor: React.FC<PresetBowlEditorProps> = ({
  presets,
  menuItems,
  onSavePreset,
  onDeletePreset,
  onShowToast,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<PresetBowl | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formTagline, setFormTagline] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formWhyGreat, setFormWhyGreat] = useState('');
  const [formBadge, setFormBadge] = useState('');
  const [formImageUrl, setFormImageUrl] = useState<string | undefined>(undefined);
  const [formIngredients, setFormIngredients] = useState<Record<string, number>>({});
  const [ingredientFilter, setIngredientFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const menuItemsMap = useMemo(() => new Map(menuItems.map(m => [m.id, m])), [menuItems]);

  const filteredPresets = useMemo(() => {
    if (!searchTerm.trim()) return presets;
    const term = searchTerm.toLowerCase();
    return presets.filter(
      p =>
        p.name.toLowerCase().includes(term) ||
        p.tagline.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term)
    );
  }, [presets, searchTerm]);

  const openAddModal = () => {
    setFormName('');
    setFormTagline('');
    setFormDescription('');
    setFormWhyGreat('');
    setFormBadge('');
    setFormImageUrl(undefined);
    setFormIngredients({});
    setIngredientFilter('');
    setSelectedCategory('all');
    setIsAddModalOpen(true);
  };

  const openEditModal = (preset: PresetBowl) => {
    setEditingPreset(preset);
    setFormName(preset.name);
    setFormTagline(preset.tagline || '');
    setFormDescription(preset.description || '');
    setFormWhyGreat(preset.whyGreat || '');
    setFormBadge(preset.badge || '');
    setFormImageUrl(preset.imageUrl);

    const ingMap: Record<string, number> = {};
    (preset.ingredients || []).forEach(ing => {
      ingMap[ing.itemId] = ing.qty;
    });
    setFormIngredients(ingMap);
    setIngredientFilter('');
    setSelectedCategory('all');
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setFormImageUrl(compressed);
      onShowToast('info', 'Bowl image ready!');
    } catch {
      onShowToast('error', 'Failed to process image');
    }
  };

  const updateIngredientQty = (itemId: string, delta: number) => {
    setFormIngredients(prev => {
      const current = prev[itemId] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  // Compute live totals for the form
  const liveTotals = useMemo(() => {
    const ingredientsList: PresetIngredient[] = Object.entries(formIngredients).map(
      ([itemId, qty]) => ({ itemId, qty })
    );
    const mockPreset: PresetBowl = {
      id: 'temp',
      name: formName,
      tagline: formTagline,
      description: formDescription,
      basePrice: 0,
      ingredients: ingredientsList,
      totalKcal: 0,
      totalProtein: 0,
      totalFiber: 0,
      active: true,
    };
    return calculatePresetTotals(mockPreset, menuItemsMap);
  }, [formIngredients, formName, formTagline, formDescription, menuItemsMap]);

  const handleSaveForm = async () => {
    if (!formName.trim()) {
      onShowToast('error', 'Please enter a preset bowl name');
      return;
    }

    const ingredientEntries = Object.entries(formIngredients).filter(([, qty]) => qty > 0);
    if (ingredientEntries.length === 0) {
      onShowToast('error', 'Please select at least 1 ingredient');
      return;
    }

    const ingredients: PresetIngredient[] = ingredientEntries.map(([itemId, qty]) => ({
      itemId,
      qty,
    }));

    // Auto generate description if empty
    const defaultDesc = ingredients
      .map(ing => menuItemsMap.get(ing.itemId)?.name)
      .filter(Boolean)
      .join(', ');

    const presetId = editingPreset
      ? editingPreset.id
      : `preset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const savedPreset: PresetBowl = {
      id: presetId,
      name: formName.trim(),
      tagline: formTagline.trim() || 'Fresh Signature Salad',
      description: formDescription.trim() || defaultDesc,
      basePrice: liveTotals.totalPrice,
      ingredients,
      totalKcal: liveTotals.totalKcal,
      totalProtein: liveTotals.totalProtein,
      totalFiber: liveTotals.totalFiber,
      active: editingPreset ? editingPreset.active : true,
      badge: formBadge.trim() || undefined,
      whyGreat: formWhyGreat.trim() || undefined,
      imageUrl: formImageUrl,
    };

    try {
      const saved = await onSavePreset(savedPreset);
      if (saved === false) return;
      onShowToast('success', editingPreset ? 'Preset bowl updated!' : 'New preset bowl created!');
      setIsAddModalOpen(false);
      setEditingPreset(null);
    } catch {
      onShowToast('error', 'Failed to save preset bowl');
    }
  };

  const handleDelete = async (preset: PresetBowl) => {
    if (window.confirm(`Are you sure you want to delete "${preset.name}"?`)) {
      try {
        await onDeletePreset(preset.id);
        onShowToast('success', `Deleted "${preset.name}"`);
      } catch {
        onShowToast('error', 'Failed to delete preset');
      }
    }
  };

  // Filter available ingredients for the modal
  const modalFilteredIngredients = useMemo(() => {
    return menuItems.filter(item => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (ingredientFilter.trim()) {
        const term = ingredientFilter.toLowerCase();
        return (
          item.name.toLowerCase().includes(term) ||
          item.highlight?.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [menuItems, selectedCategory, ingredientFilter]);

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-4 sm:p-6 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-emerald-300/60">
        <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
          <Utensils className="w-5 h-5 text-emerald-600" />
          <span>Chef's Preset Bowls</span>
        </h3>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={openAddModal}
            icon={<Plus className="w-4 h-4" />}
          >
            Add Preset Bowl
          </Button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search preset bowls..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
        />
      </div>

      {/* Presets Grid: 1-Col on Mobile, Balanced 2-Col on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filteredPresets.length === 0 ? (
          <div className="lg:col-span-2 text-center py-8 text-emerald-950/60">
            <Utensils className="w-7 h-7 mx-auto mb-1.5 text-emerald-700/40" />
            <p className="text-sm font-bold text-slate-700">No preset bowls found</p>
          </div>
        ) : (
          filteredPresets.map(preset => {
            const dynamicTotals = calculatePresetTotals(preset, menuItemsMap);
            const ingredientDetails = (preset.ingredients || [])
              .map(ing => {
                const item = menuItemsMap.get(ing.itemId);
                return item ? `${item.name} (${ing.qty}x)` : null;
              })
              .filter(Boolean)
              .join(' • ');

            return (
              <div
                key={preset.id}
                className="p-4 rounded-2xl border border-emerald-200/80 bg-white hover:border-emerald-400 transition-all shadow-2xs flex flex-col justify-between gap-3.5"
              >
                {/* Top: Thumbnail + Info */}
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center">
                    {preset.imageUrl ? (
                      <img src={preset.imageUrl} alt={preset.name} className="w-full h-full object-cover" />
                    ) : (
                      <Utensils className="w-6 h-6 text-slate-300" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                        {preset.name}
                      </h4>
                      {preset.badge && (
                        <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          {preset.badge}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-bold text-emerald-700">
                      {preset.tagline}
                    </p>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      <strong className="text-slate-700">Ingredients: </strong>
                      {ingredientDetails || preset.description}
                    </p>

                    {/* Macros & Weight Row */}
                    <div className="flex items-center gap-2 pt-1 text-[11px] font-bold text-slate-600 flex-wrap">
                      <span className="text-slate-900 font-extrabold">{dynamicTotals.totalWeightGrams}g bowl</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-emerald-700">{dynamicTotals.totalProtein}g Protein</span>
                      <span className="text-slate-300">|</span>
                      <span className="text-amber-700">{dynamicTotals.totalFiber}g Fiber</span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-700">{dynamicTotals.totalKcal} kcal</span>
                    </div>
                  </div>
                </div>

                {/* Bottom: Price & Actions */}
                <div className="flex items-center justify-between gap-3 shrink-0 pt-2.5 border-t border-slate-100">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-slate-400 font-medium">Live Price</span>
                    <span className="text-xl font-black text-slate-900">₹{dynamicTotals.totalPrice}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(preset)}
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(preset)}
                      className="text-red-600 hover:bg-red-50"
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Modal */}
      {(isAddModalOpen || editingPreset) && (
        <Modal
          isOpen={true}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingPreset(null);
          }}
          title={editingPreset ? `Edit "${editingPreset.name}"` : 'Create New Preset Bowl'}
          maxWidth="xl"
        >
          <div className="space-y-4">
            {/* Live Nutritional Calculation Banner */}
            <div className="bg-emerald-950 text-white p-3.5 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 block">
                  Live Calculated Totals
                </span>
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-100 flex-wrap mt-0.5">
                  <span>{liveTotals.totalWeightGrams}g bowl</span>
                  <span className="text-emerald-700">•</span>
                  <span className="text-emerald-300 font-extrabold">{liveTotals.totalProtein}g Protein</span>
                  <span className="text-emerald-700">|</span>
                  <span className="text-amber-300 font-extrabold">{liveTotals.totalFiber}g Fiber</span>
                  <span className="text-emerald-700">|</span>
                  <span>{liveTotals.totalKcal} kcal</span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[10px] font-bold text-emerald-300 uppercase block">Total Price</span>
                <span className="text-2xl font-black text-emerald-400">₹{liveTotals.totalPrice}</span>
              </div>
            </div>

            {/* Basic Info Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Preset Bowl Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sprout & Seed Power Crunch"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Short Tagline (2–3 words) *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Living Enzymes & Fibers"
                  value={formTagline}
                  onChange={e => setFormTagline(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Badge / Tag (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bestseller, 32g Protein"
                  value={formBadge}
                  onChange={e => setFormBadge(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Why Great / Benefit (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. High fiber and clean energy for workout recovery"
                  value={formWhyGreat}
                  onChange={e => setFormWhyGreat(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Bowl Image Upload */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                Preset Bowl Photo
              </label>
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
                  {formImageUrl ? (
                    <img src={formImageUrl} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-300" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-emerald-500 text-slate-700 hover:text-emerald-700 font-bold text-xs rounded-xl shadow-2xs transition-all">
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{formImageUrl ? 'Change Photo' : 'Upload Bowl Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageFileChange}
                      />
                    </label>

                    {formImageUrl && (
                      <button
                        type="button"
                        onClick={() => setFormImageUrl(undefined)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Compressed locally into offline base64. Shows in customer QR menu and POS.
                  </p>
                </div>
              </div>
            </div>

            {/* Ingredient Selection & Portion Multipliers */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-xs sm:text-sm font-black text-slate-800">
                    Select Ingredients & Portion Quantities
                  </h5>
                  <p className="text-[11px] text-slate-500">
                    Set servings multiplier (1x = 1 serving, 2x = double portion)
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  {Object.keys(formIngredients).length} selected
                </span>
              </div>

              {/* Filters for Ingredients */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filter ingredients..."
                    value={ingredientFilter}
                    onChange={e => setIngredientFilter(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto text-[11px]">
                  {['all', 'base', 'protein', 'veggie', 'topping', 'dressing'].map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2 py-1 rounded-lg font-bold capitalize transition-all shrink-0 ${
                        selectedCategory === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Ingredients Picker Grid */}
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 border border-slate-100 rounded-xl p-1.5">
                {modalFilteredIngredients.map(item => {
                  const currentQty = formIngredients[item.id] || 0;
                  const isSelected = currentQty > 0;

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : 'bg-white border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {item.name}
                          </span>
                          <span className={`text-[11px] font-semibold px-1.5 py-0.2 rounded ${
                            isSelected
                              ? 'text-emerald-800 bg-emerald-100/80 font-bold'
                              : 'text-slate-500 bg-slate-100'
                          }`}>
                            {isSelected
                              ? `${(item.servingSize || 50) * currentQty}${item.unit}${currentQty > 1 ? ` (${currentQty}x)` : ''}`
                              : (item.servingSizeDisplay || `${item.servingSize}${item.unit}`)}
                          </span>
                        </div>
                      </div>

                      {/* Stepper Controls */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {currentQty === 0 ? (
                          <button
                            type="button"
                            onClick={() => updateIngredientQty(item.id, 1)}
                            className="px-2.5 py-1 bg-white hover:bg-emerald-600 hover:text-white text-emerald-700 border border-emerald-300 font-bold text-xs rounded-lg transition-all shadow-2xs"
                          >
                            + Add
                          </button>
                        ) : (
                          <div className="flex items-center bg-white border border-emerald-400 rounded-lg shadow-2xs overflow-hidden">
                            <button
                              type="button"
                              onClick={() => updateIngredientQty(item.id, -1)}
                              className="w-7 h-6 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              -
                            </button>
                            <span className="px-2 font-black text-xs text-emerald-800 min-w-[20px] text-center">
                              {currentQty}x
                            </span>
                            <button
                              type="button"
                              onClick={() => updateIngredientQty(item.id, 1)}
                              className="w-7 h-6 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingPreset(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveForm}
                icon={<Sparkles className="w-4 h-4" />}
              >
                {editingPreset ? 'Update Preset Bowl' : 'Create Preset Bowl'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
