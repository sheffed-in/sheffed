import { StallSettings, DEFAULT_STALLS, BRAND_NAME, LEGACY_BRAND_NAMES } from '../types/settings';
import { getAllMenuItems, getAllPresetBowls, saveStallSettings } from './db';
import { MenuItem, PresetBowl, PublicMenuPayload } from '../types/menu';
import { calculatePresetTotals } from './macroCalculator';

/**
 * Extracts a compressed data URL or image URL from menu items / preset bowls,
 * supporting `imageUrl`, `image`, or `photo` keys for backwards-compatible menu.json sync.
 */
export function extractMenuImageUrl(raw: {
  imageUrl?: string;
  image?: string;
  photo?: string;
}): string | undefined {
  const candidate = raw.imageUrl || raw.image || raw.photo;
  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : undefined;
}

/**
 * Sanitizes a MenuItem for public menu.json export (strips internal cost/margin fields, keeps public photo URL/data).
 */
export function sanitizePublicMenuItem(item: MenuItem & { image?: string; photo?: string }): MenuItem {
  const imageUrl = extractMenuImageUrl(item);
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    unit: item.unit,
    servingSize: item.servingSize,
    servingSizeDisplay: item.servingSizeDisplay,
    price: item.price,
    kcal: item.kcal,
    protein: item.protein,
    fiber: item.fiber,
    active: item.active !== undefined ? item.active : true,
    ...(item.isSoldOut !== undefined ? { isSoldOut: item.isSoldOut } : {}),
    ...(item.highlight ? { highlight: item.highlight } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

/**
 * Sanitizes a PresetBowl for public menu.json export while preserving optional imageUrl/image/photo.
 */
export function sanitizePublicPresetBowl(
  preset: PresetBowl & { image?: string; photo?: string },
  menuItemsMap: Map<string, MenuItem>
): PresetBowl {
  const dyn = calculatePresetTotals(preset, menuItemsMap);
  const imageUrl = extractMenuImageUrl(preset);

  return {
    id: preset.id,
    name: preset.name,
    tagline: preset.tagline,
    description: preset.description,
    basePrice: dyn.totalPrice,
    ingredients: preset.ingredients || [],
    totalKcal: dyn.totalKcal,
    totalProtein: dyn.totalProtein,
    totalFiber: dyn.totalFiber,
    active: preset.active !== undefined ? preset.active : true,
    ...(preset.badge ? { badge: preset.badge } : {}),
    ...(preset.whyGreat ? { whyGreat: preset.whyGreat } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

/**
 * Normalizes imported or fetched menu.json payloads so `imageUrl`, `image`, and `photo`
 * fields all map cleanly onto MenuItem and PresetBowl without breaking older menu.json files.
 */
export function normalizePublicMenuPayload(raw: any): Partial<PublicMenuPayload> {
  if (!raw || typeof raw !== 'object') return {};

  const menuItems: MenuItem[] | undefined = Array.isArray(raw.menuItems)
    ? raw.menuItems.map((item: any) => sanitizePublicMenuItem(item))
    : undefined;

  const menuItemsMap = new Map((menuItems || []).map(m => [m.id, m]));

  const presetBowls: PresetBowl[] | undefined = Array.isArray(raw.presetBowls)
    ? raw.presetBowls.map((preset: any) => {
        const imageUrl = extractMenuImageUrl(preset);
        if (menuItemsMap.size > 0) {
          return sanitizePublicPresetBowl(preset, menuItemsMap);
        }
        return {
          ...preset,
          ...(imageUrl ? { imageUrl } : {}),
        };
      })
    : undefined;

  const rawStall = typeof raw.stallName === 'string' ? raw.stallName.trim() : undefined;
  const cleanedStall =
    rawStall && LEGACY_BRAND_NAMES.some(b => b.toLowerCase() === rawStall.toLowerCase())
      ? ''
      : rawStall;

  return {
    brandName: BRAND_NAME,
    stallName: cleanedStall,
    businessWhatsapp: typeof raw.businessWhatsapp === 'string' ? raw.businessWhatsapp : undefined,
    upiVpa: typeof raw.upiVpa === 'string' ? raw.upiVpa : undefined,
    lastUpdated: typeof raw.lastUpdated === 'string' ? raw.lastUpdated : undefined,
    stalls: Array.isArray(raw.stalls) ? raw.stalls : undefined,
    menuItems,
    presetBowls,
  };
}

/**
 * Creates the public menu payload strictly containing only public customer-facing data
 * Excludes any tokens, private configs, or internal purchase cost / profit fields.
 * Dynamically computes preset bowl price and macros from current ingredient database rates.
 */
export async function generatePublicMenuPayload(settings: StallSettings): Promise<PublicMenuPayload> {
  const menuItems = await getAllMenuItems();
  const presetBowls = await getAllPresetBowls();
  const menuItemsMap = new Map(menuItems.map(m => [m.id, m]));

  const publicMenuItems = menuItems
    .filter(item => item.active)
    .map(item => sanitizePublicMenuItem(item));

  const updatedPresets = presetBowls
    .filter(bowl => bowl.active)
    .map(preset => sanitizePublicPresetBowl(preset, menuItemsMap));

  return {
    brandName: BRAND_NAME,
    stallName: (settings.stallName || "").trim(),
    businessWhatsapp: settings.businessWhatsapp || "919999999999",
    upiVpa: settings.upiVpa || "",
    lastUpdated: new Date().toISOString(),
    stalls: settings.stalls && settings.stalls.length > 0 ? settings.stalls : DEFAULT_STALLS,
    menuItems: publicMenuItems,
    presetBowls: updatedPresets,
  };
}

/**
 * UTF-8 safe base64 encoding for browser
 */
function utf8ToBase64(str: string): string {
  return window.btoa(unescape(encodeURIComponent(str)));
}

export interface SyncResult {
  success: boolean;
  message: string;
  syncedAt?: string;
  commitUrl?: string;
}

/**
 * Pushes menu.json to GitHub repository via GitHub Contents API
 */
export async function syncMenuToGitHub(settings: StallSettings): Promise<SyncResult> {
  if (!settings.githubOwner || !settings.githubRepo || !settings.githubPat) {
    return {
      success: false,
      message: 'GitHub Owner, Repository Name, and Personal Access Token (PAT) are required in Settings.',
    };
  }

  const owner = settings.githubOwner.trim();
  const repo = settings.githubRepo.trim();
  const branch = (settings.githubBranch || 'main').trim();
  const token = settings.githubPat.trim();
  const path = 'public/menu.json';

  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;

  try {
    // Step 1: Check if file already exists to get its current sha
    let existingSha: string | undefined = undefined;

    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/vnd.github.v3+json',
        'Authorization': `Bearer ${token}`,
      },
    });

    if (getRes.status === 200) {
      const existingData = await getRes.json();
      existingSha = existingData.sha;
    } else if (getRes.status === 404) {
      // File does not exist yet; sha is left undefined
      existingSha = undefined;
    } else if (getRes.status === 401 || getRes.status === 403) {
      const err = await getRes.json().catch(() => ({}));
      return {
        success: false,
        message: `GitHub Authentication failed (${getRes.status}): ${err.message || 'Invalid Token or insufficient permissions. Ensure your PAT has "Contents: Read and write" permission.'}`,
      };
    }

    // Step 2: Prepare JSON content
    const publicPayload = await generatePublicMenuPayload(settings);
    const jsonString = JSON.stringify(publicPayload, null, 2);
    const base64Content = utf8ToBase64(jsonString);

    // Step 3: PUT file to repository
    const putBody: Record<string, any> = {
      message: "Update menu.json from Sheffed Stall App",
      content: base64Content,
      branch: branch,
    };
    if (existingSha) {
      putBody.sha = existingSha;
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        'Accept': 'application/vnd.github.v3+json',
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(putBody),
    });

    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      return {
        success: false,
        message: `Failed to commit to GitHub (${putRes.status}): ${errData.message || 'Unknown error'}`,
      };
    }

    const resultData = await putRes.json();
    const syncedAt = new Date().toISOString();

    // Update settings with last synced timestamp
    await saveStallSettings({
      ...settings,
      lastSyncedAt: syncedAt,
    });

    return {
      success: true,
      message: `Successfully pushed menu.json to ${owner}/${repo} (${branch})!`,
      syncedAt: syncedAt,
      commitUrl: resultData.commit?.html_url,
    };
  } catch (error: any) {
    return {
      success: false,
      message: `Network error syncing with GitHub: ${error.message || error}`,
    };
  }
}

/**
 * Fallback: Download menu.json directly to disk for manual commit
 */
export async function downloadMenuJsonFallback(settings: StallSettings): Promise<void> {
  const publicPayload = await generatePublicMenuPayload(settings);
  const jsonString = JSON.stringify(publicPayload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = 'menu.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
