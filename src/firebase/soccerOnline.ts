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
import { type PlayerSaveData, type SoccerQuickChatId } from '../game/rules';

export interface OnlineSoccerStatePayload {
  t: number;
  g: number; // 0 | 1 golden goal
  s0: number;
  s1: number;
  bx: number;
  by: number;
  bvx: number;
  bvy: number;
  hx: number;
  hy: number;
  hvx: number;
  hd: number;
  hf: number; // bitpacked: kick (0..2) | giant(4) | ice(8) | miniGoal(16) | dash(32)
  hpw: string;
  gx: number;
  gy: number;
  gvx: number;
  gvy: number;
  gd: number;
  gf: number; // bitpacked: kick (0..2) | giant(4) | ice(8) | miniGoal(16) | dash(32)
  gpw: string;
  hem?: string;
  heq?: number;
  rem?: string;
  req?: number;
  ce?: number; // celebration token: seq * 10 + (1=host scored, 2=guest scored)
  ht: number; // host monotonic simulation ms
  seq: number;
}

export interface OnlineGuestInputPayload {
  vx: number;
  j: number;
  k: number;
  l: number;
  sup: number;
  dash: number;
  em?: SoccerQuickChatId | '';
  eseq?: number;
  seq: number;
}

export interface OnlineSoccerRoom {
  roomId: string;
  code: string;
  mode: 'quick' | 'private';
  arena: 'classic' | 'night' | 'ice';
  status: 'waiting' | 'playing' | 'finished';
  hostUid: string;
  guestUid: string | null;
  hostName: string;
  guestName: string;
  hostSk: number;
  hostHat: number;
  guestSk: number;
  guestHat: number;
  state: OnlineSoccerStatePayload;
  guestInput: OnlineGuestInputPayload;
  rtcOffer?: string | null;
  rtcAnswer?: string | null;
  rtcHostIce?: string[];
  rtcGuestIce?: string[];
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeRoomCode(len = 6): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function makeRoomId(code: string): string {
  return `sr_${code}_${Date.now().toString(36)}`;
}

export function createInitialRoomState(): OnlineSoccerStatePayload {
  return {
    t: 75,
    g: 0,
    s0: 0,
    s1: 0,
    bx: 0,
    by: 5.5,
    bvx: 0,
    bvy: 0,
    hx: -7.5,
    hy: 0,
    hvx: 0,
    hd: 1,
    hf: 0,
    hpw: '',
    gx: 7.5,
    gy: 0,
    gvx: 0,
    gvy: 0,
    gd: -1,
    gf: 0,
    gpw: '',
    hem: '',
    heq: 0,
    rem: '',
    req: 0,
    ce: 0,
    ht: 0,
    seq: 0,
  };
}

export function createInitialGuestInput(): OnlineGuestInputPayload {
  return {
    vx: 0,
    j: 0,
    k: 0,
    l: 0,
    sup: 0,
    dash: 0,
    em: '',
    eseq: 0,
    seq: 0,
  };
}

export function resolveOnlineArenaTheme(save: PlayerSaveData): 'classic' | 'night' | 'ice' {
  if (save.soccerArena === 'night' || save.soccerArena === 'ice') return save.soccerArena;
  return 'classic';
}

export async function createSoccerRoom(
  save: PlayerSaveData,
  mode: 'quick' | 'private'
): Promise<OnlineSoccerRoom> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول بحساب Google أولاً.');

  const code = makeRoomCode(6);
  const roomId = makeRoomId(code);
  const arena = resolveOnlineArenaTheme(save);
  const room: OnlineSoccerRoom = {
    roomId,
    code,
    mode,
    arena,
    status: 'waiting',
    hostUid: user.uid,
    guestUid: null,
    hostName: save.displayName.slice(0, 40) || 'بطل الساحة',
    guestName: '',
    hostSk: save.sk,
    hostHat: save.hat,
    guestSk: 0,
    guestHat: 0,
    state: createInitialRoomState(),
    guestInput: createInitialGuestInput(),
    rtcOffer: null,
    rtcAnswer: null,
    rtcHostIce: [],
    rtcGuestIce: [],
  };

  try {
    await setDoc(doc(db, 'soccerRooms', roomId), {
      ...room,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `soccerRooms/${roomId}`);
  }
  return room;
}

export async function joinSoccerRoomById(
  roomData: OnlineSoccerRoom,
  save: PlayerSaveData
): Promise<OnlineSoccerRoom> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول بحساب Google أولاً.');
  if (roomData.hostUid === user.uid) {
    throw new Error('لا يمكنك الانضمام لغرفتك الخاصة بنفس الحساب.');
  }

