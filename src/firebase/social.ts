import { type FriendRecord } from './squad';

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
  fromLevel: number;
  createdAtMs: number;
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
