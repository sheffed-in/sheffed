import React, { useState, useEffect } from 'react';
import { MenuItem, PresetBowl } from '../types/menu';
import { OrderBowlItem } from '../types/order';
import { StallLocation, DEFAULT_STALLS } from '../types/settings';
import { DEFAULT_MENU_ITEMS, DEFAULT_PRESET_BOWLS } from '../data/defaultMenu';
import { calculateItemsTotals, menuItemToOrderItem } from '../services/macroCalculator';
import { normalizePublicMenuPayload } from '../services/githubSync';
import { CustomerHeader } from '../components/customer/CustomerHeader';
import { PresetCarousel } from '../components/customer/PresetCarousel';
import { IngredientCustomizer } from '../components/customer/IngredientCustomizer';
import { LiveMacroBar } from '../components/customer/LiveMacroBar';
import { WhatsAppCheckoutModal } from '../components/customer/WhatsAppCheckoutModal';
import { MultiBowlAddModal } from '../components/common/MultiBowlAddModal';
import { StallSelectorModal } from '../components/customer/StallSelectorModal';
import { RefreshCw } from 'lucide-react';

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export const CustomerMenuView: React.FC = () => {
  const [stallName, setStallName] = useState<string>('Kondapur Fresh Fitness Salads');
  const [businessWhatsapp, setBusinessWhatsapp] = useState<string>('919999999999');
  const [stalls, setStalls] = useState<StallLocation[]>(DEFAULT_STALLS);
  const [selectedStall, setSelectedStall] = useState<StallLocation | null>(DEFAULT_STALLS[0]);
  const [isStallModalOpen, setIsStallModalOpen] = useState<boolean>(false);
  const [distancesMap, setDistancesMap] = useState<Map<string, number>>(new Map());
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);

  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEFAULT_MENU_ITEMS);
  const [presetBowls, setPresetBowls] = useState<PresetBowl[]>(DEFAULT_PRESET_BOWLS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Active bowl state with zero presets selected by default (starts at ₹0 / empty selection)
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>([]);
  const [bowlTitle, setBowlTitle] = useState<string>('Custom Fitness Bowl');
  const [selectedCounts, setSelectedCounts] = useState<Map<string, number>>(new Map());
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);

  // Multi-bowl addition modal state
  const [bowlCustomizations, setBowlCustomizations] = useState<Map<string, string[]>>(new Map());
  const [isMultiBowlModalOpen, setIsMultiBowlModalOpen] = useState<boolean>(false);
  const [multiBowlTargetItem, setMultiBowlTargetItem] = useState<MenuItem | null>(null);

  // Load menu.json with relative path and timestamp bust
  useEffect(() => {
    async function loadMenu() {
      try {
        const res = await fetch(`./menu.json?t=${Date.now()}`);
        if (res.ok) {
          const rawData = await res.json();
          const data = normalizePublicMenuPayload(rawData);
          if (data.stallName) setStallName(data.stallName);
          if (data.businessWhatsapp) setBusinessWhatsapp(data.businessWhatsapp);
          if (data.stalls && data.stalls.length > 0) {
            setStalls(data.stalls);
            const def = data.stalls.find(s => s.isDefault) || data.stalls[0];
            setSelectedStall(def);
          }
          if (data.menuItems && data.menuItems.length > 0) setMenuItems(data.menuItems);
          if (data.presetBowls && data.presetBowls.length > 0) {
            setPresetBowls(data.presetBowls);
          }
        }
      } catch (e) {
        console.warn('Could not fetch menu.json, using built-in defaults:', e);
      } finally {
        setIsLoading(false);
      }
    }
    loadMenu();
  }, []);

  // Optional GPS location detection for nearest stall hint
  const handleDetectLocation = () => {
    if (!navigator.geolocation) return;
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const userLat = pos.coords.latitude;
        const userLng = pos.coords.longitude;
        const dists = new Map<string, number>();
        let nearestStall: StallLocation | null = null;
        let minDistance = Infinity;

        for (const stall of stalls) {
          if (stall.lat !== undefined && stall.lng !== undefined) {
            const d = calculateDistanceKm(userLat, userLng, stall.lat, stall.lng);
            dists.set(stall.id, d);
            if (d < minDistance) {
              minDistance = d;
              nearestStall = stall;
            }
          }
        }

        setDistancesMap(dists);
        setIsDetectingLocation(false);
        if (nearestStall) {
          setSelectedStall(nearestStall);
        }
      },
      () => {
        setIsDetectingLocation(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  // Independent Multi-Select Toggle for Chef's Presets
  const handleTogglePreset = (preset: PresetBowl) => {
    const isAlreadySelected = selectedPresetIds.includes(preset.id);
    let updatedPresetIds: string[];
    const nextCounts = new Map(selectedCounts);

    if (isAlreadySelected) {
      // Toggle OFF: remove only this preset's items and its customizations
      updatedPresetIds = selectedPresetIds.filter(id => id !== preset.id);
      setBowlCustomizations(prev => {
        const next = new Map(prev);
        next.delete(preset.id);
        return next;
      });
      for (const ing of preset.ingredients) {
        const curr = nextCounts.get(ing.itemId) || 0;
        const remaining = curr - ing.qty;
        if (remaining <= 0) {
          nextCounts.delete(ing.itemId);
        } else {
          nextCounts.set(ing.itemId, remaining);
        }
      }
    } else {
      // Toggle ON: add this preset's items without clearing other active presets
      updatedPresetIds = [...selectedPresetIds, preset.id];
      for (const ing of preset.ingredients) {
        const curr = nextCounts.get(ing.itemId) || 0;
        nextCounts.set(ing.itemId, curr + ing.qty);
      }
    }

    setSelectedPresetIds(updatedPresetIds);
    setSelectedCounts(nextCounts);

    // Update bowl title based on active presets
    if (updatedPresetIds.length === 0) {
      setBowlTitle(nextCounts.size > 0 ? 'Custom Fitness Salad Bowl' : 'Empty Bowl');
    } else if (updatedPresetIds.length === 1) {
      const active = presetBowls.find(p => p.id === updatedPresetIds[0]);
      setBowlTitle(active?.name || 'Chef Preset Bowl');
    } else {
      const names = updatedPresetIds
        .map(id => presetBowls.find(p => p.id === id)?.name.replace(' Bowl', ''))
        .filter(Boolean)
        .join(' + ');
      setBowlTitle(`${names} Bowl`);
    }
  };

  const applyIngredientAddition = (targetPresetId: string, item: MenuItem) => {
    setSelectedCounts(prev => {
      const next = new Map(prev);
      const current = next.get(item.id) || 0;
      next.set(item.id, current + 1);
      return next;
    });

    if (selectedPresetIds.length > 0) {
      setBowlCustomizations(prev => {
        const next = new Map(prev);
        const existing = next.get(targetPresetId) || [];
        next.set(targetPresetId, [...existing, item.name]);
        return next;
      });

      if (!bowlTitle.includes('(Customized)')) {
        setBowlTitle(`${bowlTitle} (Customized)`);
      }
    } else {
      setBowlTitle('Custom Fitness Salad Bowl');
    }
  };

  const handleAddItem = (item: MenuItem) => {
    // If 2 or more presets are selected, prompt with multi-bowl choice modal
    if (selectedPresetIds.length >= 2) {
      setMultiBowlTargetItem(item);
      setIsMultiBowlModalOpen(true);
      return;
    }

    // Direct addition for 0 or 1 preset
    applyIngredientAddition(selectedPresetIds[0] || 'custom', item);
  };

  const handleDecreaseItemById = (itemId: string) => {
    setSelectedCounts(prev => {
      const next = new Map(prev);
      const current = next.get(itemId) || 0;
      if (current <= 1) {
        next.delete(itemId);
      } else {
        next.set(itemId, current - 1);
      }
      return next;
    });
  };

  const handleRemoveItemById = (itemId: string) => {
    setSelectedCounts(prev => {
      const next = new Map(prev);
      next.delete(itemId);
      return next;
    });
  };

  // Build list of active order items
  const itemMap = new Map(menuItems.map(m => [m.id, m]));
  const orderBowlItems: OrderBowlItem[] = Array.from(selectedCounts.entries())
    .map(([id, qty]) => {
      const m = itemMap.get(id);
      if (!m) return null;
      return menuItemToOrderItem(m, qty);
    })
    .filter(Boolean) as OrderBowlItem[];

  // Dynamic ingredient-sum calculation
  const totals = calculateItemsTotals(orderBowlItems);
  const totalItemCount = Array.from(selectedCounts.values()).reduce((a, b) => a + b, 0);

  // Compute detailed bowl customization breakdown for WhatsApp pre-order
  const bowlBreakdown: string[] = [];
  if (selectedPresetIds.length > 0) {
    for (const presetId of selectedPresetIds) {
      const preset = presetBowls.find(p => p.id === presetId);
      const added = bowlCustomizations.get(presetId) || [];
      if (added.length > 0) {
        bowlBreakdown.push(`${preset?.name || presetId} (+ ${added.join(', ')})`);
      } else {
        bowlBreakdown.push(`${preset?.name || presetId} (Standard)`);
      }
    }
    const extraAdds = bowlCustomizations.get('extra') || [];
    if (extraAdds.length > 0) {
      bowlBreakdown.push(`Separate Add-On (${extraAdds.join(', ')})`);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 sm:pb-28 text-slate-900 font-sans">
      {/* Header */}
      <CustomerHeader
        stallName={stallName}
        selectedStall={selectedStall}
        hasMultipleStalls={stalls.length > 1}
        onOpenStallSelector={() => setIsStallModalOpen(true)}
        nearestDistanceKm={selectedStall ? distancesMap.get(selectedStall.id) : null}
      />

      <main className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6 lg:space-y-8">
        {/* Loading state indicator */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 p-3 bg-emerald-50 text-emerald-800 rounded-2xl text-xs font-semibold animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Loading freshest menu from counter...</span>
          </div>
        )}

        {/* Section 1: Presets Carousel (With Price, Macros, Why It's Great & Independent Toggle) */}
        <PresetCarousel
          presets={presetBowls}
          menuItems={menuItems}
          selectedPresetIds={selectedPresetIds}
          onTogglePreset={handleTogglePreset}
        />

        {/* Section 2: Unified 2-Column Ingredients & Customizer */}
        <IngredientCustomizer
          items={menuItems}
          selectedCounts={selectedCounts}
          onAddItem={handleAddItem}
          onDecreaseItem={handleDecreaseItemById}
          onRemoveItem={handleRemoveItemById}
        />

        {/* Gym Counter Note */}
        <div className="px-4 py-3 bg-slate-100 rounded-2xl text-xs text-slate-600 text-center font-medium">
          📍 <strong className="text-slate-800">{selectedStall ? `${selectedStall.name} (${selectedStall.area})` : 'Kondapur Stall'}</strong>
          {selectedStall?.addressNote ? ` • ${selectedStall.addressNote}` : ''} — Freshly prepared live for express pickup
        </div>
      </main>

      {/* Floating Macro & WhatsApp Action Bar */}
      <LiveMacroBar
        totals={totals}
        itemCount={totalItemCount}
        onOpenCheckout={() => setIsCheckoutOpen(true)}
      />

      {/* WhatsApp Checkout Modal */}
      <WhatsAppCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        businessWhatsapp={selectedStall?.whatsappNumber || businessWhatsapp}
        bowlTitle={bowlTitle || 'Custom Fitness Salad Bowl'}
        items={orderBowlItems}
        totals={totals}
        bowlBreakdown={bowlBreakdown}
        selectedStall={selectedStall}
        stalls={stalls}
        onSelectStall={stall => setSelectedStall(stall)}
      />

      {/* Multi-Bowl Add Modal (When 2+ presets are active) */}
      <MultiBowlAddModal
        isOpen={isMultiBowlModalOpen}
        onClose={() => {
          setIsMultiBowlModalOpen(false);
          setMultiBowlTargetItem(null);
        }}
        item={multiBowlTargetItem}
        selectedPresets={presetBowls.filter(p => selectedPresetIds.includes(p.id))}
        menuItemsMap={itemMap}
        bowlCustomizations={bowlCustomizations}
        onConfirmAdd={(targetId, item) => applyIngredientAddition(targetId, item)}
      />

      {/* Stall Selector Modal */}
      <StallSelectorModal
        isOpen={isStallModalOpen}
        onClose={() => setIsStallModalOpen(false)}
        stalls={stalls}
        selectedStallId={selectedStall?.id || ''}
        onSelectStall={stall => setSelectedStall(stall)}
        distancesMap={distancesMap}
        onDetectLocation={handleDetectLocation}
        isDetectingLocation={isDetectingLocation}
      />
    </div>
  );
};
