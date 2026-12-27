import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from './config';
import { handleFirestoreError, OperationType } from './errors';
import { sanitizeDocId, sanitizeSquadName, type FriendRecord } from './squad';

export const SOCIAL_PREFS_STORAGE_KEY = 'ba6_social_prefs_v1';
export const BLOCKED_FRIENDS_STORAGE_KEY = 'ba6_blocked_friends_v1';
export const FRIEND_REQUESTS_STORAGE_KEY = 'ba6_friend_requests_v1';

export const INVITE_BLOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const QUICK_REPLY_OPTIONS: string[] = [
  'عذراً، لست في مزاج جيد للعب',
  'سأنضم لك بعد قليل',
  'أنا في منتصف مباراة الآن',
  'دعني أنهي التحدي أولاً',
];

export interface SocialPreferences {
  muteFriendRequests: boolean;
  /** senderUid -> unblockTimestampMs */
  mutedInviteSenders: Record<string, number>;
  voiceChannel: 'none' | 'squad';
  micMuted: boolean;
}

export interface FriendRequestRecord {
  requestId: string;
  fromUid: string;
  fromNumericUid: string;
  fromName: string;
  fromSk: number;
  fromHat?: number;
  fromLevel: number;
  toUid?: string;
  toName?: string;
  toSk?: number;
  toHat?: number;
  status?: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export type PresenceStatus = 'online' | 'in_match' | 'in_squad' | 'offline';

export interface PlayerPresenceRecord {
  uid: string;
  status: PresenceStatus;
  mode?: string;
  squadId?: string;
  updatedAtMs: number;
}

export const DEFAULT_SOCIAL_PREFS: SocialPreferences = {
  muteFriendRequests: false,
  mutedInviteSenders: {},
  voiceChannel: 'none',
  micMuted: true,
};

export function loadSocialPrefs(): SocialPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_SOCIAL_PREFS, mutedInviteSenders: {} };
  try {
    const raw = window.localStorage.getItem(SOCIAL_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOCIAL_PREFS, mutedInviteSenders: {} };
    const parsed = JSON.parse(raw) as Partial<SocialPreferences>;
    return {
      muteFriendRequests: Boolean(parsed.muteFriendRequests),
      mutedInviteSenders:
        parsed.mutedInviteSenders && typeof parsed.mutedInviteSenders === 'object'
          ? { ...parsed.mutedInviteSenders }
          : {},
      voiceChannel: parsed.voiceChannel === 'squad' ? 'squad' : 'none',
      micMuted: parsed.micMuted === undefined ? true : Boolean(parsed.micMuted),
    };
  } catch {
    return { ...DEFAULT_SOCIAL_PREFS, mutedInviteSenders: {} };
  }
}

