import { type RarityId } from './rules';

export interface CustomGlbSkinRecord {
  id: string;
  name: string;
  rarity: RarityId;
  coinPrice: number;
  gemPrice: number;
  colorHex: number;
  fileName: string;
  blob: Blob;
  createdAt: number;
}

export interface CustomGlbSkinMeta {
  id: string;
  name: string;
  rarity: RarityId;
  coinPrice: number;
  gemPrice: number;
  colorHex: number;
  fileName: string;
  objectUrl: string;
  createdAt: number;
}

const DB_NAME = 'hero_arena_custom_skins_v1';
const STORE_NAME = 'skins';
const DB_VERSION = 1;

const _listeners = new Set<(skins: CustomGlbSkinMeta[]) => void>();
let _cachedMetas: CustomGlbSkinMeta[] = [];
let _hydrated = false;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open custom skins DB'));
  });
}

function emit(): void {
  const snapshot = _cachedMetas.slice();
  _listeners.forEach((cb) => cb(snapshot));
}

export function getCustomGlbSkins(): CustomGlbSkinMeta[] {
  return _cachedMetas.slice();
}

export function subscribeCustomGlbSkins(cb: (skins: CustomGlbSkinMeta[]) => void): () => void {
  _listeners.add(cb);
  return () => {
    _listeners.delete(cb);
  };
}

export async function hydrateCustomGlbSkins(): Promise<CustomGlbSkinMeta[]> {
  if (_hydrated) return getCustomGlbSkins();
  try {
    const db = await openDb();
    const records = await new Promise<CustomGlbSkinRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as CustomGlbSkinRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Failed reading custom skins'));
    });
    db.close();

    // Release old blob URLs if re-hydrating
    _cachedMetas.forEach((m) => {
      try {
        URL.revokeObjectURL(m.objectUrl);
      } catch {
        // ignore
      }
    });

    _cachedMetas = records
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((rec) => ({
        id: rec.id,
        name: rec.name,
        rarity: rec.rarity,
        coinPrice: rec.coinPrice,
        gemPrice: rec.gemPrice,
        colorHex: rec.colorHex,
        fileName: rec.fileName,
        objectUrl: URL.createObjectURL(rec.blob),
        createdAt: rec.createdAt,
      }));
    _hydrated = true;
    emit();
    return getCustomGlbSkins();
  } catch {
    _hydrated = true;
    return getCustomGlbSkins();
  }
}

export interface AddCustomGlbSkinInput {
  name: string;
  rarity: RarityId;
  coinPrice: number;
  gemPrice: number;
  colorHex?: number;
  file: File;
}

export function validateGlbFileMeta(fileName: string, sizeBytes: number): { ok: boolean; error?: string } {
  if (!/\.glb$/i.test(fileName.trim())) {
    return { ok: false, error: 'يجب أن يكون الملف بصيغة .glb فقط' };
  }
  if (sizeBytes <= 64) {
    return { ok: false, error: 'الملف فارغ أو غير صالح' };
  }
  if (sizeBytes > 40 * 1024 * 1024) {
    return { ok: false, error: 'حجم الملف يتجاوز 40MB' };
  }
  return { ok: true };
}

export async function saveCustomGlbSkin(input: AddCustomGlbSkinInput): Promise<CustomGlbSkinMeta> {
  const check = validateGlbFileMeta(input.file.name, input.file.size);
  if (!check.ok) {
    throw new Error(check.error ?? 'ملف غير صالح');
  }
  const cleanName = input.name.trim().slice(0, 32) || input.file.name.replace(/\.glb$/i, '');
  const id = `custom_skin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: CustomGlbSkinRecord = {
    id,
    name: cleanName,
    rarity: input.rarity,
    coinPrice: Math.max(0, Math.round(input.coinPrice)),
    gemPrice: Math.max(0, Math.round(input.gemPrice)),
    colorHex: input.colorHex ?? 0x38bdf8,
    fileName: input.file.name,
    blob: input.file,
    createdAt: Date.now(),
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed saving custom skin'));
    });
    db.close();
  } catch {
    // Still register in-memory for the current session if IndexedDB is restricted
  }

  const meta: CustomGlbSkinMeta = {
    id: record.id,
    name: record.name,
    rarity: record.rarity,
    coinPrice: record.coinPrice,
    gemPrice: record.gemPrice,
    colorHex: record.colorHex,
    fileName: record.fileName,
    objectUrl: URL.createObjectURL(record.blob),
    createdAt: record.createdAt,
  };
  _cachedMetas = [..._cachedMetas, meta];
  emit();
  return meta;
}

export async function removeCustomGlbSkin(id: string): Promise<void> {
  const target = _cachedMetas.find((m) => m.id === id);
  if (target) {
    try {
      URL.revokeObjectURL(target.objectUrl);
    } catch {
      // ignore
    }
  }
  _cachedMetas = _cachedMetas.filter((m) => m.id !== id);
  emit();

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed deleting custom skin'));
    });
    db.close();
  } catch {
    // ignore
  }
}
