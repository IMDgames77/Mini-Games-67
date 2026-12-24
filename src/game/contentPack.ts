import { strFromU8, unzipSync } from 'three/addons/libs/fflate.module.js';
import {
  validateContentManifest,
  type ContentManifest,
  type ManifestValidationResult,
} from './contentManifest';
import { compareSemver } from './rules';

export const MAX_PACK_FILE_BYTES = 40 * 1024 * 1024; // 40 MB compressed upload cap for Android RAM safety
export const MAX_PACK_UNCOMPRESSED_BYTES = 80 * 1024 * 1024; // 80 MB total extracted cap (zip-bomb protection)
export const MAX_PACK_ENTRY_COUNT = 250;

export type ArchiveFormat = 'zip' | 'rar4' | 'rar5' | 'unknown';

export interface PackEntrySummary {
  path: string;
  size: number;
  ext: string;
}

export interface StoredContentPack {
  packId: string;
  packVersion: string;
  sourceFileName: string;
  importedAt: string;
  format: 'zip';
  totalBytes: number;
  manifest: ContentManifest;
  files: Record<string, ArrayBuffer>;
}

export interface PackInspectResult {
  ok: boolean;
  format: ArchiveFormat;
  error?: string;
  warnings: string[];
  manifest: ContentManifest | null;
  entries: PackEntrySummary[];
  totalUncompressedBytes: number;
  files: Map<string, Uint8Array>;
}

/**
 * Normalizes and validates an archive member path to block traversal (`../`),
 * absolute paths, backslashes, drive letters, and null bytes.
 */
export function sanitizeArchiveEntryPath(rawPath: string): string | null {
  if (typeof rawPath !== 'string') return null;
  if (!rawPath || rawPath.includes('\0')) return null;
  if (rawPath.includes('\\')) return null;
  if (rawPath.startsWith('/') || /^[a-zA-Z]:/.test(rawPath)) return null;

  const parts = rawPath.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  if (parts.length === 0) return null;
  for (const seg of parts) {
    if (seg === '..' || seg.includes('\0')) return null;
  }
  return parts.join('/');
}

/**
 * Detects archive type from magic bytes (never trusts extension alone).
 */
export function detectArchiveFormat(bytes: Uint8Array, fileName = ''): ArchiveFormat {
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)) {
    return 'zip';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x61 &&
    bytes[2] === 0x72 &&
    bytes[3] === 0x21 &&
    bytes[4] === 0x1a &&
    bytes[5] === 0x07 &&
    bytes[6] === 0x01 &&
    bytes[7] === 0x00
  ) {
    return 'rar5';
  }
  if (
    bytes.length >= 7 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x61 &&
    bytes[2] === 0x72 &&
    bytes[3] === 0x21 &&
    bytes[4] === 0x1a &&
    bytes[5] === 0x07 &&
    bytes[6] === 0x00
  ) {
    return 'rar4';
  }
  if (fileName.toLowerCase().endsWith('.rar')) {
    return 'rar5';
  }
  return 'unknown';
}

function getFileExt(path: string): string {
  const dot = path.lastIndexOf('.');
  return dot >= 0 ? path.slice(dot).toLowerCase() : '';
}

const ALLOWED_PACK_EXTENSIONS = new Set([
  '.json',
  '.glb',
  '.gltf',
  '.bin',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.mp3',
  '.opus',
  '.ogg',
  '.txt',
]);

