import React, { useState } from 'react';
import { MenuItem, PresetBowl } from '../types/menu';
import { OrderBowlItem, Order, PaymentMethod } from '../types/order';
import { InventoryItem } from '../types/inventory';
import { PresetBowlPicker } from '../components/pos/PresetBowlPicker';
import { IngredientCategoryGrid } from '../components/pos/IngredientCategoryGrid';
import { LiveTicketPanel } from '../components/pos/LiveTicketPanel';
import { ScaleAdjusterModal } from '../components/pos/ScaleAdjusterModal';
import { MultiBowlAddModal } from '../components/common/MultiBowlAddModal';
import { calculateItemsTotals, menuItemToOrderItem } from '../services/macroCalculator';
import { deductInventoryForOrder } from '../services/inventoryManager';
import { saveOrder } from '../services/db';
import {
  createCounterOrderInSheets,
  syncDeductedItemsToSheets,
} from '../services/sheetsSync';

interface POSViewProps {
  menuItems: MenuItem[];
  presets: PresetBowl[];
  inventoryMap: Map<string, InventoryItem>;
  onRefreshData: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string, actionLabel?: string, onAction?: () => void) => void;
}

export const POSView: React.FC<POSViewProps> = ({
  menuItems,
  presets,
  inventoryMap,
  onRefreshData,
  onShowToast,
}) => {
  // Current active bowl state
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>([]);
  const [isCustomized, setIsCustomized] = useState<boolean>(false);
  const [bowlTitle, setBowlTitle] = useState<string>('Custom Salad Bowl');
  const [selectedQuantities, setSelectedQuantities] = useState<Map<string, number>>(new Map());
  const [selectedCustomGrams, setSelectedCustomGrams] = useState<Map<string, number>>(new Map());
  const [customerTag, setCustomerTag] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');

  const basePresetName = selectedPresetIds.length > 0
    ? selectedPresetIds.map(id => presets.find(p => p.id === id)?.name).filter(Boolean).join(' + ')
    : undefined;

  // Digital scale modal state
  const [scaleItem, setScaleItem] = useState<MenuItem | null>(null);

  // Multi-bowl addition modal state
  const [bowlCustomizations, setBowlCustomizations] = useState<Map<string, string[]>>(new Map());
  const [isMultiBowlModalOpen, setIsMultiBowlModalOpen] = useState<boolean>(false);
  const [multiBowlTargetItem, setMultiBowlTargetItem] = useState<MenuItem | null>(null);

  // Mobile drawer state
  const [isMobileTicketOpen, setIsMobileTicketOpen] = useState<boolean>(false);

  // Toggle Chef's Preset Bowl (Independent multi-select)
  const handleTogglePreset = (preset: PresetBowl) => {
    const isAlreadySelected = selectedPresetIds.includes(preset.id);
    let updatedPresetIds: string[];
    const nextQuantities = new Map(selectedQuantities);

    if (isAlreadySelected) {
      // Toggle OFF: remove only this preset's items and its recorded customizations
      updatedPresetIds = selectedPresetIds.filter(id => id !== preset.id);
      setBowlCustomizations(prev => {
        const next = new Map(prev);
        next.delete(preset.id);
        return next;
      });
      for (const ing of preset.ingredients) {
        const curr = nextQuantities.get(ing.itemId) || 0;
        const remaining = curr - ing.qty;
        if (remaining <= 0) {
          nextQuantities.delete(ing.itemId);
        } else {
          nextQuantities.set(ing.itemId, remaining);
        }
      }
    } else {
      // Toggle ON: add this preset's items without clearing other active presets
      updatedPresetIds = [...selectedPresetIds, preset.id];
      for (const ing of preset.ingredients) {
        const curr = nextQuantities.get(ing.itemId) || 0;
        nextQuantities.set(ing.itemId, curr + ing.qty);
      }
    }

    setSelectedPresetIds(updatedPresetIds);
    setSelectedQuantities(nextQuantities);

    if (updatedPresetIds.length === 0) {
      setBowlTitle(nextQuantities.size > 0 ? 'Custom Salad Bowl' : 'Custom Salad Bowl');
      setIsCustomized(false);
    } else if (updatedPresetIds.length === 1) {
      const active = presets.find(p => p.id === updatedPresetIds[0]);
      setBowlTitle(active?.name || 'Chef Preset Bowl');
      setIsCustomized(false);
    } else {
      const names = updatedPresetIds
        .map(id => presets.find(p => p.id === id)?.name.replace(' Bowl', ''))
        .filter(Boolean)
        .join(' + ');
      setBowlTitle(`${names} Bowl`);
      setIsCustomized(false);
    }
  };

  const applyIngredientAddition = (targetPresetId: string, item: MenuItem) => {
    setSelectedQuantities(prev => {
      const next = new Map(prev);
      const curr = next.get(item.id) || 0;
      next.set(item.id, curr + 1);
      return next;
    });

    if (selectedPresetIds.length > 0) {
      setBowlCustomizations(prev => {
        const next = new Map(prev);
        const existing = next.get(targetPresetId) || [];
        next.set(targetPresetId, [...existing, item.name]);
        return next;
      });

      setIsCustomized(true);
      if (!bowlTitle.includes('(Customized)')) {
        setBowlTitle(`${bowlTitle} (Customized)`);
      }
    } else {
      setBowlTitle('Custom Salad Bowl');
    }
  };

  // Add / Increase Ingredient
  const handleAddItem = (item: MenuItem) => {
    // If 2 or more presets are selected, prompt with multi-bowl choice modal
    if (selectedPresetIds.length >= 2) {
      setMultiBowlTargetItem(item);
      setIsMultiBowlModalOpen(true);
      return;
    }

    // Direct addition when 0 or 1 preset is selected
    applyIngredientAddition(selectedPresetIds[0] || 'custom', item);
  };

  // Increase directly from Ticket
  const handleIncreaseItemById = (itemId: string) => {
    const item = menuItems.find(m => m.id === itemId);
    if (item) handleAddItem(item);
  };

  // Decrease / Remove Ingredient
  const handleDecreaseItem = (itemId: string) => {
    setSelectedQuantities(prev => {
      const next = new Map(prev);
      const curr = next.get(itemId) || 0;
      if (curr <= 1) {
        next.delete(itemId);
      } else {
        next.set(itemId, curr - 1);
      }
      return next;
    });

    if (selectedPresetIds.length > 0) {
      setIsCustomized(true);
      if (!bowlTitle.includes('(Customized)')) {
        setBowlTitle(`${bowlTitle} (Customized)`);
      }
    }
  };

  // Remove completely
  const handleRemoveItem = (itemId: string) => {
    setSelectedQuantities(prev => {
      const next = new Map(prev);
      next.delete(itemId);
      return next;
    });
    setSelectedCustomGrams(prev => {
      const next = new Map(prev);
      next.delete(itemId);
      return next;
    });

    if (selectedPresetIds.length > 0) {
      setIsCustomized(true);
      if (!bowlTitle.includes('(Customized)')) {
        setBowlTitle(`${bowlTitle} (Customized)`);
      }
    }
  };

  // Scale confirmation
  const handleConfirmScale = (itemId: string, grams: number) => {
    setSelectedCustomGrams(prev => {
      const next = new Map(prev);
      next.set(itemId, grams);
      return next;
    });
    setSelectedQuantities(prev => {
      const next = new Map(prev);
      if (!next.has(itemId)) {
        next.set(itemId, 1);
      }
      return next;
    });

    if (selectedPresetIds.length > 0) {
      setIsCustomized(true);
      if (!bowlTitle.includes('(Customized)')) {
        setBowlTitle(`${bowlTitle} (Customized)`);
      }
    }
  };

  const handleOpenScaleById = (itemId: string) => {
    const item = menuItems.find(m => m.id === itemId);
    if (item) setScaleItem(item);
  };

  const handleClearBowl = () => {
    setSelectedQuantities(new Map());
    setSelectedCustomGrams(new Map());
    setSelectedPresetIds([]);
    setBowlCustomizations(new Map());
    setIsCustomized(false);
    setBowlTitle('Custom Salad Bowl');
    setCustomerTag('');
  };

  // Build items array snapshot
  const itemMap = new Map(menuItems.map(m => [m.id, m]));
  const orderBowlItems: OrderBowlItem[] = Array.from(selectedQuantities.entries())
    .map(([id, qty]) => {
      const m = itemMap.get(id);
      if (!m) return null;
      const customGrams = selectedCustomGrams.get(id);
      return menuItemToOrderItem(m, qty, customGrams);
    })
    .filter(Boolean) as OrderBowlItem[];

  // Dynamic ingredient-driven sum
  const totals = calculateItemsTotals(orderBowlItems);

  // Complete Order
  const handleCompleteOrder = async () => {
    if (orderBowlItems.length === 0) return;

    const newOrder: Order = {
      id: `ORD-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      customerTag: customerTag.trim() || undefined,
      bowlType: selectedPresetIds.length > 0 ? 'preset' : 'custom',
      presetBowlId: selectedPresetIds[0],
      presetBowlName: bowlTitle,
      items: orderBowlItems,
      totalPrice: totals.totalPrice,
      totalKcal: totals.totalKcal,
      totalProtein: totals.totalProtein,
      totalFiber: totals.totalFiber,
      paymentMethod,
      status: 'completed',
    };

    // Sync to Google Sheets first if online; abort if PIN/auth fails
    const sheetOrderRes = await createCounterOrderInSheets(newOrder);
    if (!sheetOrderRes.ok && !sheetOrderRes.offlineFallback) {
      return;
    }

    // Save order & deduct inventory locally
    await saveOrder(newOrder);
    await deductInventoryForOrder(newOrder);
    void syncDeductedItemsToSheets(newOrder.items);

    // Reset current bowl
    handleClearBowl();
    setIsMobileTicketOpen(false);

    // Refresh store & show toast
    onRefreshData();
    onShowToast(
      'success',
      `Billed ₹${newOrder.totalPrice} (${newOrder.paymentMethod})`
    );
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Full-Width Counter Layout (Presets + Full-Screen Ingredients Grid) */}
      <div className="space-y-4">
        <PresetBowlPicker
          presets={presets}
          menuItems={menuItems}
          selectedPresetIds={selectedPresetIds}
          onTogglePreset={handleTogglePreset}
        />

        <IngredientCategoryGrid
          items={menuItems}
          selectedItemQuantities={selectedQuantities}
          selectedItemCustomGrams={selectedCustomGrams}
          inventoryMap={inventoryMap}
          onAddItem={handleAddItem}
          onDecreaseItem={handleDecreaseItem}
          onRemoveItem={handleRemoveItem}
          onOpenScale={item => setScaleItem(item)}
        />
      </div>

      {/* Floating Bottom Order & Billing Bar (Across Mobile, Tablet & Desktop) */}
      <div className="fixed bottom-16 lg:bottom-0 left-0 right-0 px-3.5 py-2.5 sm:px-4 sm:py-3 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-2xl z-30">
        <div className="flex items-center justify-between gap-3 max-w-md md:max-w-3xl lg:max-w-7xl mx-auto">
          <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-4">
            {/* Final amount (₹) with item count right beside it */}
            <div className="flex items-center gap-2 flex-wrap leading-none">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] tabular-nums text-slate-900 leading-none">
                ₹{totals.totalPrice}
              </span>
              {orderBowlItems.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  <span>{orderBowlItems.length} {orderBowlItems.length === 1 ? 'item' : 'items'}</span>
                  <span>•</span>
                  <span>~{totals.totalWeightGrams}g</span>
                </div>
              )}
            </div>

            {/* Highly Prominent & Legible Macros at a Glance */}
            <div className="text-xs sm:text-sm font-bold tabular-nums text-slate-700 mt-1.5 sm:mt-0 flex items-center gap-1.5 flex-wrap leading-tight">
              <span className="text-emerald-700">{totals.totalProtein}g Protein</span>
              <span className="text-slate-300 font-normal">|</span>
              <span className="text-amber-700">{totals.totalFiber}g Fiber</span>
              <span className="text-slate-300 font-normal">|</span>
              <span className="text-slate-800">{totals.totalKcal} kcal</span>
            </div>
          </div>

          {/* Clear Action Controls: Optional Reset + View Order */}
          <div className="flex items-center gap-2 shrink-0">
            {orderBowlItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearBowl}
                className="hidden sm:inline-flex py-2.5 px-3.5 text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              disabled={orderBowlItems.length === 0}
              onClick={() => setIsMobileTicketOpen(true)}
              className="py-3 px-5 sm:py-3 sm:px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white font-black text-sm sm:text-base rounded-2xl shadow-lg shrink-0 transition-all leading-tight text-center min-h-[46px] min-w-[130px] flex items-center justify-center"
            >
              <span>View Order</span>
            </button>
          </div>
        </div>
      </div>

      {/* Order Review & Billing Sheet / Modal (All Screen Sizes) */}
      {isMobileTicketOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end lg:items-center lg:justify-center bg-slate-900/60 backdrop-blur-xs p-0 lg:p-4">
          <div
            className="fixed inset-0"
            onClick={() => setIsMobileTicketOpen(false)}
          />
          <div className="relative z-10 w-full lg:max-w-lg max-h-[85vh] lg:max-h-[88vh] bg-white rounded-t-3xl lg:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
            <LiveTicketPanel
              bowlTitle={bowlTitle}
              basePresetName={basePresetName}
              isCustomized={isCustomized}
              items={orderBowlItems}
              totals={totals}
              customerTag={customerTag}
              paymentMethod={paymentMethod}
              menuItemsMap={itemMap}
              onCustomerTagChange={setCustomerTag}
              onPaymentMethodChange={setPaymentMethod}
              onIncreaseItem={handleIncreaseItemById}
              onDecreaseItem={handleDecreaseItem}
              onRemoveItem={handleRemoveItem}
              onClearBowl={() => {
                handleClearBowl();
                setIsMobileTicketOpen(false);
              }}
              onCompleteOrder={handleCompleteOrder}
              onClose={() => setIsMobileTicketOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Digital Scale Adjuster Modal */}
      <ScaleAdjusterModal
        isOpen={Boolean(scaleItem)}
        onClose={() => setScaleItem(null)}
        item={scaleItem}
        currentGrams={scaleItem ? selectedCustomGrams.get(scaleItem.id) : undefined}
        onConfirm={handleConfirmScale}
      />

      {/* Multi-Bowl Add Modal (When 2+ presets are active) */}
      <MultiBowlAddModal
        isOpen={isMultiBowlModalOpen}
        onClose={() => {
          setIsMultiBowlModalOpen(false);
          setMultiBowlTargetItem(null);
        }}
        item={multiBowlTargetItem}
        selectedPresets={presets.filter(p => selectedPresetIds.includes(p.id))}
        menuItemsMap={itemMap}
        bowlCustomizations={bowlCustomizations}
        onConfirmAdd={(targetId, item) => applyIngredientAddition(targetId, item)}
      />
    </div>
  );
};
