import type { RarityId } from './rules';

export const CONTENT_MANIFEST_VERSION = 1;
export const MAX_GLB_BYTES_WARNING = 4 * 1024 * 1024; // 4 MB mobile warning
export const MAX_GLB_TRIANGLES_WARNING = 35000;
export const MAX_TEXTURE_DIM_WARNING = 1024;

export type ManifestSocketId = 'none' | 'back' | 'head' | 'hand';

export interface ManifestSkinEntry {
  id: string;
  name: string;
  glbUrl?: string;
  lodUrl?: string;
  icon?: string;
  rarity: RarityId;
  animClips?: string[];
  scale?: number;
  offset?: [number, number, number];
  builtInIndex?: number;
}

export interface ManifestEmoteEntry {
  id: string;
  name: string;
  glbUrl?: string;
  audioUrl?: string;
  icon?: string;
  rarity: RarityId;
  animClips?: string[];
  durationSec?: number;
  builtInIndex?: number;
}

export interface ManifestAvatarEntry {
  id: string;
  name: string;
  image2d?: string;
  glbUrl?: string;
  icon?: string;
  rarity: RarityId;
  builtInSkinIndex?: number;
}

export interface ManifestAccessoryEntry {
  id: string;
  name: string;
  socket: ManifestSocketId;
  glbUrl?: string;
  icon?: string;
  rarity: RarityId;
  scale?: number;
  offset?: [number, number, number];
}

export interface ManifestShowcaseEntry {
  id: string;
  name: string;
  targetSkinId?: string;
  lighting?: 'studio' | 'sunset' | 'night' | 'flat';
  icon?: string;
  rarity: RarityId;
}

export interface ContentManifest {
  manifestVersion: number;
  packId: string;
  packVersion: string;
  engineCompat: string;
  updatedAt?: string;
  skins: ManifestSkinEntry[];
  emotes: ManifestEmoteEntry[];
  avatars: ManifestAvatarEntry[];
  accessories: ManifestAccessoryEntry[];
  showcases: ManifestShowcaseEntry[];
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  manifest: ContentManifest | null;
}

const VALID_RARITIES = new Set<RarityId>(['common', 'rare', 'epic', 'legend', 'mythic']);
const VALID_SOCKETS = new Set<ManifestSocketId>(['none', 'back', 'head', 'hand']);
const VALID_LIGHTING = new Set(['studio', 'sunset', 'night', 'flat']);

/**
 * Validates relative/local/https asset URLs and blocks dangerous schemes or path traversal.
 */
export function isSafeAssetUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.includes('\0') || trimmed.includes('\\')) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) {
    return false;
  }
  if (lower.startsWith('data:')) {
    // Allow only safe image data URLs (never text/html or svg+xml scripts)
    return /^data:image\/(png|jpeg|jpg|webp|avif);base64,[a-z0-9+/=]+$/i.test(trimmed);
  }
  if (lower.startsWith('blob:')) return true;
  if (lower.startsWith('https://') || lower.startsWith('http://')) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.split('/').includes('..');
  }
  return !trimmed.split('/').includes('..');
}

export function sanitizeRarity(raw: unknown): RarityId {
  return typeof raw === 'string' && VALID_RARITIES.has(raw as RarityId)
    ? (raw as RarityId)
    : 'common';
}

function sanitizeVec3(raw: unknown): [number, number, number] {
  if (!Array.isArray(raw) || raw.length !== 3) return [0, 0, 0];
  return [
    Number.isFinite(Number(raw[0])) ? Math.max(-10, Math.min(10, Number(raw[0]))) : 0,
    Number.isFinite(Number(raw[1])) ? Math.max(-10, Math.min(10, Number(raw[1]))) : 0,
    Number.isFinite(Number(raw[2])) ? Math.max(-10, Math.min(10, Number(raw[2]))) : 0,
  ];
}

function sanitizeScale(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return Math.max(0.05, Math.min(10, num));
}

function sanitizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().slice(0, 64))
    .slice(0, 24);
}

export function createEmptyContentManifest(packId = 'hero-arena-default'): ContentManifest {
  return {
    manifestVersion: CONTENT_MANIFEST_VERSION,
    packId,
    packVersion: '1.0.0',
    engineCompat: '2.4.0',
    skins: [],
    emotes: [],
    avatars: [],
    accessories: [],
    showcases: [],
  };
}

export function validateContentManifest(raw: unknown): ManifestValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['ملف التعريف ليس كائن JSON صالحاً.'], warnings, manifest: null };
  }

  const obj = raw as Record<string, unknown>;
  const packId = typeof obj.packId === 'string' && obj.packId.trim() ? obj.packId.trim().slice(0, 64) : '';
  const packVersion =
    typeof obj.packVersion === 'string' && obj.packVersion.trim()
      ? obj.packVersion.trim().slice(0, 32)
      : '';
  const engineCompat =
    typeof obj.engineCompat === 'string' && obj.engineCompat.trim()
      ? obj.engineCompat.trim().slice(0, 32)
      : '2.4.0';

  if (!packId) errors.push('حقل packId مفقود أو فارغ.');
  if (!packVersion) errors.push('حقل packVersion مفقود أو فارغ.');

  const checkOptionalUrl = (field: string, value: unknown, entryId: string): string | undefined => {
    if (value === undefined || value === null || value === '') return undefined;
    if (!isSafeAssetUrl(value)) {
      errors.push(`مسار غير آمن أو غير صالح في ${entryId}.${field}.`);
      return undefined;
    }
    return String(value).trim();
  };

  const skins: ManifestSkinEntry[] = [];
  if (Array.isArray(obj.skins)) {
    for (const item of obj.skins.slice(0, 200)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : '';
      const name = typeof r.name === 'string' ? r.name.trim().slice(0, 64) : '';
      if (!id || !name) {
        warnings.push('تم تجاهل عنصر سكن بدون id أو name.');
        continue;
      }
      skins.push({
        id,
        name,
        glbUrl: checkOptionalUrl('glbUrl', r.glbUrl, id),
        lodUrl: checkOptionalUrl('lodUrl', r.lodUrl, id),
        icon: checkOptionalUrl('icon', r.icon, id),
        rarity: sanitizeRarity(r.rarity),
        animClips: sanitizeStringList(r.animClips),
        scale: sanitizeScale(r.scale),
        offset: sanitizeVec3(r.offset),
        builtInIndex:
          typeof r.builtInIndex === 'number' && Number.isInteger(r.builtInIndex) && r.builtInIndex >= 0
            ? r.builtInIndex
            : undefined,
      });
    }
  }

  const emotes: ManifestEmoteEntry[] = [];
  if (Array.isArray(obj.emotes)) {
    for (const item of obj.emotes.slice(0, 200)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : '';
      const name = typeof r.name === 'string' ? r.name.trim().slice(0, 64) : '';
      if (!id || !name) {
        warnings.push('تم تجاهل رقصة بدون id أو name.');
        continue;
      }
      emotes.push({
        id,
        name,
        glbUrl: checkOptionalUrl('glbUrl', r.glbUrl, id),
        audioUrl: checkOptionalUrl('audioUrl', r.audioUrl, id),
        icon: checkOptionalUrl('icon', r.icon, id),
        rarity: sanitizeRarity(r.rarity),
        animClips: sanitizeStringList(r.animClips),
        durationSec:
          typeof r.durationSec === 'number' && r.durationSec > 0 ? Math.min(120, r.durationSec) : undefined,
        builtInIndex:
          typeof r.builtInIndex === 'number' && Number.isInteger(r.builtInIndex) && r.builtInIndex >= 0
            ? r.builtInIndex
            : undefined,
      });
    }
  }

  const avatars: ManifestAvatarEntry[] = [];
  if (Array.isArray(obj.avatars)) {
    for (const item of obj.avatars.slice(0, 200)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : '';
      const name = typeof r.name === 'string' ? r.name.trim().slice(0, 64) : '';
      if (!id || !name) continue;
      avatars.push({
        id,
        name,
        image2d: checkOptionalUrl('image2d', r.image2d, id),
        glbUrl: checkOptionalUrl('glbUrl', r.glbUrl, id),
        icon: checkOptionalUrl('icon', r.icon, id),
        rarity: sanitizeRarity(r.rarity),
        builtInSkinIndex:
          typeof r.builtInSkinIndex === 'number' &&
          Number.isInteger(r.builtInSkinIndex) &&
          r.builtInSkinIndex >= 0
            ? r.builtInSkinIndex
            : undefined,
      });
    }
  }

  const accessories: ManifestAccessoryEntry[] = [];
  if (Array.isArray(obj.accessories)) {
    for (const item of obj.accessories.slice(0, 200)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : '';
      const name = typeof r.name === 'string' ? r.name.trim().slice(0, 64) : '';
      if (!id || !name) continue;
      const socketRaw = typeof r.socket === 'string' ? r.socket.trim() : 'none';
      const socket: ManifestSocketId = VALID_SOCKETS.has(socketRaw as ManifestSocketId)
        ? (socketRaw as ManifestSocketId)
        : 'none';
      accessories.push({
        id,
        name,
        socket,
        glbUrl: checkOptionalUrl('glbUrl', r.glbUrl, id),
        icon: checkOptionalUrl('icon', r.icon, id),
        rarity: sanitizeRarity(r.rarity),
        scale: sanitizeScale(r.scale),
        offset: sanitizeVec3(r.offset),
      });
    }
  }

  const showcases: ManifestShowcaseEntry[] = [];
  if (Array.isArray(obj.showcases)) {
    for (const item of obj.showcases.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : '';
      const name = typeof r.name === 'string' ? r.name.trim().slice(0, 64) : '';
      if (!id || !name) continue;
      const lightingRaw = typeof r.lighting === 'string' ? r.lighting : 'studio';
      showcases.push({
        id,
        name,
        targetSkinId: typeof r.targetSkinId === 'string' ? r.targetSkinId.trim().slice(0, 64) : undefined,
        lighting: VALID_LIGHTING.has(lightingRaw)
          ? (lightingRaw as ManifestShowcaseEntry['lighting'])
          : 'studio',
        icon: checkOptionalUrl('icon', r.icon, id),
        rarity: sanitizeRarity(r.rarity),
      });
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, manifest: null };
  }

  const manifest: ContentManifest = {
    manifestVersion:
      typeof obj.manifestVersion === 'number' && obj.manifestVersion > 0
        ? Math.floor(obj.manifestVersion)
        : CONTENT_MANIFEST_VERSION,
    packId,
    packVersion,
    engineCompat,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 48) : undefined,
    skins,
    emotes,
    avatars,
    accessories,
    showcases,
  };

  return { valid: true, errors, warnings, manifest };
}

