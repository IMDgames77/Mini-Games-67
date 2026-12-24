import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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
import { type SquadMemberDisplay } from '../game/modes/types';

export const SQUAD_STORAGE_KEY = 'ba6_squad_v1';
export const FRIENDS_STORAGE_KEY = 'ba6_friends_v1';
export const MAX_SQUAD_SIZE = 4;

export interface SquadEmoteEvent {
  uid: string;
  emoteIdx: number;
  startedAtMs: number;
  instanceId?: string;
}

export interface SquadPendingLaunch {
  launchId: string;
  mode: 'HEADBALL' | 'LONEWOLF' | 'RACING';
  arena: 'classic' | 'night' | 'ice' | 'auto';
  matchType: 'solo' | 'online';
  roomId?: string;
  launchedAtMs: number;
}

export interface SquadMemberRecord {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
  ready: boolean;
  isBot: boolean;
  isHost: boolean;
  slotIndex: number; // 0 = leader/self, 1..3 = flanks
}

export interface SquadState {
  squadId: string;
  hostUid: string;
  members: SquadMemberRecord[];
  activeEmote: SquadEmoteEvent | null;
  pendingLaunch?: SquadPendingLaunch | null;
  isOnline: boolean;
}

export interface FriendRecord {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
  xp: number;
  status: 'online' | 'in_match' | 'offline';
  isLocalBot?: boolean;
}

