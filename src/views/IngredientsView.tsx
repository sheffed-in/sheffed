import React, { useState } from 'react';
import { MenuItem, PresetBowl } from '../types/menu';
import { saveMenuItem, deleteMenuItem, savePresetBowl, deletePresetBowl } from '../services/db';
import { syncIngredientToSheets, syncPresetBowlToSheets } from '../services/sheetsSync';
import { PriceMacroEditor } from '../components/settings/PriceMacroEditor';
import { PresetBowlEditor } from '../components/settings/PresetBowlEditor';
import { Carrot, Utensils } from 'lucide-react';

interface IngredientsViewProps {
  menuItems: MenuItem[];
  presets: PresetBowl[];
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const IngredientsView: React.FC<IngredientsViewProps> = ({
  menuItems,
  presets,
  onRefreshData,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'ingredients' | 'presets'>('ingredients');

  const handleSaveMenuItem = async (item: MenuItem): Promise<boolean> => {
    const res = await syncIngredientToSheets(item);
    if (!res.ok && !res.offlineFallback) {
      return false;
    }
    await saveMenuItem(item);
    onRefreshData();
    return true;
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    await deleteMenuItem(itemId);
    onRefreshData();
  };

  const handleSavePresetBowl = async (preset: PresetBowl): Promise<boolean> => {
    const res = await syncPresetBowlToSheets(preset);
    if (!res.ok && !res.offlineFallback) {
      return false;
    }
    await savePresetBowl(preset);
    onRefreshData();
    return true;
  };

  const handleDeletePresetBowl = async (presetId: string) => {
    await deletePresetBowl(presetId);
    onRefreshData();
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Top Tab Switcher */}
      <div className="flex items-center gap-2 bg-slate-200/80 p-1.5 rounded-2xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('ingredients')}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all ${
            activeTab === 'ingredients'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Carrot className="w-4 h-4 text-emerald-600" />
          <span>Single Ingredients ({menuItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('presets')}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all ${
            activeTab === 'presets'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Utensils className="w-4 h-4 text-emerald-600" />
          <span>Chef's Preset Bowls ({presets.length})</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'ingredients' ? (
        <PriceMacroEditor
          items={menuItems}
          onSaveItem={handleSaveMenuItem}
          onDeleteItem={handleDeleteMenuItem}
          onAddNewItem={handleSaveMenuItem}
          onShowToast={onShowToast}
        />
      ) : (
        <PresetBowlEditor
          presets={presets}
          menuItems={menuItems}
          onSavePreset={handleSavePresetBowl}
          onDeletePreset={handleDeletePresetBowl}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
