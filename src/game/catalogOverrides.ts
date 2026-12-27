import { isSafeAssetUrl } from './contentManifest';
import type { RarityId } from './rules';

export type CatalogOverrideCategory = 'sk' | 'hat' | 'wp' | 'kt' | 'em' | 'tr';
export type ObtainMethodId = 'shop' | 'free' | 'wheel' | 'quest' | 'event' | 'locked';
export type WeaponEffectId = 'none' | 'glow' | 'neon' | 'fire' | 'ice' | 'gold';
export type HatFitModeId = 'cap' | 'crown' | 'wizard' | 'fullMask';

export interface CatalogItemOverride {
  name?: string;
  rarity?: RarityId;
  price?: number;
  currency?: 'coins' | 'gems' | 'free';
  obtainMethod?: ObtainMethodId;
  customGlbUrl?: string;
  deleted?: boolean;
  // Optional GLB hat/mask tuning
  hatScale?: number;
  hatOffsetX?: number;
  hatOffsetY?: number;
  hatOffsetZ?: number;
  hatFitMode?: HatFitModeId;
  // Per-skin hat/mask anchor offset tuning keyed by skin index string (e.g. "28")
  perSkinOffsets?: Record<string, HatSkinOffset>;
  // Optional weapon tuning
  weaponModelName?: string;
  weaponColorHex?: string;
  weaponEmissiveHex?: string;
  weaponEffect?: WeaponEffectId;
  updatedAt?: string;
}

export interface HatSkinOffset {
  scale?: number;
  x?: number;
  y?: number;
  z?: number;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
}

export interface CatalogOverridesStore {
  version: 1;
  items: Record<string, CatalogItemOverride>;
}

const STORAGE_KEY = 'hero_arena_catalog_overrides_v1';
const VALID_RARITIES = new Set<RarityId>(['common', 'rare', 'epic', 'legend', 'mythic']);
const VALID_CURRENCIES = new Set(['coins', 'gems', 'free']);
const VALID_METHODS = new Set<ObtainMethodId>(['shop', 'free', 'wheel', 'quest', 'event', 'locked']);
const VALID_EFFECTS = new Set<WeaponEffectId>(['none', 'glow', 'neon', 'fire', 'ice', 'gold']);
const VALID_HAT_MODES = new Set<HatFitModeId>(['cap', 'crown', 'wizard', 'fullMask']);

export const OBTAIN_METHOD_LABELS: Record<ObtainMethodId, string> = {
  shop: 'المتجر',
  free: 'مجاني',
  wheel: 'عجلة الحظ',
  quest: 'التحديات',
  event: 'حدث خاص',
  locked: 'مقفل',
};

export const WEAPON_EFFECT_LABELS: Record<WeaponEffectId, string> = {
  none: 'بدون',
  glow: 'توهج ناعم',
  neon: 'نيون مشع',
  fire: 'ناري',
  ice: 'جليدي',
  gold: 'ذهبي ملكي',
};

let memoryStore: CatalogOverridesStore | null = null;
const listeners = new Set<() => void>();

export function makeOverrideKey(cat: CatalogOverrideCategory, index: number): string {
  return `${cat}:${index}`;
}