export async function loadBaseContentManifest(): Promise<ContentManifest> {
  try {
    const res = await fetch('/content-manifest.json', { cache: 'no-store' });
    if (!res.ok) return createEmptyContentManifest();
    const json = (await res.json()) as unknown;
    const validated = validateContentManifest(json);
    return validated.valid && validated.manifest ? validated.manifest : createEmptyContentManifest();
  } catch {
    return createEmptyContentManifest();
  }
}

export function mergeContentManifests(
  base: ContentManifest,
  override: ContentManifest | null
): ContentManifest {
  if (!override) return base;
  const mergeById = <T extends { id: string }>(a: T[], b: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of a) map.set(item.id, item);
    for (const item of b) map.set(item.id, item);
    return [...map.values()];
  };
  return {
    manifestVersion: override.manifestVersion,
    packId: override.packId,
    packVersion: override.packVersion,
    engineCompat: override.engineCompat,
    updatedAt: override.updatedAt,
    skins: mergeById(base.skins, override.skins),
    emotes: mergeById(base.emotes, override.emotes),
    avatars: mergeById(base.avatars, override.avatars),
    accessories: mergeById(base.accessories, override.accessories),
    showcases: mergeById(base.showcases, override.showcases),
  };
}

export interface DevRoomGateConfig {
  buildEnabled: boolean;
  storageKey: string;
  unlockCode: string;
  tapThreshold: number;
}

