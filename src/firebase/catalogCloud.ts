import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import { auth, db } from './config';
import {
  applyCloudCatalogOverrides,
  loadCatalogOverrides,
  sanitizeOverride,
  type CatalogItemOverride,
  type CatalogOverridesStore,
} from '../game/catalogOverrides';

const CATALOG_COLLECTION = 'appConfig';
const CATALOG_DOC_ID = 'catalogOverrides';

export interface CloudCatalogSyncResult {
  ok: boolean;
  count: number;
  updatedAt?: string;
  error?: string;
}

function sanitizeItemsMap(raw: unknown): Record<string, CatalogItemOverride> {
  const out: Record<string, CatalogItemOverride> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^(sk|hat|wp|kt|em|tr):\d+$/.test(k)) continue;
    const clean = sanitizeOverride(v);
    if (clean) out[k] = clean;
  }
  return out;
}

/** Reads global catalog overrides from Firestore once and merges them into the local store. */
export async function syncCatalogOverridesFromCloud(): Promise<CloudCatalogSyncResult> {
  try {
    const snap = await getDoc(doc(db, CATALOG_COLLECTION, CATALOG_DOC_ID));
    if (!snap.exists()) {
      return { ok: true, count: 0 };
    }
    const data = snap.data() as { items?: Record<string, unknown>; updatedAtIso?: string };
    const items = sanitizeItemsMap(data?.items);
    const merged: CatalogOverridesStore = { version: 1, items };
    applyCloudCatalogOverrides(merged);
    return {
      ok: true,
      count: Object.keys(items).length,
      updatedAt: data?.updatedAtIso,
    };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : 'تعذر تحميل التعديلات السحابية',
    };
  }
}

/** Subscribes to live global catalog overrides from Firestore so all players see changes immediately. */
export function subscribeCloudCatalogOverrides(
  onUpdate?: (res: CloudCatalogSyncResult) => void
): Unsubscribe {
  const ref = doc(db, CATALOG_COLLECTION, CATALOG_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate?.({ ok: true, count: 0 });
        return;
      }
      const data = snap.data() as { items?: Record<string, unknown>; updatedAtIso?: string };
      const items = sanitizeItemsMap(data?.items);
      applyCloudCatalogOverrides({ version: 1, items });
      onUpdate?.({
        ok: true,
        count: Object.keys(items).length,
        updatedAt: data?.updatedAtIso,
      });
    },
    (err) => {
      onUpdate?.({
        ok: false,
        count: 0,
        error: err.message || 'تعذر مزامنة الكتالوج السحابي',
      });
    }
  );
}

/** Publishes current local catalog overrides globally to Firestore (appConfig/catalogOverrides). */
export async function saveCatalogOverridesToCloud(
  storeOverride?: CatalogOverridesStore
): Promise<CloudCatalogSyncResult> {
  const user = auth.currentUser;
  if (!user) {
    return { ok: false, count: 0, error: 'يجب تسجيل الدخول لحفظ التعديلات للجميع' };
  }
  const source = storeOverride ?? loadCatalogOverrides();
  const cleanItems = sanitizeItemsMap(source.items);
  const nowIso = new Date().toISOString();
  try {
    await setDoc(
      doc(db, CATALOG_COLLECTION, CATALOG_DOC_ID),
      {
        version: 1,
        items: cleanItems,
        updatedAtIso: nowIso,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return {
      ok: true,
      count: Object.keys(cleanItems).length,
      updatedAt: nowIso,
    };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : 'تعذر نشر التعديلات (تحقق من صلاحية الحساب)',
    };
  }
}