export function sanitizeOverride(raw: unknown): CatalogItemOverride | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out: CatalogItemOverride = {};

  if (typeof r.name === 'string') {
    const trimmed = r.name.trim().slice(0, 48);
    if (trimmed) out.name = trimmed;
  }
  if (typeof r.rarity === 'string' && VALID_RARITIES.has(r.rarity as RarityId)) {
    out.rarity = r.rarity as RarityId;
  }
  if (typeof r.price === 'number' && Number.isFinite(r.price)) {
    out.price = Math.max(0, Math.min(999999, Math.round(r.price)));
  }
  if (typeof r.currency === 'string' && VALID_CURRENCIES.has(r.currency)) {
    out.currency = r.currency as 'coins' | 'gems' | 'free';
  }
  if (typeof r.obtainMethod === 'string' && VALID_METHODS.has(r.obtainMethod as ObtainMethodId)) {
    out.obtainMethod = r.obtainMethod as ObtainMethodId;
  }
  if (typeof r.customGlbUrl === 'string' && r.customGlbUrl.trim()) {
    const u = r.customGlbUrl.trim();
    if (isSafeAssetUrl(u)) out.customGlbUrl = u;
  }
  if (typeof r.deleted === 'boolean') {
    out.deleted = r.deleted;
  }
  if (typeof r.hatScale === 'number' && Number.isFinite(r.hatScale)) {
    out.hatScale = Math.max(0.2, Math.min(3.5, +r.hatScale.toFixed(3)));
  }
  if (typeof r.hatOffsetX === 'number' && Number.isFinite(r.hatOffsetX)) {
    out.hatOffsetX = Math.max(-0.6, Math.min(0.6, +r.hatOffsetX.toFixed(3)));
  }
  if (typeof r.hatOffsetY === 'number' && Number.isFinite(r.hatOffsetY)) {
    out.hatOffsetY = Math.max(-1.0, Math.min(1.0, +r.hatOffsetY.toFixed(3)));
  }
  if (typeof r.hatOffsetZ === 'number' && Number.isFinite(r.hatOffsetZ)) {
    out.hatOffsetZ = Math.max(-1.0, Math.min(1.0, +r.hatOffsetZ.toFixed(3)));
  }
  if (typeof r.hatFitMode === 'string' && VALID_HAT_MODES.has(r.hatFitMode as HatFitModeId)) {
    out.hatFitMode = r.hatFitMode as HatFitModeId;
  }
  if (r.perSkinOffsets && typeof r.perSkinOffsets === 'object') {
    const cleanedMap: Record<string, HatSkinOffset> = {};
    for (const [skKey, rawOff] of Object.entries(r.perSkinOffsets as Record<string, unknown>)) {
      if (!/^\d{1,3}$/.test(skKey) || !rawOff || typeof rawOff !== 'object') continue;
      const ro = rawOff as Record<string, unknown>;
      const off: HatSkinOffset = {};
      if (typeof ro.scale === 'number' && Number.isFinite(ro.scale)) {
        off.scale = Math.max(0.2, Math.min(3.5, +ro.scale.toFixed(3)));
      }
      if (typeof ro.x === 'number' && Number.isFinite(ro.x)) {
        off.x = Math.max(-0.8, Math.min(0.8, +ro.x.toFixed(3)));
      }
      if (typeof ro.y === 'number' && Number.isFinite(ro.y)) {
        off.y = Math.max(-1.0, Math.min(1.0, +ro.y.toFixed(3)));
      }
      if (typeof ro.z === 'number' && Number.isFinite(ro.z)) {
        off.z = Math.max(-1.0, Math.min(1.0, +ro.z.toFixed(3)));
      }
      if (typeof ro.rotX === 'number' && Number.isFinite(ro.rotX)) {
        off.rotX = Math.max(-Math.PI, Math.min(Math.PI, +ro.rotX.toFixed(3)));
      }
      if (typeof ro.rotY === 'number' && Number.isFinite(ro.rotY)) {
        off.rotY = Math.max(-Math.PI, Math.min(Math.PI, +ro.rotY.toFixed(3)));
      }
      if (typeof ro.rotZ === 'number' && Number.isFinite(ro.rotZ)) {
        off.rotZ = Math.max(-Math.PI, Math.min(Math.PI, +ro.rotZ.toFixed(3)));
      }
      if (Object.keys(off).length > 0) cleanedMap[skKey] = off;
    }
    if (Object.keys(cleanedMap).length > 0) out.perSkinOffsets = cleanedMap;
  }
  if (typeof r.weaponModelName === 'string' && r.weaponModelName.trim()) {
    out.weaponModelName = r.weaponModelName.trim().slice(0, 48);
  }
  if (typeof r.weaponColorHex === 'string' && /^#[0-9a-f]{6}$/i.test(r.weaponColorHex)) {
    out.weaponColorHex = r.weaponColorHex.toLowerCase();
  }
  if (typeof r.weaponEmissiveHex === 'string' && /^#[0-9a-f]{6}$/i.test(r.weaponEmissiveHex)) {
    out.weaponEmissiveHex = r.weaponEmissiveHex.toLowerCase();
  }
  if (typeof r.weaponEffect === 'string' && VALID_EFFECTS.has(r.weaponEffect as WeaponEffectId)) {
    out.weaponEffect = r.weaponEffect as WeaponEffectId;
  }
  if (typeof r.updatedAt === 'string') {
    out.updatedAt = r.updatedAt;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function loadCatalogOverrides(): CatalogOverridesStore {
  if (memoryStore) return memoryStore;
  const fallback: CatalogOverridesStore = { version: 1, items: {} };
  if (typeof window === 'undefined' || !window.localStorage) {
    memoryStore = fallback;
    return memoryStore;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryStore = fallback;
      return memoryStore;
    }
    const parsed = JSON.parse(raw) as Partial<CatalogOverridesStore>;
    const items: Record<string, CatalogItemOverride> = {};
    if (parsed && parsed.items && typeof parsed.items === 'object') {
      for (const [k, v] of Object.entries(parsed.items)) {
        if (!/^(sk|hat|wp|kt|em|tr):\d+$/.test(k)) continue;
        const clean = sanitizeOverride(v);
        if (clean) items[k] = clean;
      }
    }
    memoryStore = { version: 1, items };
  } catch {
    memoryStore = fallback;
  }
  return memoryStore;
}

function persistStore(store: CatalogOverridesStore): void {
  memoryStore = store;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota errors on restricted devices
    }
  }
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Isolate listener errors
    }
  });
}

