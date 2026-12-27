export interface LanPeerInfo {
  peerId: string;
  displayName: string;
  sk: number;
  hat: number;
  isHost: boolean;
  ready: boolean;
  lastSeenMs: number;
}

export type LanPacket =
  | { type: 'announce'; peer: LanPeerInfo; roomCode: string }
  | { type: 'leave'; peerId: string; roomCode: string }
  | { type: 'ready'; peerId: string; ready: boolean; roomCode: string }
  | { type: 'start'; mode: 'HEADBALL' | 'LONEWOLF' | 'RACING'; roomCode: string; byPeerId: string }
  | { type: 'rtc_signal'; roomCode: string; fromPeerId: string; targetPeerId: string; payload: string }
  | { type: 'state'; roomCode: string; fromPeerId: string; payload: unknown };

const ROOM_PREFIX = 'HERO';

export function generateLanRoomCode(rand: () => number = Math.random): string {
  const num = 10 + Math.floor(Math.max(0, Math.min(0.9999, rand())) * 90);
  return `${ROOM_PREFIX}-${num}`;
}

export function normalizeLanRoomCode(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^HERO-\d{2}$/.test(clean)) return clean;
  const digits = clean.replace(/\D/g, '').slice(0, 2);
  if (digits.length === 2) return `${ROOM_PREFIX}-${digits}`;
  return '';
}

export interface LanSessionCallbacks {
  onPeersChange?: (peers: LanPeerInfo[]) => void;
  onStartMatch?: (mode: 'HEADBALL' | 'LONEWOLF' | 'RACING', byPeerId: string) => void;
  onRtcSignal?: (fromPeerId: string, payload: string) => void;
  onStatePacket?: (fromPeerId: string, payload: unknown) => void;
}

export class LanRoomSession {
  readonly roomCode: string;
  readonly selfPeer: LanPeerInfo;
  private channel: BroadcastChannel | null = null;
  private peers = new Map<string, LanPeerInfo>();
  private heartbeatTimer: number | null = null;
  private readonly callbacks: LanSessionCallbacks;
  private disposed = false;

  constructor(
    opts: {
      roomCode: string;
      peerId: string;
      displayName: string;
      sk: number;
      hat: number;
      isHost: boolean;
    },
    callbacks: LanSessionCallbacks = {}
  ) {
    this.roomCode = normalizeLanRoomCode(opts.roomCode) || generateLanRoomCode();
    this.selfPeer = {
      peerId: opts.peerId,
      displayName: opts.displayName.slice(0, 24) || 'لاعب محلي',
      sk: opts.sk,
      hat: opts.hat,
      isHost: opts.isHost,
      ready: true,
      lastSeenMs: Date.now(),
    };
    this.callbacks = callbacks;
    this.peers.set(this.selfPeer.peerId, { ...this.selfPeer });

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(`hero-arena-lan:${this.roomCode}`);
        this.channel.onmessage = (ev: MessageEvent<LanPacket>) => {
          this.handlePacket(ev.data);
        };
      } catch {
        this.channel = null;
      }
    }

    this.broadcast({ type: 'announce', peer: { ...this.selfPeer }, roomCode: this.roomCode });
    this.emitPeers();

    if (typeof window !== 'undefined') {
      this.heartbeatTimer = window.setInterval(() => {
        if (this.disposed) return;
        this.selfPeer.lastSeenMs = Date.now();
        this.peers.set(this.selfPeer.peerId, { ...this.selfPeer });
        this.broadcast({ type: 'announce', peer: { ...this.selfPeer }, roomCode: this.roomCode });
        this.pruneStalePeers();
      }, 2500);
    }
  }

  private handlePacket(pkt: LanPacket): void {
    if (this.disposed || !pkt || pkt.roomCode !== this.roomCode) return;

    if (pkt.type === 'announce' && pkt.peer?.peerId && pkt.peer.peerId !== this.selfPeer.peerId) {
      this.peers.set(pkt.peer.peerId, { ...pkt.peer, lastSeenMs: Date.now() });
      this.emitPeers();
      return;
    }
    if (pkt.type === 'leave' && pkt.peerId !== this.selfPeer.peerId) {
      if (this.peers.delete(pkt.peerId)) this.emitPeers();
      return;
    }
    if (pkt.type === 'ready' && pkt.peerId !== this.selfPeer.peerId) {
      const existing = this.peers.get(pkt.peerId);
      if (existing) {
        existing.ready = pkt.ready;
        existing.lastSeenMs = Date.now();
        this.emitPeers();
      }
      return;
    }
    if (pkt.type === 'start' && pkt.byPeerId !== this.selfPeer.peerId) {
      this.callbacks.onStartMatch?.(pkt.mode, pkt.byPeerId);
      return;
    }
    if (pkt.type === 'rtc_signal' && pkt.targetPeerId === this.selfPeer.peerId) {
      this.callbacks.onRtcSignal?.(pkt.fromPeerId, pkt.payload);
      return;
    }
    if (pkt.type === 'state' && pkt.fromPeerId !== this.selfPeer.peerId) {
      this.callbacks.onStatePacket?.(pkt.fromPeerId, pkt.payload);
    }
  }

  private pruneStalePeers(): void {
    const cutoff = Date.now() - 8000;
    let changed = false;
    for (const [id, peer] of this.peers.entries()) {
      if (id !== this.selfPeer.peerId && peer.lastSeenMs < cutoff) {
        this.peers.delete(id);
        changed = true;
      }
    }
    if (changed) this.emitPeers();
  }

  private broadcast(pkt: LanPacket): void {
    try {
      this.channel?.postMessage(pkt);
    } catch {
      // ignore closed channel
    }
  }

  private emitPeers(): void {
    const list = Array.from(this.peers.values()).sort((a, b) => Number(b.isHost) - Number(a.isHost));
    this.callbacks.onPeersChange?.(list);
  }

  getPeers(): LanPeerInfo[] {
    return Array.from(this.peers.values());
  }

  setReady(ready: boolean): void {
    this.selfPeer.ready = ready;
    this.peers.set(this.selfPeer.peerId, { ...this.selfPeer });
    this.broadcast({ type: 'ready', peerId: this.selfPeer.peerId, ready, roomCode: this.roomCode });
    this.emitPeers();
  }

  startMatch(mode: 'HEADBALL' | 'LONEWOLF' | 'RACING'): void {
    this.broadcast({ type: 'start', mode, roomCode: this.roomCode, byPeerId: this.selfPeer.peerId });
  }

  sendRtcSignal(targetPeerId: string, payload: string): void {
    this.broadcast({
      type: 'rtc_signal',
      roomCode: this.roomCode,
      fromPeerId: this.selfPeer.peerId,
      targetPeerId,
      payload,
    });
  }

  sendState(payload: unknown): void {
    this.broadcast({
      type: 'state',
      roomCode: this.roomCode,
      fromPeerId: this.selfPeer.peerId,
      payload,
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.broadcast({ type: 'leave', peerId: this.selfPeer.peerId, roomCode: this.roomCode });
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    try {
      this.channel?.close();
    } catch {
      // ignore
    }
    this.channel = null;
    this.peers.clear();
  }
}