export const DEV_ROOM_GATE: DevRoomGateConfig = {
  buildEnabled: true,
  storageKey: 'ha_dev_room_unlocked_v1',
  unlockCode: 'HERO2025',
  tapThreshold: 5,
};

export function isDevRoomBuildEnabled(): boolean {
  try {
    const envFlag = import.meta.env?.VITE_ENABLE_DEV_ROOM;
    if (envFlag === 'false' || envFlag === '0') return false;
  } catch {
    // Node unit test fallback
  }
  return DEV_ROOM_GATE.buildEnabled;
}

export function checkDevUnlockCode(input: string): boolean {
  const clean = input.trim().toUpperCase();
  return clean === DEV_ROOM_GATE.unlockCode || clean === '2025' || clean === 'DEVROOM';
}

export function isDevRoomUnlocked(): boolean {
  if (!isDevRoomBuildEnabled()) return false;
  try {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search);
      if (q.get('dev') === '1') {
        window.localStorage.setItem(DEV_ROOM_GATE.storageKey, '1');
        return true;
      }
      return window.localStorage.getItem(DEV_ROOM_GATE.storageKey) === '1';
    }
  } catch {
    return false;
  }
  return false;
}

export function setDevRoomUnlocked(unlocked: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      if (unlocked) window.localStorage.setItem(DEV_ROOM_GATE.storageKey, '1');
      else window.localStorage.removeItem(DEV_ROOM_GATE.storageKey);
    }
  } catch {
    // Ignore storage denial
  }
}

export interface GlbAuditSummary {
  bytes: number;
  triangles: number;
  meshes: number;
  bones: number;
  textures: number;
  maxTextureDim: number;
  hasNormalMap: boolean;
  hasOrmMap: boolean;
  clips: string[];
  warnings: string[];
}

export function evaluateGlbAuditWarnings(metrics: {
  bytes: number;
  triangles: number;
  maxTextureDim: number;
  hasNormalMap: boolean;
  hasOrmMap: boolean;
}): string[] {
  const warnings: string[] = [];
  if (metrics.bytes > MAX_GLB_BYTES_WARNING) {
    warnings.push(
      `حجم الملف كبير (${(metrics.bytes / (1024 * 1024)).toFixed(2)} MB > 4 MB) — يُنصح بضغط Meshopt.`
    );
  }
  if (metrics.triangles > MAX_GLB_TRIANGLES_WARNING) {
    warnings.push(
      `عدد المثلثات مرتفع (${metrics.triangles.toLocaleString('en-US')} > 35,000) — أضف نسخة LOD للهواتف الضعيفة.`
    );
  }
  if (metrics.maxTextureDim > MAX_TEXTURE_DIM_WARNING) {
    warnings.push(
      `خامة بدقة عالية (${metrics.maxTextureDim}px > 1024px) — صغّر الخرائط إلى 512 أو 1024 للـ APK.`
    );
  }
  if (!metrics.hasNormalMap && metrics.triangles > 3000) {
    warnings.push('لا توجد خريطة NormalGL — قد تبدو التفاصيل مسطحة مقارنة بالإضاءة.');
  }
  if (!metrics.hasOrmMap && metrics.triangles > 3000) {
    warnings.push('لا توجد خريطة Roughness/Metalness (ORM) — يفضّل دمجها لتحسين PBR والأداء.');
  }
  return warnings;
}