  const ref = doc(db, 'soccerRooms', roomData.roomId);
  const guestName = save.displayName.slice(0, 40) || 'بطل الساحة';
  try {
    await updateDoc(ref, {
      guestUid: user.uid,
      guestName,
      guestSk: save.sk,
      guestHat: save.hat,
      status: 'playing',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `soccerRooms/${roomData.roomId}`);
  }

  return {
    ...roomData,
    guestUid: user.uid,
    guestName,
    guestSk: save.sk,
    guestHat: save.hat,
    status: 'playing',
  };
}

export async function findAndJoinRoomByCode(
  codeRaw: string,
  save: PlayerSaveData
): Promise<OnlineSoccerRoom> {
  const cleanCode = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleanCode.length < 4) throw new Error('أدخل رمز الغرفة الصحيح (6 أحرف/أرقام).');

  try {
    const q = query(
      collection(db, 'soccerRooms'),
      where('status', '==', 'waiting'),
      where('code', '==', cleanCode),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('لم يتم العثور على غرفة متاحة بهذا الرمز.');
    }
    const room = snap.docs[0].data() as OnlineSoccerRoom;
    return await joinSoccerRoomById(room, save);
  } catch (error) {
    if (error instanceof Error && error.message.includes('الغرفة')) throw error;
    handleFirestoreError(error, OperationType.LIST, 'soccerRooms');
  }
}

export async function findOrCreateQuickRoom(
  save: PlayerSaveData
): Promise<{ room: OnlineSoccerRoom; isHost: boolean }> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول بحساب Google أولاً.');

  try {
    const q = query(
      collection(db, 'soccerRooms'),
      where('status', '==', 'waiting'),
      where('mode', '==', 'quick'),
      limit(8)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const candidate = d.data() as OnlineSoccerRoom;
      if (candidate.hostUid && candidate.hostUid !== user.uid && !candidate.guestUid) {
        try {
          const joined = await joinSoccerRoomById(candidate, save);
          return { room: joined, isHost: false };
        } catch {
          // Another player might have grabbed this room first; try next candidate
        }
      }
    }
  } catch {
    // Fallback cleanly to hosting a new quick match room
  }

  const created = await createSoccerRoom(save, 'quick');
  return { room: created, isHost: true };
}

