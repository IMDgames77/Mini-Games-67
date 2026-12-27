import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './config';

const MODERATION_COLLECTION = 'moderation';
const PRESENCE_COLLECTION = 'presence';
const LEADERBOARD_COLLECTION = 'leaderboard';

export interface ModerationRecord {
  uid: string;
  banned: boolean;
  reason: string;
  bannedUntilMs: number;
  wipeRequestedAtMs?: number;
  updatedByUid?: string;
}

export interface ManagedPlayerSummary {
  uid: string;
  displayName: string;
  xp: number;
  wins: number;
  goals: number;
  kills: number;
  sk: number;
  hat: number;
  status: 'online' | 'in_match' | 'in_squad' | 'offline';
  banned: boolean;
  banReason: string;
  bannedUntilMs: number;
}

/** Pure helper returning true when a moderation record currently blocks play. */
export function isBanCurrentlyActive(
  record: Pick<ModerationRecord, 'banned' | 'bannedUntilMs'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!record || !record.banned) return false;
  if (record.bannedUntilMs <= 0) return true; // Permanent ban
  return record.bannedUntilMs > nowMs;
}

/** Pure helper formatting remaining ban time in Arabic. */
export function formatBanRemainingArabic(bannedUntilMs: number, nowMs: number = Date.now()): string {
  if (bannedUntilMs <= 0) return 'حظر دائم';
  const diffSec = Math.max(0, Math.ceil((bannedUntilMs - nowMs) / 1000));
  if (diffSec <= 0) return 'انتهى الحظر';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days} يوم و ${hours} ساعة`;
  if (hours > 0) return `${hours} ساعة و ${mins} دقيقة`;
  return `${Math.max(1, mins)} دقيقة`;
}

export async function fetchOwnModerationStatus(uid: string): Promise<ModerationRecord | null> {
  if (!uid || !auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, MODERATION_COLLECTION, uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<ModerationRecord>;
    return {
      uid,
      banned: Boolean(d.banned),
      reason: String(d.reason ?? ''),
      bannedUntilMs: Number(d.bannedUntilMs ?? 0),
      wipeRequestedAtMs: typeof d.wipeRequestedAtMs === 'number' ? d.wipeRequestedAtMs : undefined,
      updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : undefined,
    };
  } catch {
    return null;
  }
}

export async function fetchManagedPlayers(searchTerm = ''): Promise<ManagedPlayerSummary[]> {
  if (!auth.currentUser) return [];
  const q = query(
    collection(db, LEADERBOARD_COLLECTION),
    where('isPublic', '==', true),
    limit(100)
  );
  const [lbSnap, presSnap] = await Promise.all([
    getDocs(q),
    getDocs(query(collection(db, PRESENCE_COLLECTION), limit(150))).catch(() => null),
  ]);

  const presenceMap = new Map<string, { status: ManagedPlayerSummary['status']; lastSeenMs: number }>();
  const now = Date.now();
  if (presSnap) {
    presSnap.forEach((p) => {
      const pd = p.data() as { status?: ManagedPlayerSummary['status']; lastSeenMs?: number };
      const fresh = typeof pd.lastSeenMs === 'number' && now - pd.lastSeenMs < 120_000;
      presenceMap.set(p.id, {
        status: fresh && pd.status ? pd.status : 'offline',
        lastSeenMs: Number(pd.lastSeenMs ?? 0),
      });
    });
  }

  const term = searchTerm.trim().toLowerCase();
  const rows: ManagedPlayerSummary[] = [];
  lbSnap.forEach((docSnap) => {
    const d = docSnap.data() as {
      uid?: string;
      displayName?: string;
      xp?: number;
      wins?: number;
      goals?: number;
      kills?: number;
      sk?: number;
      hat?: number;
    };
    const uid = String(d.uid ?? docSnap.id);
    const displayName = String(d.displayName ?? 'لاعب');
    if (term && !displayName.toLowerCase().includes(term) && !uid.toLowerCase().includes(term)) {
      return;
    }
    const pres = presenceMap.get(uid);
    rows.push({
      uid,
      displayName,
      xp: Number(d.xp ?? 0),
      wins: Number(d.wins ?? 0),
      goals: Number(d.goals ?? 0),
      kills: Number(d.kills ?? 0),
      sk: Number(d.sk ?? 0),
      hat: Number(d.hat ?? 0),
      status: pres?.status ?? 'offline',
      banned: false,
      banReason: '',
      bannedUntilMs: 0,
    });
  });

  // Also include players currently seen in presence who haven't written a leaderboard doc yet
  const seenUids = new Set(rows.map((r) => r.uid));
  presenceMap.forEach((pres, pUid) => {
    if (seenUids.has(pUid)) return;
    const fallbackName = `لاعب_${pUid.slice(0, 6)}`;
    if (term && !fallbackName.toLowerCase().includes(term) && !pUid.toLowerCase().includes(term)) {
      return;
    }
    rows.push({
      uid: pUid,
      displayName: fallbackName,
      xp: 0,
      wins: 0,
      goals: 0,
      kills: 0,
      sk: 0,
      hat: 0,
      status: pres.status,
      banned: false,
      banReason: '',
      bannedUntilMs: 0,
    });
  });

  // Sort online first, then XP descending
  rows.sort((a, b) => {
    const aOn = a.status !== 'offline' ? 1 : 0;
    const bOn = b.status !== 'offline' ? 1 : 0;
    if (aOn !== bOn) return bOn - aOn;
    return b.xp - a.xp;
  });

  return rows;
}

export async function applyTimedBan(params: {
  targetUid: string;
  durationHours: number; // 0 = permanent
  reason: string;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = auth.currentUser;
  if (!admin) return { ok: false, error: 'يجب تسجيل الدخول كمشرف' };
  const reason = params.reason.trim().slice(0, 240) || 'مخالفة قواعد الساحة واللعب النظيف';
  const bannedUntilMs =
    params.durationHours <= 0 ? 0 : Date.now() + Math.max(1, params.durationHours) * 3600_000;
  try {
    await setDoc(
      doc(db, MODERATION_COLLECTION, params.targetUid),
      {
        uid: params.targetUid,
        banned: true,
        reason,
        bannedUntilMs,
        updatedByUid: admin.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر تنفيذ الحظر (تحقق من صلاحية admins)',
    };
  }
}

export async function liftPlayerBan(targetUid: string): Promise<{ ok: boolean; error?: string }> {
  const admin = auth.currentUser;
  if (!admin) return { ok: false, error: 'يجب تسجيل الدخول كمشرف' };
  try {
    await deleteDoc(doc(db, MODERATION_COLLECTION, targetUid));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر رفع الحظر',
    };
  }
}

export async function requestPlayerResourceWipe(
  targetUid: string
): Promise<{ ok: boolean; error?: string }> {
  const admin = auth.currentUser;
  if (!admin) return { ok: false, error: 'يجب تسجيل الدخول كمشرف' };
  try {
    await setDoc(
      doc(db, MODERATION_COLLECTION, targetUid),
      {
        uid: targetUid,
        banned: false,
        reason: 'إعادة ضبط الموارد بواسطة المشرف',
        bannedUntilMs: 0,
        wipeRequestedAtMs: Date.now(),
        updatedByUid: admin.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر طلب تصفير الموارد',
    };
  }
}