export function subscribeCatalogOverrides(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getCatalogOverride(
  cat: CatalogOverrideCategory,
  index: number
): CatalogItemOverride | null {
  const store = loadCatalogOverrides();
  return store.items[makeOverrideKey(cat, index)] ?? null;
}

export function setCatalogOverride(
  cat: CatalogOverrideCategory,
  index: number,
  patch: CatalogItemOverride
): void {
  const store = loadCatalogOverrides();
  const key = makeOverrideKey(cat, index);
  const merged = sanitizeOverride({
    ...(store.items[key] ?? {}),
    ...patch,
    updatedAt: new Date().toISOString(),
  });
  const nextItems = { ...store.items };
  if (merged) nextItems[key] = merged;
  else delete nextItems[key];
  persistStore({ version: 1, items: nextItems });
}

export function clearCatalogOverride(cat: CatalogOverrideCategory, index: number): void {
  const store = loadCatalogOverrides();
  const key = makeOverrideKey(cat, index);
  if (!(key in store.items)) return;
  const nextItems = { ...store.items };
  delete nextItems[key];
  persistStore({ version: 1, items: nextItems });
}

export function resetAllCatalogOverrides(): void {
  persistStore({ version: 1, items: {} });
}

export function applyCloudCatalogOverrides(cloudStore: CatalogOverridesStore): void {
  const items: Record<string, CatalogItemOverride> = {};
  if (cloudStore && cloudStore.items && typeof cloudStore.items === 'object') {
    for (const [k, v] of Object.entries(cloudStore.items)) {
      if (!/^(sk|hat|wp|kt|em|tr):\d+$/.test(k)) continue;
      const clean = sanitizeOverride(v);
      if (clean) items[k] = clean;
    }
  }
  persistStore({ version: 1, items });
}

export function exportCatalogOverridesJson(): string {
  return JSON.stringify(loadCatalogOverrides(), null, 2);
}

export function importCatalogOverridesJson(jsonText: string): {
  ok: boolean;
  count: number;
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<CatalogOverridesStore>;
    if (!parsed || typeof parsed !== 'object' || !parsed.items || typeof parsed.items !== 'object') {
      return { ok: false, count: 0, error: 'صيغة ملف JSON غير صالحة' };
    }
    const items: Record<string, CatalogItemOverride> = {};
    for (const [k, v] of Object.entries(parsed.items)) {
      if (!/^(sk|hat|wp|kt|em|tr):\d+$/.test(k)) continue;
      const clean = sanitizeOverride(v);
      if (clean) items[k] = clean;
    }
    persistStore({ version: 1, items });
    return { ok: true, count: Object.keys(items).length };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : 'تعذر قراءة JSON',
    };
  }
}

export function resolveItemDisplayName(
  cat: CatalogOverrideCategory,
  index: number,
  fallbackName: string
): string {
  const ov = getCatalogOverride(cat, index);
  return ov?.name ?? fallbackName;
}

export function resolveItemEffectivePricing(
  cat: CatalogOverrideCategory,
  index: number,
  fallbackCoins: number,
  fallbackGems?: number
): { currency: 'coins' | 'gems' | 'free'; price: number; obtainMethod: ObtainMethodId } {
  const ov = getCatalogOverride(cat, index);
  const obtainMethod: ObtainMethodId = ov?.obtainMethod ?? (fallbackCoins === 0 && !fallbackGems ? 'free' : 'shop');
  if (obtainMethod === 'free' || ov?.currency === 'free') {
    return { currency: 'free', price: 0, obtainMethod: ov?.obtainMethod ?? 'free' };
  }
  if (ov?.currency && typeof ov.price === 'number') {
    return { currency: ov.currency, price: ov.price, obtainMethod };
  }
  if (typeof fallbackGems === 'number' && fallbackGems > 0) {
    return { currency: 'gems', price: fallbackGems, obtainMethod };
  }
  return { currency: 'coins', price: fallbackCoins, obtainMethod };
}

export function isItemHiddenByOverride(cat: CatalogOverrideCategory, index: number): boolean {
  return Boolean(getCatalogOverride(cat, index)?.deleted);
}

/** Pure helper returning a numeric 0xRRGGBB color from hex string or fallback */
export function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  return parseInt(hex.slice(1), 16);
}

/** Pure helper returning resolved per-skin hat/mask anchor offset combined with global hat override */
export function resolveEffectiveHatOverride(
  hatIdx: number,
  skinIdx?: number
): {
  hatScale: number;
  hatOffsetX: number;
  hatOffsetY: number;
  hatOffsetZ: number;
  hatRotX: number;
  hatRotY: number;
  hatRotZ: number;
  hatFitMode?: HatFitModeId;
} {
  const ov = getCatalogOverride('hat', hatIdx);
  const per = typeof skinIdx === 'number' && ov?.perSkinOffsets ? ov.perSkinOffsets[String(skinIdx)] : undefined;
  return {
    hatScale: (ov?.hatScale ?? 1) * (per?.scale ?? 1),
    hatOffsetX: (ov?.hatOffsetX ?? 0) + (per?.x ?? 0),
    hatOffsetY: (ov?.hatOffsetY ?? 0) + (per?.y ?? 0),
    hatOffsetZ: (ov?.hatOffsetZ ?? 0) + (per?.z ?? 0),
    hatRotX: per?.rotX ?? 0,
    hatRotY: per?.rotY ?? 0,
    hatRotZ: per?.rotZ ?? 0,
    hatFitMode: ov?.hatFitMode,
  };
}