export function subscribeSoccerRoom(
  roomId: string,
  onUpdate: (room: OnlineSoccerRoom | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const ref = doc(db, 'soccerRooms', roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(snap.data() as OnlineSoccerRoom);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function fetchSoccerRoomById(roomId: string): Promise<OnlineSoccerRoom | null> {
  if (!roomId || !auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'soccerRooms', roomId));
    if (!snap.exists()) return null;
    return snap.data() as OnlineSoccerRoom;
  } catch {
    return null;
  }
}

const hostPushStateMap = new Map<string, { inFlight: boolean; pending: { state: OnlineSoccerStatePayload; status: 'waiting' | 'playing' | 'finished' } | null }>();
const guestPushInputMap = new Map<string, { inFlight: boolean; pending: OnlineGuestInputPayload | null }>();

export async function pushHostRoomState(
  roomId: string,
  state: OnlineSoccerStatePayload,
  status: 'waiting' | 'playing' | 'finished' = 'playing',
  onError?: (err: unknown) => void
): Promise<void> {
  let slot = hostPushStateMap.get(roomId);
  if (!slot) {
    slot = { inFlight: false, pending: null };
    hostPushStateMap.set(roomId, slot);
  }
  if (slot.inFlight) {
    slot.pending = { state, status };
    return;
  }
  slot.inFlight = true;
  let next: { state: OnlineSoccerStatePayload; status: 'waiting' | 'playing' | 'finished' } | null = { state, status };
  try {
    while (next) {
      const cur = next;
      slot.pending = null;
      try {
        await updateDoc(doc(db, 'soccerRooms', roomId), {
          state: cur.state,
          status: cur.status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        onError?.(err);
      }
      next = slot.pending;
    }
  } finally {
    slot.inFlight = false;
  }
}

export async function pushGuestRoomInput(
  roomId: string,
  guestInput: OnlineGuestInputPayload
): Promise<void> {
  let slot = guestPushInputMap.get(roomId);
  if (!slot) {
    slot = { inFlight: false, pending: null };
    guestPushInputMap.set(roomId, slot);
  }
  if (slot.inFlight) {
    slot.pending = guestInput;
    return;
  }
  slot.inFlight = true;
  let next: OnlineGuestInputPayload | null = guestInput;
  try {
    while (next) {
      const cur = next;
      slot.pending = null;
      try {
        await updateDoc(doc(db, 'soccerRooms', roomId), {
          guestInput: cur,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore transient frame drop
      }
      next = slot.pending;
    }
  } finally {
    slot.inFlight = false;
  }
}

export async function finishOrLeaveSoccerRoom(roomId: string, isHost: boolean): Promise<void> {
  hostPushStateMap.delete(roomId);
  guestPushInputMap.delete(roomId);
  const ref = doc(db, 'soccerRooms', roomId);
  try {
    if (isHost) {
      await deleteDoc(ref);
    } else {
      await updateDoc(ref, {
        status: 'finished',
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Safe best-effort cleanup
  }
}

export class SoccerP2PChannel {
  private readonly roomId: string;
  private readonly isHost: boolean;
  private readonly onState: (st: OnlineSoccerStatePayload) => void;
  private readonly onInput: (inp: OnlineGuestInputPayload) => void;
  private readonly onStatusChange?: (open: boolean) => void;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private open = false;
  private disposed = false;
  private startedOffer = false;
  private appliedRemoteSdp = false;
  private localIceList: string[] = [];
  private seenRemoteIce = new Set<string>();
  private pendingRemoteIce: RTCIceCandidateInit[] = [];
  private iceFlushTimer: number | null = null;
  private pingTimer: number | null = null;
  private rttMs: number | null = null;

  constructor(opts: {
    roomId: string;
    isHost: boolean;
    onState: (st: OnlineSoccerStatePayload) => void;
    onInput: (inp: OnlineGuestInputPayload) => void;
    onStatusChange?: (open: boolean) => void;
  }) {
    this.roomId = opts.roomId;
    this.isHost = opts.isHost;
    this.onState = opts.onState;
    this.onInput = opts.onInput;
    this.onStatusChange = opts.onStatusChange;

    if (typeof RTCPeerConnection === 'undefined') return;
    try {
      const pc = new RTCPeerConnection({
        bundlePolicy: 'max-bundle',
        iceCandidatePoolSize: 4,
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun3.l.google.com:19302' },
        ],
      });
      this.pc = pc;

      pc.onicecandidate = (ev) => {
        if (this.disposed || !ev.candidate) return;
        if (this.localIceList.length >= 20) return;
        const json = JSON.stringify(ev.candidate.toJSON());
        if (json.length > 500) return;
        this.localIceList.push(json);
        this.scheduleIceFlush();
      };

      pc.onconnectionstatechange = () => {
        if (this.disposed) return;
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
          if (this.open) {
            this.open = false;
            this.onStatusChange?.(false);
          }
          if (pc.connectionState === 'failed' && this.isHost && typeof pc.restartIce === 'function') {
            try {
              pc.restartIce();
            } catch {
              // ignore
            }
          }
        }
      };

      if (this.isHost) {
        const dc = pc.createDataChannel('soccer', {
          ordered: false,
          maxRetransmits: 0,
        });
        this.attachDataChannel(dc);
      } else {
        pc.ondatachannel = (ev) => {
          if (this.disposed) return;
          this.attachDataChannel(ev.channel);
        };
      }
    } catch {
      this.pc = null;
    }
  }

  private attachDataChannel(dc: RTCDataChannel): void {
    this.dc = dc;
    dc.onopen = () => {
      if (this.disposed) return;
      this.open = true;
      this.onStatusChange?.(true);
      this.startPingLoop();
    };
    dc.onclose = () => {
      if (this.disposed) return;
      this.open = false;
      this.stopPingLoop();
      this.onStatusChange?.(false);
    };
    dc.onerror = () => {
      if (this.disposed) return;
      this.open = false;
      this.stopPingLoop();
      this.onStatusChange?.(false);
    };
    dc.onmessage = (ev) => {
      if (this.disposed || typeof ev.data !== 'string') return;
      try {
        const msg = JSON.parse(ev.data) as
          | { k: 's'; d: OnlineSoccerStatePayload }
          | { k: 'i'; d: OnlineGuestInputPayload }
          | { k: 'p'; t: number }
          | { k: 'q'; t: number };
        if (msg.k === 's' && msg.d) {
          this.onState(msg.d);
        } else if (msg.k === 'i' && msg.d) {
          this.onInput(msg.d);
        } else if (msg.k === 'p' && typeof msg.t === 'number') {
          if (this.isOpen() && this.dc) {
            this.dc.send(JSON.stringify({ k: 'q', t: msg.t }));
          }
        } else if (msg.k === 'q' && typeof msg.t === 'number') {
          const sampleRtt = Math.max(1, Math.min(999, Math.round(performance.now() - msg.t)));
          this.rttMs = this.rttMs === null ? sampleRtt : Math.round(this.rttMs * 0.7 + sampleRtt * 0.3);
        }
      } catch {
        // Ignore malformed packet
      }
    };
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    if (this.disposed) return;
    const sendPing = () => {
      if (!this.isOpen() || !this.dc || this.disposed) return;
      try {
        this.dc.send(JSON.stringify({ k: 'p', t: Math.round(performance.now()) }));
      } catch {
        // ignore
      }
    };
    sendPing();
    this.pingTimer = window.setInterval(sendPing, 1800);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleIceFlush(): void {
    if (this.iceFlushTimer !== null || this.disposed) return;
    this.iceFlushTimer = window.setTimeout(() => {
      this.iceFlushTimer = null;
      if (this.disposed) return;
      const list = this.localIceList.slice(0, 20);
      if (list.length === 0) return;
      const field = this.isHost ? 'rtcHostIce' : 'rtcGuestIce';
      void updateDoc(doc(db, 'soccerRooms', this.roomId), {
        [field]: list,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }, 140);
  }

  private async flushPendingRemoteIce(): Promise<void> {
    const pc = this.pc;
    if (!pc || !this.appliedRemoteSdp) return;
    while (this.pendingRemoteIce.length > 0) {
      const cand = this.pendingRemoteIce.shift();
      if (!cand) continue;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale ICE candidate
      }
    }
  }

  async onRoomSnapshot(room: OnlineSoccerRoom): Promise<void> {
    const pc = this.pc;
    if (!pc || this.disposed || room.status === 'finished') return;

    if (this.isHost) {
      if (!this.startedOffer && room.guestUid) {
        this.startedOffer = true;
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          const sdpStr = JSON.stringify({ type: offer.type, sdp: offer.sdp });
          if (sdpStr.length <= 4080) {
            await updateDoc(doc(db, 'soccerRooms', this.roomId), {
              rtcOffer: sdpStr,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Relay fallback keeps running automatically
        }
      }

      if (!this.appliedRemoteSdp && room.rtcAnswer) {
        try {
          const answer = JSON.parse(room.rtcAnswer) as RTCSessionDescriptionInit;
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
          this.appliedRemoteSdp = true;
          await this.flushPendingRemoteIce();
        } catch {
          // Ignore invalid SDP answer
        }
      }

      const remoteIce = Array.isArray(room.rtcGuestIce) ? room.rtcGuestIce : [];
      for (const raw of remoteIce) {
        if (this.seenRemoteIce.has(raw)) continue;
        this.seenRemoteIce.add(raw);
        try {
          const parsed = JSON.parse(raw) as RTCIceCandidateInit;
          if (this.appliedRemoteSdp) {
            await pc.addIceCandidate(new RTCIceCandidate(parsed));
          } else {
            this.pendingRemoteIce.push(parsed);
          }
        } catch {
          // Ignore malformed candidate
        }
      }
    } else {
      if (!this.appliedRemoteSdp && room.rtcOffer) {
        try {
          const offer = JSON.parse(room.rtcOffer) as RTCSessionDescriptionInit;
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          this.appliedRemoteSdp = true;
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          const sdpStr = JSON.stringify({ type: answer.type, sdp: answer.sdp });
          if (sdpStr.length <= 4080) {
            await updateDoc(doc(db, 'soccerRooms', this.roomId), {
              rtcAnswer: sdpStr,
              updatedAt: serverTimestamp(),
            });
          }
          await this.flushPendingRemoteIce();
        } catch {
          // Relay fallback keeps running automatically
        }
      }

      const remoteIce = Array.isArray(room.rtcHostIce) ? room.rtcHostIce : [];
      for (const raw of remoteIce) {
        if (this.seenRemoteIce.has(raw)) continue;
        this.seenRemoteIce.add(raw);
        try {
          const parsed = JSON.parse(raw) as RTCIceCandidateInit;
          if (this.appliedRemoteSdp) {
            await pc.addIceCandidate(new RTCIceCandidate(parsed));
          } else {
            this.pendingRemoteIce.push(parsed);
          }
        } catch {
          // Ignore malformed candidate
        }
      }
    }
  }

  isOpen(): boolean {
    return this.open && this.dc !== null && this.dc.readyState === 'open';
  }

  getTransport(): 'p2p' | 'relay' {
    return this.isOpen() ? 'p2p' : 'relay';
  }

  getRttMs(): number | null {
    return this.isOpen() ? this.rttMs : null;
  }

  sendState(state: OnlineSoccerStatePayload): boolean {
    if (!this.isOpen() || !this.dc) return false;
    try {
      this.dc.send(JSON.stringify({ k: 's', d: state }));
      return true;
    } catch {
      return false;
    }
  }

  sendInput(guestInput: OnlineGuestInputPayload): boolean {
    if (!this.isOpen() || !this.dc) return false;
    try {
      this.dc.send(JSON.stringify({ k: 'i', d: guestInput }));
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.open = false;
    this.stopPingLoop();
    if (this.iceFlushTimer !== null) {
      window.clearTimeout(this.iceFlushTimer);
      this.iceFlushTimer = null;
    }
    try {
      this.dc?.close();
    } catch {
      // ignore
    }
    try {
      this.pc?.close();
    } catch {
      // ignore
    }
    this.dc = null;
    this.pc = null;
  }
}