export interface SquadInviteRecord {
  inviteId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  squadId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export interface BotMatePreset {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
}

export const PRESET_BOT_MATES: BotMatePreset[] = [
  { uid: 'bot_guard_red', displayName: 'فارس النور', sk: 4, hat: 0 },
  { uid: 'bot_falcon_blue', displayName: 'صقر الأزرق', sk: 1, hat: 1 },
  { uid: 'bot_orbit_rider', displayName: 'رائد المدار', sk: 6, hat: 3 },
  { uid: 'bot_shadow_ninja', displayName: 'ظل النينجا', sk: 5, hat: 0 },
  { uid: 'bot_fire_champ', displayName: 'بطل النار', sk: 2, hat: 2 },
];

export function sanitizeSquadName(raw: string, fallback = 'بطل الساحة'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 40);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeDocId(raw: string): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

export function createInitialSquad(params: {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
  squadId?: string;
}): SquadState {
  const safeUid = sanitizeDocId(params.uid) || 'local_player';
  const squadId = sanitizeDocId(params.squadId || '') || `sq_${safeUid.slice(0, 24)}`;
  return {
    squadId,
    hostUid: safeUid,
    members: [
      {
        uid: safeUid,
        displayName: sanitizeSquadName(params.displayName),
        sk: Math.max(0, Math.min(30, Math.floor(params.sk))),
        hat: Math.max(0, Math.min(20, Math.floor(params.hat))),
        ready: true,
        isBot: false,
        isHost: true,
        slotIndex: 0,
      },
    ],
    activeEmote: null,
    isOnline: false,
  };
}

export function getEmptySlotIndices(members: SquadMemberRecord[]): number[] {
  const used = new Set(members.map((m) => m.slotIndex));
  const empty: number[] = [];
  for (let i = 0; i < MAX_SQUAD_SIZE; i++) {
    if (!used.has(i)) empty.push(i);
  }
  return empty;
}

export function addBotMate(squad: SquadState, preferredSlot?: number): SquadState {
  if (squad.members.length >= MAX_SQUAD_SIZE) return squad;
  const emptySlots = getEmptySlotIndices(squad.members);
  if (emptySlots.length === 0) return squad;
  const targetSlot =
    preferredSlot !== undefined && emptySlots.includes(preferredSlot) ? preferredSlot : emptySlots[0];
  const existingUids = new Set(squad.members.map((m) => m.uid));
  const preset =
    PRESET_BOT_MATES.find((b) => !existingUids.has(b.uid)) ??
    PRESET_BOT_MATES[squad.members.length % PRESET_BOT_MATES.length];
  const uniqueUid = existingUids.has(preset.uid) ? `${preset.uid}_${Date.now() % 1000}` : preset.uid;
  const nextMember: SquadMemberRecord = {
    uid: uniqueUid,
    displayName: preset.displayName,
    sk: preset.sk,
    hat: preset.hat,
    ready: true,
    isBot: true,
    isHost: false,
    slotIndex: targetSlot,
  };
  return {
    ...squad,
    members: [...squad.members, nextMember].sort((a, b) => a.slotIndex - b.slotIndex),
  };
}

export function removeSquadMember(squad: SquadState, uid: string): SquadState {
  if (uid === squad.hostUid) return squad;
  const filtered = squad.members.filter((m) => m.uid !== uid);
  return {
    ...squad,
    members: filtered,
  };
}

export function toggleMemberReady(squad: SquadState, uid: string): SquadState {
  return {
    ...squad,
    members: squad.members.map((m) => (m.uid === uid ? { ...m, ready: !m.ready } : m)),
  };
}

export function assignSquadSlots(members: SquadMemberRecord[], selfUid: string): SquadMemberDisplay[] {
  const self = members.find((m) => m.uid === selfUid);
  const others = members.filter((m) => m.uid !== selfUid).slice(0, MAX_SQUAD_SIZE - 1);
  const result: SquadMemberDisplay[] = [];
  if (self) {
    result.push({
      uid: self.uid,
      displayName: self.displayName,
      sk: self.sk,
      hat: self.hat,
      ready: self.ready,
      isBot: self.isBot,
      isHost: self.isHost,
      slotIndex: 0,
    });
  }
  const flankOrder = [1, 2, 3];
  others.forEach((m, idx) => {
    result.push({
      uid: m.uid,
      displayName: m.displayName,
      sk: m.sk,
      hat: m.hat,
      ready: m.ready,
      isBot: m.isBot,
      isHost: m.isHost,
      slotIndex: flankOrder[idx] ?? idx + 1,
    });
  });
  return result;
}

export function buildSquadDisplayList(
  squad: SquadState,
  selfUid: string,
  localEmoteIdx: number | null
): SquadMemberDisplay[] {
  const list = assignSquadSlots(squad.members, selfUid);
  const ae = squad.activeEmote;
  return list.map((m) => {
    let activeEmote: { emoteIdx: number; startedAtMs: number } | null = null;
    if (m.uid === selfUid && localEmoteIdx !== null) {
      activeEmote = { emoteIdx: localEmoteIdx, startedAtMs: Date.now() };
    } else if (ae && (ae.uid === m.uid || (m.isBot && ae.uid === selfUid))) {
      activeEmote = { emoteIdx: ae.emoteIdx, startedAtMs: ae.startedAtMs };
    }
    return { ...m, activeEmote };
  });
}

export function loadLocalSquad(selfParams: {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
}): SquadState {
  try {
    const raw = localStorage.getItem(SQUAD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SquadState>;
      if (parsed && Array.isArray(parsed.members) && parsed.members.length > 0) {
        const sanitizedMembers = parsed.members
          .slice(0, MAX_SQUAD_SIZE)
          .map((m, idx) => ({
            uid: sanitizeDocId(m.uid) || `member_${idx}`,
            displayName: sanitizeSquadName(m.displayName),
            sk: Math.max(0, Math.min(30, Number(m.sk) || 0)),
            hat: Math.max(0, Math.min(20, Number(m.hat) || 0)),
            ready: Boolean(m.ready),
            isBot: Boolean(m.isBot),
            isHost: idx === 0 || m.uid === selfParams.uid,
            slotIndex: Number.isInteger(m.slotIndex) ? Math.max(0, Math.min(3, m.slotIndex)) : idx,
          }));
        // Always ensure self is present with latest skin/hat/name
        const selfIdx = sanitizedMembers.findIndex((m) => !m.isBot);
        if (selfIdx >= 0) {
          sanitizedMembers[selfIdx] = {
            ...sanitizedMembers[selfIdx],
            uid: sanitizeDocId(selfParams.uid) || 'local_player',
            displayName: sanitizeSquadName(selfParams.displayName),
            sk: Math.max(0, Math.min(30, selfParams.sk)),
            hat: Math.max(0, Math.min(20, selfParams.hat)),
            slotIndex: 0,
            isHost: true,
          };
        } else {
          sanitizedMembers.unshift({
            uid: sanitizeDocId(selfParams.uid) || 'local_player',
            displayName: sanitizeSquadName(selfParams.displayName),
            sk: Math.max(0, Math.min(30, selfParams.sk)),
            hat: Math.max(0, Math.min(20, selfParams.hat)),
            ready: true,
            isBot: false,
            isHost: true,
            slotIndex: 0,
          });
        }
        return {
          squadId: sanitizeDocId(parsed.squadId || '') || `sq_${sanitizeDocId(selfParams.uid) || 'local'}`,
          hostUid: sanitizeDocId(selfParams.uid) || 'local_player',
          members: sanitizedMembers.slice(0, MAX_SQUAD_SIZE),
          activeEmote: null,
          isOnline: false,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return createInitialSquad(selfParams);
}

export function saveLocalSquad(squad: SquadState): void {
  try {
    localStorage.setItem(
      SQUAD_STORAGE_KEY,
      JSON.stringify({
        squadId: squad.squadId,
        hostUid: squad.hostUid,
        members: squad.members.slice(0, MAX_SQUAD_SIZE),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function loadLocalFriends(): FriendRecord[] {
  try {
    const raw = localStorage.getItem(FRIENDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 40).map((f) => ({
          uid: sanitizeDocId(f.uid) || 'bot',
          displayName: sanitizeSquadName(f.displayName),
          sk: Math.max(0, Math.min(30, Number(f.sk) || 0)),
          hat: Math.max(0, Math.min(20, Number(f.hat) || 0)),
          xp: Math.max(0, Number(f.xp) || 0),
          status: f.status === 'online' || f.status === 'in_match' ? f.status : 'offline',
          isLocalBot: Boolean(f.isLocalBot),
        }));
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveLocalFriends(friends: FriendRecord[]): void {
  try {
    localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(friends.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}

function canUseOnlineSquad(): boolean {
  return Boolean(auth.currentUser && typeof navigator !== 'undefined' && navigator.onLine);
}

export async function searchPublicPlayers(queryText: string): Promise<FriendRecord[]> {
  if (!canUseOnlineSquad()) return [];
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(25));
    const snap = await getDocs(q);
    const term = queryText.trim().toLowerCase();
    const results: FriendRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data.uid === auth.currentUser?.uid) return;
      const name = String(data.displayName || '').toLowerCase();
      const uid = String(data.uid || '').toLowerCase();
      if (!term || name.includes(term) || uid.includes(term)) {
        results.push({
          uid: String(data.uid),
          displayName: sanitizeSquadName(String(data.displayName || 'لاعب')),
          sk: Number(data.sk) || 0,
          hat: Number(data.hat) || 0,
          xp: Number(data.xp) || 0,
          status: 'online',
        });
      }
    });
    return results.slice(0, 15);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function syncOnlineSquadDocument(squad: SquadState): Promise<void> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSquad() || !user.emailVerified) return;
  const squadId = sanitizeDocId(squad.squadId);
  if (!squadId) return;
  const path = `squads/${squadId}`;
  const ref = doc(db, 'squads', squadId);
  const memberList = squad.members.slice(0, MAX_SQUAD_SIZE).map((m) => ({
    uid: sanitizeDocId(m.uid) || 'bot',
    displayName: sanitizeSquadName(m.displayName),
    sk: Math.max(0, Math.min(30, Math.floor(m.sk))),
    hat: Math.max(0, Math.min(20, Math.floor(m.hat))),
    ready: Boolean(m.ready),
    isBot: Boolean(m.isBot),
    isHost: Boolean(m.isHost),
    slotIndex: Math.max(0, Math.min(3, Math.floor(m.slotIndex))),
  }));
  const memberUids = Array.from(new Set([user.uid, ...memberList.filter((m) => !m.isBot).map((m) => m.uid)])).slice(
    0,
    MAX_SQUAD_SIZE
  );
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        squadId,
        hostUid: user.uid,
        memberUids,
        members: memberList,
        activeEmote: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        memberUids,
        members: memberList,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeToSquad(
  squadId: string,
  onUpdate: (data: {
    hostUid: string;
    members: SquadMemberRecord[];
    activeEmote: SquadEmoteEvent | null;
    pendingLaunch?: SquadPendingLaunch | null;
  }) => void
): Unsubscribe {
  const safeId = sanitizeDocId(squadId);
  if (!safeId || !canUseOnlineSquad()) {
    return () => {};
  }
  const path = `squads/${safeId}`;
  return onSnapshot(
    doc(db, 'squads', safeId),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      const members: SquadMemberRecord[] = Array.isArray(d.members)
        ? d.members.slice(0, MAX_SQUAD_SIZE).map((m: Record<string, unknown>, idx: number) => ({
            uid: String(m.uid || `m_${idx}`),
            displayName: sanitizeSquadName(String(m.displayName || 'بطل')),
            sk: Number(m.sk) || 0,
            hat: Number(m.hat) || 0,
            ready: Boolean(m.ready),
            isBot: Boolean(m.isBot),
            isHost: Boolean(m.isHost),
            slotIndex: Number.isInteger(m.slotIndex) ? Number(m.slotIndex) : idx,
          }))
        : [];
      const aeRaw = d.activeEmote as Record<string, unknown> | null | undefined;
      const ae: SquadEmoteEvent | null =
        aeRaw && typeof aeRaw === 'object'
          ? {
              uid: String(aeRaw.uid || ''),
              emoteIdx: Number(aeRaw.emoteIdx) || 0,
              startedAtMs: Number(aeRaw.startedAtMs) || Date.now(),
              instanceId: typeof aeRaw.instanceId === 'string' ? aeRaw.instanceId : undefined,
            }
          : null;
      const plRaw = d.pendingLaunch as Record<string, unknown> | null | undefined;
      const pendingLaunch: SquadPendingLaunch | null =
        plRaw &&
        typeof plRaw === 'object' &&
        (plRaw.mode === 'HEADBALL' || plRaw.mode === 'LONEWOLF' || plRaw.mode === 'RACING')
          ? {
              launchId: String(plRaw.launchId || ''),
              mode: plRaw.mode,
              arena:
                plRaw.arena === 'night' || plRaw.arena === 'ice' || plRaw.arena === 'auto'
                  ? plRaw.arena
                  : 'classic',
              matchType: plRaw.matchType === 'online' ? 'online' : 'solo',
              roomId: typeof plRaw.roomId === 'string' ? plRaw.roomId : undefined,
              launchedAtMs: Number(plRaw.launchedAtMs) || Date.now(),
            }
          : null;
      onUpdate({
        hostUid: String(d.hostUid || ''),
        members,
        activeEmote: ae,
        pendingLaunch,
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export async function broadcastSquadEmote(squadId: string, emoteIdx: number | null): Promise<void> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSquad() || !user.emailVerified) return;
  const safeId = sanitizeDocId(squadId);
  if (!safeId) return;
  const path = `squads/${safeId}`;
  const instanceId = `${user.uid.slice(0, 8)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await updateDoc(doc(db, 'squads', safeId), {
      activeEmote:
        emoteIdx === null
          ? null
          : {
              uid: user.uid,
              emoteIdx: Math.max(0, Math.min(30, Math.floor(emoteIdx))),
              startedAtMs: Date.now(),
              instanceId,
            },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function broadcastSquadLaunch(
  squadId: string,
  launch: Omit<SquadPendingLaunch, 'launchId' | 'launchedAtMs'>
): Promise<SquadPendingLaunch | null> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSquad() || !user.emailVerified) return null;
  const safeId = sanitizeDocId(squadId);
  if (!safeId) return null;
  const payload: SquadPendingLaunch = {
    launchId: `ln_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    mode: launch.mode,
    arena: launch.arena,
    matchType: launch.matchType,
    ...(launch.roomId ? { roomId: sanitizeDocId(launch.roomId) } : {}),
    launchedAtMs: Date.now(),
  };
  const path = `squads/${safeId}`;
  try {
    await updateDoc(doc(db, 'squads', safeId), {
      pendingLaunch: payload,
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    return null;
  }
}

export async function sendSquadInvite(params: {
  squadId: string;
  fromName: string;
  toUid: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSquad() || !user.emailVerified) return;
  const toUid = sanitizeDocId(params.toUid);
  const squadId = sanitizeDocId(params.squadId);
  if (!toUid || !squadId || toUid === user.uid) return;
  const inviteId = `inv_${user.uid.slice(0, 12)}_${toUid.slice(0, 12)}_${Date.now().toString(36)}`;
  const path = `squadInvites/${inviteId}`;
  try {
    await setDoc(doc(db, 'squadInvites', inviteId), {
      inviteId,
      fromUid: user.uid,
      fromName: sanitizeSquadName(params.fromName),
      toUid,
      squadId,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeToSquadInvites(
  myUid: string,
  onInvites: (invites: SquadInviteRecord[]) => void
): Unsubscribe {
  const safeUid = sanitizeDocId(myUid);
  if (!safeUid || !canUseOnlineSquad()) return () => {};
  const path = 'squadInvites';
  const q = query(
    collection(db, path),
    where('toUid', '==', safeUid),
    where('status', '==', 'pending'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SquadInviteRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        items.push({
          inviteId: String(data.inviteId || d.id),
          fromUid: String(data.fromUid || ''),
          fromName: sanitizeSquadName(String(data.fromName || 'صديق')),
          toUid: String(data.toUid || safeUid),
          squadId: String(data.squadId || ''),
          status: 'pending',
          createdAtMs: Date.now(),
        });
      });
      onInvites(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function respondToSquadInvite(
  invite: SquadInviteRecord,
  accept: boolean,
  selfProfile: { displayName: string; sk: number; hat: number }
): Promise<SquadState | null> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSquad() || !user.emailVerified) return null;
  const invPath = `squadInvites/${invite.inviteId}`;
  try {
    await updateDoc(doc(db, 'squadInvites', invite.inviteId), {
      status: accept ? 'accepted' : 'declined',
      updatedAt: serverTimestamp(),
    });
    if (!accept) return null;

    const sqRef = doc(db, 'squads', invite.squadId);
    const snap = await getDoc(sqRef);
    if (!snap.exists()) return null;
    const d = snap.data();
    const currentMembers: SquadMemberRecord[] = Array.isArray(d.members) ? [...d.members] : [];
    const currentUids: string[] = Array.isArray(d.memberUids) ? [...d.memberUids] : [];
    if (!currentMembers.some((m) => m.uid === user.uid)) {
      if (currentMembers.length >= MAX_SQUAD_SIZE) return null;
      const empty = getEmptySlotIndices(currentMembers);
      currentMembers.push({
        uid: user.uid,
        displayName: sanitizeSquadName(selfProfile.displayName),
        sk: Math.max(0, Math.min(30, Math.floor(selfProfile.sk))),
        hat: Math.max(0, Math.min(20, Math.floor(selfProfile.hat))),
        ready: true,
        isBot: false,
        isHost: false,
        slotIndex: empty[0] ?? currentMembers.length,
      });
    }
    if (!currentUids.includes(user.uid) && currentUids.length < MAX_SQUAD_SIZE) {
      currentUids.push(user.uid);
    }
    await updateDoc(sqRef, {
      memberUids: currentUids.slice(0, MAX_SQUAD_SIZE),
      members: currentMembers.slice(0, MAX_SQUAD_SIZE),
      updatedAt: serverTimestamp(),
    });
    return {
      squadId: invite.squadId,
      hostUid: String(d.hostUid || invite.fromUid),
      members: currentMembers.slice(0, MAX_SQUAD_SIZE),
      activeEmote: null,
      isOnline: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, invPath);
  }
}

export async function leaveOnlineSquad(squad: SquadState): Promise<void> {
  const user = auth.currentUser;
  if (!user || !canUseOnlineSquad() || !user.emailVerified) return;
  const sqId = sanitizeDocId(squad.squadId);
  if (!sqId) return;
  const path = `squads/${sqId}`;
  try {
    if (squad.hostUid === user.uid) {
      await deleteDoc(doc(db, 'squads', sqId));
    } else {
      const remaining = squad.members.filter((m) => m.uid !== user.uid);
      const remainingUids = remaining.filter((m) => !m.isBot).map((m) => m.uid);
      await updateDoc(doc(db, 'squads', sqId), {
        memberUids: remainingUids,
        members: remaining,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