export function inspectAndUnpackContentArchive(
  rawBytes: Uint8Array,
  fileName: string,
  currentEngineVersion: string,
  onProgress?: (pct: number, stage: string) => void
): PackInspectResult {
  const warnings: string[] = [];
  if (rawBytes.byteLength > MAX_PACK_FILE_BYTES) {
    return {
      ok: false,
      format: 'unknown',
      error: `حجم الحزمة (${(rawBytes.byteLength / (1024 * 1024)).toFixed(1)} MB) يتجاوز الحد الآمن للهواتف (40 MB).`,
      warnings,
      manifest: null,
      entries: [],
      totalUncompressedBytes: 0,
      files: new Map(),
    };
  }

  onProgress?.(15, 'فحص نوع الحزمة وتوقيع الملف...');
  const format = detectArchiveFormat(rawBytes, fileName);

  if (format === 'rar4' || format === 'rar5') {
    return {
      ok: false,
      format,
      error:
        'تم اكتشاف أرشيف RAR. المتصفح وWebView في Android لا يدعمان فك RAR بأمان دون وحدة WASM ثقيلة ترفع حجم الـ APK — يرجى إعادة ضغط المجلد بصيغة .ZIP لاستيراده فوراً وبأعلى استقرار.',
      warnings,
      manifest: null,
      entries: [],
      totalUncompressedBytes: 0,
      files: new Map(),
    };
  }

  if (format !== 'zip') {
    return {
      ok: false,
      format,
      error: 'صيغة الملف غير مدعومة أو تالفة. يرجى اختيار ملف .zip صالح يحتوي على content-manifest.json.',
      warnings,
      manifest: null,
      entries: [],
      totalUncompressedBytes: 0,
      files: new Map(),
    };
  }

  onProgress?.(35, 'فك ضغط أرشيف ZIP بأمان...');
  let extracted: Record<string, Uint8Array>;
  try {
    extracted = unzipSync(rawBytes, {
      filter: (file) => {
        if (file.name.endsWith('/')) return false;
        const safe = sanitizeArchiveEntryPath(file.name);
        if (!safe) return false;
        return file.originalSize <= MAX_PACK_UNCOMPRESSED_BYTES;
      },
    });
  } catch (err) {
    return {
      ok: false,
      format: 'zip',
      error: `تعذر فك الضغط (ملف تالف أو محمي بكلمة مرور): ${err instanceof Error ? err.message : 'خطأ غير معروف'}`,
      warnings,
      manifest: null,
      entries: [],
      totalUncompressedBytes: 0,
      files: new Map(),
    };
  }

  const rawEntries = Object.entries(extracted);
  if (rawEntries.length === 0) {
    return {
      ok: false,
      format: 'zip',
      error: 'الأرشيف فارغ أو يحتوي على مسارات غير مسموح بها.',
      warnings,
      manifest: null,
      entries: [],
      totalUncompressedBytes: 0,
      files: new Map(),
    };
  }
  if (rawEntries.length > MAX_PACK_ENTRY_COUNT) {
    return {
      ok: false,
      format: 'zip',
      error: `عدد الملفات (${rawEntries.length}) يتجاوز الحد المسموح (${MAX_PACK_ENTRY_COUNT}).`,
      warnings,
      manifest: null,
      entries: [],
      totalUncompressedBytes: 0,
      files: new Map(),
    };
  }

  onProgress?.(60, 'التحقق من المسارات والأمان...');
  const files = new Map<string, Uint8Array>();
  const entries: PackEntrySummary[] = [];
  let totalBytes = 0;

  for (const [rawPath, data] of rawEntries) {
    const safePath = sanitizeArchiveEntryPath(rawPath);
    if (!safePath) {
      warnings.push(`تم حظر مسار غير آمن: ${rawPath}`);
      continue;
    }
    const ext = getFileExt(safePath);
    if (!ALLOWED_PACK_EXTENSIONS.has(ext)) {
      warnings.push(`تم تجاهل ملف غير مدعوم (${ext || 'بدون امتداد'}): ${safePath}`);
      continue;
    }
    totalBytes += data.byteLength;
    if (totalBytes > MAX_PACK_UNCOMPRESSED_BYTES) {
      return {
        ok: false,
        format: 'zip',
        error: 'تجاوز الحجم الكلي بعد فك الضغط الحد الآمن (80 MB) — تم الإيقاف لحماية الذاكرة.',
        warnings,
        manifest: null,
        entries: [],
        totalUncompressedBytes: totalBytes,
        files: new Map(),
      };
    }
    files.set(safePath, data);
    entries.push({ path: safePath, size: data.byteLength, ext });
  }

  onProgress?.(80, 'فحص ملف التعريف content-manifest.json...');
  const manifestEntry =
    files.get('content-manifest.json') ??
    files.get('build-manifest.json') ??
    [...files.entries()].find(
      ([p]) => p.endsWith('/content-manifest.json') || p.endsWith('/build-manifest.json')
    )?.[1];

  if (!manifestEntry) {
    return {
      ok: false,
      format: 'zip',
      error: 'لم يُعثر على ملف content-manifest.json أو build-manifest.json داخل الحزمة.',
      warnings,
      manifest: null,
      entries,
      totalUncompressedBytes: totalBytes,
      files,
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(strFromU8(manifestEntry));
  } catch {
    return {
      ok: false,
      format: 'zip',
      error: 'ملف content-manifest.json يحتوي على JSON غير صالح.',
      warnings,
      manifest: null,
      entries,
      totalUncompressedBytes: totalBytes,
      files,
    };
  }

  const validation: ManifestValidationResult = validateContentManifest(parsedJson);
  warnings.push(...validation.warnings);
  if (!validation.valid || !validation.manifest) {
    return {
      ok: false,
      format: 'zip',
      error: `بيانات ملف التعريف غير صالحة: ${validation.errors.join(' · ')}`,
      warnings,
      manifest: null,
      entries,
      totalUncompressedBytes: totalBytes,
      files,
    };
  }

  if (compareSemver(validation.manifest.engineCompat, currentEngineVersion) === 1) {
    warnings.push(
      `تحذير توافق: الحزمة تتطلب المحرك v${validation.manifest.engineCompat} بينما النسخة الحالية v${currentEngineVersion}.`
    );
  }

  onProgress?.(100, 'تم التحقق من الحزمة بنجاح!');
  return {
    ok: true,
    format: 'zip',
    warnings,
    manifest: validation.manifest,
    entries,
    totalUncompressedBytes: totalBytes,
    files,
  };
}

// ---------- IndexedDB Hot-Swap & Rollback Persistence ----------

const IDB_NAME = 'hero_arena_dev_packs_db';
const IDB_STORE = 'packs';
const KEY_ACTIVE = 'active_pack';
const KEY_BACKUP = 'backup_pack';

function openPackDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB غير متوفر في هذه البيئة.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('فشل فتح قاعدة البيانات المحلية.'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openPackDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openPackDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const req = tx.objectStore(IDB_STORE).put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openPackDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const req = tx.objectStore(IDB_STORE).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadActiveContentPack(): Promise<StoredContentPack | null> {
  return idbGet<StoredContentPack>(KEY_ACTIVE);
}

export async function loadBackupContentPack(): Promise<StoredContentPack | null> {
  return idbGet<StoredContentPack>(KEY_BACKUP);
}

export async function applyHotSwapPack(
  inspect: PackInspectResult,
  sourceFileName: string
): Promise<StoredContentPack> {
  if (!inspect.ok || !inspect.manifest) {
    throw new Error(inspect.error || 'الحزمة غير صالحة للتطبيق.');
  }

  // Save current pack snapshot for instant Rollback
  const current = await loadActiveContentPack();
  if (current) {
    await idbSet(KEY_BACKUP, current);
  } else {
    await idbDelete(KEY_BACKUP).catch(() => {});
  }

  const filesObj: Record<string, ArrayBuffer> = {};
  for (const [path, u8] of inspect.files.entries()) {
    const copy = new Uint8Array(u8.byteLength);
    copy.set(u8);
    filesObj[path] = copy.buffer;
  }

  const stored: StoredContentPack = {
    packId: inspect.manifest.packId,
    packVersion: inspect.manifest.packVersion,
    sourceFileName,
    importedAt: new Date().toISOString(),
    format: 'zip',
    totalBytes: inspect.totalUncompressedBytes,
    manifest: inspect.manifest,
    files: filesObj,
  };
  await idbSet(KEY_ACTIVE, stored);
  return stored;
}

export async function rollbackContentPack(): Promise<StoredContentPack | null> {
  const backup = await loadBackupContentPack();
  if (backup) {
    await idbSet(KEY_ACTIVE, backup);
    await idbDelete(KEY_BACKUP).catch(() => {});
    return backup;
  }
  await idbDelete(KEY_ACTIVE).catch(() => {});
  return null;
}

export function resolvePackFileBlobUrl(
  pack: StoredContentPack | null,
  relativeUrl: string | undefined
): string | null {
  if (!pack || !relativeUrl) return null;
  const clean = relativeUrl.replace(/^\.?\//, '');
  const buf = pack.files[clean];
  if (!buf) return null;
  const ext = getFileExt(clean);
  const mime =
    ext === '.glb'
      ? 'model/gltf-binary'
      : ext === '.gltf'
        ? 'model/gltf+json'
        : ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.jpg' || ext === '.jpeg'
              ? 'image/jpeg'
              : ext === '.mp3'
                ? 'audio/mpeg'
                : ext === '.opus'
                  ? 'audio/opus'
                  : 'application/octet-stream';
  return URL.createObjectURL(new Blob([buf], { type: mime }));
}