export function saveSocialPrefs(prefs: SocialPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOCIAL_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBlockedUids(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BLOCKED_FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveBlockedUids(uids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BLOCKED_FRIENDS_STORAGE_KEY, JSON.stringify(uids.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalFriendRequests(): FriendRequestRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FRIEND_REQUESTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveLocalFriendRequests(list: FriendRequestRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FRIEND_REQUESTS_STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function isSenderInviteMuted(
  prefs: SocialPreferences,
  senderUid: string,
  nowMs = Date.now()
): boolean {
  const until = prefs.mutedInviteSenders[senderUid];
  return typeof until === 'number' && until > nowMs;
}

export function muteSenderInvitesFor5Min(
  prefs: SocialPreferences,
  senderUid: string,
  nowMs = Date.now()
): SocialPreferences {
  const cleaned: Record<string, number> = {};
  for (const [uid, ts] of Object.entries(prefs.mutedInviteSenders)) {
    if (ts > nowMs) cleaned[uid] = ts;
  }
  cleaned[senderUid] = nowMs + INVITE_BLOCK_DURATION_MS;
  return {
    ...prefs,
    mutedInviteSenders: cleaned,
  };
}

/**
 * Deduplication helper ensuring Firestore re-subscriptions never replay an already-seen emote.
 */
export function shouldPlaySquadEmote(
  lastSeenKey: string | null,
  event: { uid: string; emoteIdx: number; startedAtMs: number; instanceId?: string } | null
): { shouldPlay: boolean; nextKey: string | null } {
  if (!event) return { shouldPlay: false, nextKey: lastSeenKey };
  const key = event.instanceId
    ? `id:${event.instanceId}`
    : `${event.uid}:${event.emoteIdx}:${Math.round(event.startedAtMs / 200)}`;
  if (key === lastSeenKey) return { shouldPlay: false, nextKey: lastSeenKey };
  return { shouldPlay: true, nextKey: key };
}

export interface GroupedFriends {
  online: FriendRecord[];
  inMatch: FriendRecord[];
  offline: FriendRecord[];
  blocked: FriendRecord[];
}

export function groupFriendsByStatus(
  friends: FriendRecord[],
  blockedUids: string[]
): GroupedFriends {
  const blockedSet = new Set(blockedUids);
  const res: GroupedFriends = {
    online: [],
    inMatch: [],
    offline: [],
    blocked: [],
  };
  for (const f of friends) {
    if (blockedSet.has(f.uid)) {
      res.blocked.push(f);
    } else if (f.status === 'online') {
      res.online.push(f);
    } else if (f.status === 'in_match') {
      res.inMatch.push(f);
    } else {
      res.offline.push(f);
    }
  }
  return res;
}

export function buildInviteShareUrl(numericUid: string): string {
  const base =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://hero-arena.app';
  return `${base}/?invite=${encodeURIComponent(numericUid)}`;
}

export function formatPresenceLabelArabic(status?: PresenceStatus, mode?: string): string {
  if (status === 'in_match') {
    if (mode === 'HEADBALL') return 'داخل مباراة كرة';
    if (mode === 'LONEWOLF') return 'داخل كلاش سكواد';
    if (mode === 'RACING') return 'داخل سباق سيارات';
    return 'داخل مباراة';
  }
  if (status === 'in_squad') return 'في فريق';
  if (status === 'online') return 'متصل';
  return 'غير متصل';
}

function canUseOnlineSocial(): boolean {
  return Boolean(auth.currentUser && typeof navigator !== 'undefined' && navigator.onLine);
}

export async function sendFriendRequestCloud(params: {
  toUid: string;
  toName?: string;
  toSk?: number;
  toHat?: number;
  fromName: string;
  fromSk: number;
  fromHat: number;
  fromLevel: number;
  fromNumericUid?: string;
}): Promise<{ ok: boolean; alreadyPending?: boolean }> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSocial() || !user.emailVerified) return { ok: false };
  const toUid = sanitizeDocId(params.toUid);
  if (!toUid || toUid === user.uid) return { ok: false };
  // Deterministic pair doc ID avoids duplicate spam requests between the same pair
  const requestId = `fr_${user.uid.slice(0, 20)}_${toUid.slice(0, 20)}`;
  const ref = doc(db, 'friendRequests', requestId);
  const path = `friendRequests/${requestId}`;
  try {
    const existing = await getDoc(ref);
    if (existing.exists() && existing.data()?.status === 'pending') {
      return { ok: true, alreadyPending: true };
    }
    await setDoc(ref, {
      requestId,
      fromUid: user.uid,
      fromNumericUid: String(params.fromNumericUid || '').slice(0, 16),
      fromName: sanitizeSquadName(params.fromName),
      fromSk: Math.max(0, Math.min(60, Math.floor(params.fromSk))),
      fromHat: Math.max(0, Math.min(30, Math.floor(params.fromHat))),
      fromLevel: Math.max(1, Math.min(999, Math.floor(params.fromLevel))),
      toUid,
      toName: sanitizeSquadName(params.toName || 'لاعب'),
      toSk: Math.max(0, Math.min(60, Math.floor(params.toSk ?? 0))),
      toHat: Math.max(0, Math.min(30, Math.floor(params.toHat ?? 0))),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeToIncomingFriendRequests(
  myUid: string,
  onRequests: (list: FriendRequestRecord[]) => void
): Unsubscribe {
  const safeUid = sanitizeDocId(myUid);
  if (!safeUid || !canUseOnlineSocial()) return () => {};
  const path = 'friendRequests';
  const q = query(
    collection(db, path),
    where('toUid', '==', safeUid),
    where('status', '==', 'pending'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendRequestRecord[] = [];
      snap.forEach((d) => {
        const val = d.data();
        list.push({
          requestId: String(val.requestId || d.id),
          fromUid: String(val.fromUid || ''),
          fromNumericUid: String(val.fromNumericUid || ''),
          fromName: sanitizeSquadName(String(val.fromName || 'لاعب')),
          fromSk: Number(val.fromSk) || 0,
          fromHat: Number(val.fromHat) || 0,
          fromLevel: Math.max(1, Number(val.fromLevel) || 1),
          toUid: String(val.toUid || safeUid),
          status: 'pending',
          createdAtMs: Date.now(),
        });
      });
      onRequests(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

/**
 * Watches outgoing friend requests that the recipient has accepted so friendship becomes mutual automatically.
 */
export function subscribeToAcceptedOutgoingFriendRequests(
  myUid: string,
  onAccepted: (accepted: FriendRequestRecord[]) => void
): Unsubscribe {
  const safeUid = sanitizeDocId(myUid);
  if (!safeUid || !canUseOnlineSocial()) return () => {};
  const path = 'friendRequests';
  const q = query(
    collection(db, path),
    where('fromUid', '==', safeUid),
    where('status', '==', 'accepted'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendRequestRecord[] = [];
      snap.forEach((d) => {
        const val = d.data();
        list.push({
          requestId: String(val.requestId || d.id),
          fromUid: String(val.fromUid || safeUid),
          fromNumericUid: String(val.fromNumericUid || ''),
          fromName: sanitizeSquadName(String(val.fromName || 'لاعب')),
          fromSk: Number(val.fromSk) || 0,
          fromHat: Number(val.fromHat) || 0,
          fromLevel: Math.max(1, Number(val.fromLevel) || 1),
          toUid: String(val.toUid || ''),
          toName: sanitizeSquadName(String(val.toName || 'صديق')),
          toSk: Number(val.toSk) || 0,
          toHat: Number(val.toHat) || 0,
          status: 'accepted',
          createdAtMs: Date.now(),
        });
      });
      if (list.length > 0) onAccepted(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function respondToFriendRequestCloud(
  req: FriendRequestRecord,
  accept: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSocial() || !user.emailVerified) return;
  const safeId = sanitizeDocId(req.requestId);
  if (!safeId) return;
  const path = `friendRequests/${safeId}`;
  try {
    await updateDoc(doc(db, 'friendRequests', safeId), {
      status: accept ? 'accepted' : 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setMyPresence(params: {
  status: PresenceStatus;
  mode?: string;
  squadId?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSocial() || !user.emailVerified) return;
  const path = `presence/${user.uid}`;
  try {
    await setDoc(
      doc(db, 'presence', user.uid),
      {
        uid: user.uid,
        status: params.status,
        mode: String(params.mode || 'LOBBY').slice(0, 24),
        squadId: sanitizeDocId(params.squadId || ''),
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Presence heartbeat is best-effort; never interrupt gameplay
  }
}

const PRESENCE_STALE_MS = 2 * 60 * 1000;

export function subscribeToPresenceMap(
  onUpdate: (map: Record<string, PlayerPresenceRecord>) => void
): Unsubscribe {
  if (!canUseOnlineSocial()) return () => {};
  const q = query(collection(db, 'presence'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const map: Record<string, PlayerPresenceRecord> = {};
      snap.forEach((d) => {
        const val = d.data();
        const uid = String(val.uid || d.id);
        const updatedAtMs = Number(val.updatedAtMs) || 0;
        const rawStatus = val.status;
        const isStale = updatedAtMs > 0 && now - updatedAtMs > PRESENCE_STALE_MS;
        const status: PresenceStatus = isStale
          ? 'offline'
          : rawStatus === 'in_match' || rawStatus === 'in_squad' || rawStatus === 'online'
            ? rawStatus
            : 'offline';
        map[uid] = {
          uid,
          status,
          mode: typeof val.mode === 'string' ? val.mode : undefined,
          squadId: typeof val.squadId === 'string' ? val.squadId : undefined,
          updatedAtMs,
        };
      });
      onUpdate(map);
    },
    () => {
      // Presence subscription errors should fail silently without crashing UI
    }
  );
}

export async function fetchPlayerLikesCount(targetUid: string): Promise<number> {
  const safeTarget = sanitizeDocId(targetUid);
  if (!safeTarget || !canUseOnlineSocial()) return 0;
  try {
    const snap = await getCountFromServer(collection(db, 'playerLikes', safeTarget, 'voters'));
    return snap.data().count || 0;
  } catch {
    return 0;
  }
}

export async function hasLikedPlayer(targetUid: string, myUid: string): Promise<boolean> {
  const safeTarget = sanitizeDocId(targetUid);
  const safeMe = sanitizeDocId(myUid);
  if (!safeTarget || !safeMe || !canUseOnlineSocial()) return false;
  try {
    const snap = await getDoc(doc(db, 'playerLikes', safeTarget, 'voters', safeMe));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function togglePlayerLike(
  targetUid: string,
  myUid: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const user = auth.currentUser;
  const safeTarget = sanitizeDocId(targetUid);
  const safeMe = sanitizeDocId(myUid);
  if (!user || !safeTarget || !safeMe || safeMe !== user.uid || safeTarget === safeMe) {
    return currentlyLiked;
  }
  if (!canUseOnlineSocial() || !user.emailVerified) return currentlyLiked;
  const ref = doc(db, 'playerLikes', safeTarget, 'voters', safeMe);
  const path = `playerLikes/${safeTarget}/voters/${safeMe}`;
  try {
    if (currentlyLiked) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      voterUid: safeMe,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

