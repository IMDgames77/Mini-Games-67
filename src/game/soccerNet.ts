export interface SoccerNetSample<T extends { t: number }> {
  prev: T;
  next: T;
  alpha: number;
  extrapSec: number;
}

export class SnapshotBuffer<T extends { t: number }> {
  private readonly items: T[] = [];
  private readonly maxItems: number;

  constructor(maxItems = 20) {
    this.maxItems = Math.max(4, maxItems);
  }

  clear(): void {
    this.items.length = 0;
  }

  get length(): number {
    return this.items.length;
  }

  push(snapshot: T): void {
    const n = this.items.length;
    if (n === 0 || snapshot.t > this.items[n - 1].t) {
      this.items.push(snapshot);
      if (this.items.length > this.maxItems) {
        this.items.splice(0, this.items.length - this.maxItems);
      }
      return;
    }
    if (snapshot.t === this.items[n - 1].t) {
      this.items[n - 1] = snapshot;
    }
  }

  latest(): T | null {
    return this.items.length > 0 ? this.items[this.items.length - 1] : null;
  }

  sample(nowMs: number, renderDelayMs = 40, maxExtrapSec = 0.09): SoccerNetSample<T> | null {
    const n = this.items.length;
    if (n === 0) return null;
    if (n === 1) {
      const only = this.items[0];
      const extrapSec = Math.max(0, Math.min(maxExtrapSec, (nowMs - renderDelayMs - only.t) / 1000));
      return { prev: only, next: only, alpha: 1, extrapSec };
    }

    const renderTime = nowMs - Math.max(0, renderDelayMs);
    if (renderTime <= this.items[0].t) {
      return { prev: this.items[0], next: this.items[1], alpha: 0, extrapSec: 0 };
    }

    for (let i = 0; i < n - 1; i++) {
      const prev = this.items[i];
      const next = this.items[i + 1];
      if (renderTime >= prev.t && renderTime <= next.t) {
        const span = Math.max(1, next.t - prev.t);
        const alpha = Math.max(0, Math.min(1, (renderTime - prev.t) / span));
        return { prev, next, alpha, extrapSec: 0 };
      }
    }

    const newest = this.items[n - 1];
    const extrapSec = Math.max(0, Math.min(maxExtrapSec, (renderTime - newest.t) / 1000));
    return {
      prev: this.items[n - 2],
      next: newest,
      alpha: 1,
      extrapSec,
    };
  }
}

/**
 * Tracks monotonic offset between Host simulation clock (hostMs) and local clock (localMs).
 * Prefers low-latency samples (fastest arrival => smallest delta = hostMs - localMs on negative jitter)
 * so network bursts don't push renderTime backward or cause rubber-banding.
 */
export class ClockOffsetTracker {
  private offsetMs = 0;
  private initialized = false;
  private lastJitterMs = 18;
  private lastArrivalLocalMs = 0;
  private expectedIntervalMs = 20;

  reset(): void {
    this.offsetMs = 0;
    this.initialized = false;
    this.lastJitterMs = 18;
    this.lastArrivalLocalMs = 0;
    this.expectedIntervalMs = 20;
  }

  observe(hostMs: number, localMs: number): void {
    const rawOffset = hostMs - localMs;
    if (!this.initialized) {
      this.offsetMs = rawOffset;
      this.initialized = true;
      this.lastArrivalLocalMs = localMs;
      return;
    }

    if (this.lastArrivalLocalMs > 0) {
      const dtArrival = localMs - this.lastArrivalLocalMs;
      const dev = Math.abs(dtArrival - this.expectedIntervalMs);
      this.expectedIntervalMs = this.expectedIntervalMs * 0.85 + Math.min(180, Math.max(12, dtArrival)) * 0.15;
      this.lastJitterMs = this.lastJitterMs * 0.85 + Math.min(140, dev) * 0.15;
    }
    this.lastArrivalLocalMs = localMs;

    const delta = rawOffset - this.offsetMs;
    if (Math.abs(delta) > 900) {
      // Clock jump / tab unfreeze recovery
      this.offsetMs = rawOffset;
      return;
    }
    // Faster upward nudge when packet arrived early (lower network latency),
    // gentle downward drift when delayed by congestion.
    const gain = delta > 0 ? 0.24 : 0.05;
    this.offsetMs += delta * gain;
  }

  hasSync(): boolean {
    return this.initialized;
  }

  toHostTime(localMs: number): number {
    return this.initialized ? localMs + this.offsetMs : localMs;
  }

  recommendedDelayMs(isP2p: boolean): number {
    const base = isP2p ? 28 : 78;
    const maxDelay = isP2p ? 75 : 165;
    return Math.round(Math.max(base, Math.min(maxDelay, base + this.lastJitterMs * 0.85)));
  }
}

export interface UnpackedSoccerFlags {
  kick: 0 | 1 | 2;
  giant: boolean;
  ice: boolean;
  miniGoal: boolean;
  dash: boolean;
}

export function packSoccerFlags(flags: {
  kick?: number;
  giant?: boolean;
  ice?: boolean;
  miniGoal?: boolean;
  dash?: boolean;
}): number {
  const k = Math.max(0, Math.min(2, Math.trunc(flags.kick ?? 0)));
  let out = k & 0x3;
  if (flags.giant) out |= 4;
  if (flags.ice) out |= 8;
  if (flags.miniGoal) out |= 16;
  if (flags.dash) out |= 32;
  return out;
}

export function unpackSoccerFlags(packed: number | undefined | null): UnpackedSoccerFlags {
  const n = Math.trunc(Number(packed) || 0);
  const rawKick = n & 0x3;
  return {
    kick: rawKick === 2 ? 2 : rawKick === 1 ? 1 : 0,
    giant: (n & 4) !== 0,
    ice: (n & 8) !== 0,
    miniGoal: (n & 16) !== 0,
    dash: (n & 32) !== 0,
  };
}

export function stepPredictedPlayerState(params: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  inputX: number;
  wantJump: boolean;
  isFrozen: boolean;
  isGiant: boolean;
  dt: number;
  pitchHalfLength: number;
  dashTimer?: number;
  gravity?: number;
}): { x: number; y: number; vx: number; vy: number } {
  const { dt, pitchHalfLength } = params;
  const gravity = params.gravity ?? 30;
  const moveGain = params.isFrozen ? 0.25 : 1;
  const maxSpeed = 12.2 * moveGain;
  const targetVx = params.isFrozen ? 0 : params.inputX * maxSpeed;
  const accelRate = (params.y > 0.05 ? 11.5 : 18.5) * moveGain;
  const blend = 1 - Math.exp(-accelRate * dt);
  let vx = params.vx + (targetVx - params.vx) * blend;
  if ((params.dashTimer ?? 0) > 0 && Math.abs(vx) < 16) {
    vx = (params.inputX >= 0 ? 1 : -1) * 18.5;
  }

  let vy = params.vy;
  let y = params.y;
  if (params.wantJump && y <= 0.05 && !params.isFrozen) {
    vy = params.isGiant ? 16.5 : 14.2;
    y = 0.06;
  }

  vy -= gravity * dt;
  let x = params.x + vx * dt;
  y += vy * dt;

  if (y <= 0) {
    y = 0;
    vy = 0;
  }
  const bound = pitchHalfLength - 0.85;
  if (x < -bound) {
    x = -bound;
    if (vx < 0) vx = 0;
  } else if (x > bound) {
    x = bound;
    if (vx > 0) vx = 0;
  }

  return { x, y, vx, vy };
}

export function reconcileAxisValue(params: {
  predicted: number;
  authoritative: number;
  dt: number;
  deadband?: number;
  snapThreshold?: number;
  blendRate?: number;
}): number {
  const err = params.authoritative - params.predicted;
  const absErr = Math.abs(err);
  const deadband = params.deadband ?? 0.03;
  const snapThreshold = params.snapThreshold ?? 2.6;
  const blendRate = params.blendRate ?? 14;
  if (absErr <= deadband) return params.predicted;
  if (absErr >= snapThreshold) return params.authoritative;
  const k = 1 - Math.exp(-blendRate * params.dt);
  return params.predicted + err * k;
}

export function extrapolateBallWithBounds(params: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dt: number;
  pitchHalfLength: number;
  gravity?: number;
  ceilingY?: number;
}): { x: number; y: number; vx: number; vy: number } {
  const { dt, pitchHalfLength } = params;
  if (dt <= 0) return { x: params.x, y: params.y, vx: params.vx, vy: params.vy };
  const gravity = params.gravity ?? 26;
  const ceilingY = params.ceilingY ?? 15.2;
  let x = params.x;
  let y = params.y;
  let vx = params.vx;
  let vy = params.vy;

  const steps = dt > 0.04 ? 2 : 1;
  const subDt = dt / steps;
  for (let i = 0; i < steps; i++) {
    vy -= gravity * subDt;
    x += vx * subDt;
    y += vy * subDt;
    if (y < 0.7) {
      y = 0.7;
      vy = Math.abs(vy) * 0.78;
      if (vy < 1.2) vy = 0;
    } else if (y > ceilingY) {
      y = ceilingY;
      vy = -Math.abs(vy) * 0.7;
    }
    const wallX = pitchHalfLength - 0.72;
    if (x > wallX && y > 4.6) {
      x = wallX;
      vx = -Math.abs(vx) * 0.82;
    } else if (x < -wallX && y > 4.6) {
      x = -wallX;
      vx = Math.abs(vx) * 0.82;
    }
  }
  return { x, y, vx, vy };
}

export function computeGoalAnthemEnvelope(params: {
  elapsedSec: number;
  fadeInSec?: number;
  holdEndSec?: number;
  totalSec?: number;
}): number {
  const t = params.elapsedSec;
  const fadeIn = Math.max(0.01, params.fadeInSec ?? 0.08);
  const holdEnd = params.holdEndSec ?? 2.65;
  const total = Math.max(holdEnd + 0.05, params.totalSec ?? 3.85);
  if (t <= 0 || t >= total) return 0;
  if (t < fadeIn) return t / fadeIn;
  if (t <= holdEnd) return 1;
  const fadeOutRatio = (total - t) / (total - holdEnd);
  return Math.max(0, Math.min(1, fadeOutRatio * fadeOutRatio));
}

export interface CrowdMatchDynamics {
  intensity01: number;
  tempoMul: number;
  pulseIntervalSec: number;
  isHighDanger: boolean;
}

export function computeCrowdMatchDynamics(params: {
  ballX: number;
  ballSpeedX: number;
  pitchHalfLength: number;
  timeLeft: number;
  goldenGoal: boolean;
  cheerTimer: number;
  scoreDiff: number;
}): CrowdMatchDynamics {
  const L = Math.max(4, params.pitchHalfLength);
  const edgeRatio = Math.max(0, Math.min(1, Math.abs(params.ballX) / L));
  const approachingGoal = params.ballX * params.ballSpeedX > 0 && Math.abs(params.ballSpeedX) > 4;
  const shotSurge = approachingGoal ? Math.min(0.28, Math.abs(params.ballSpeedX) / 34) : 0;
  const clutchBoost = params.goldenGoal
    ? 0.25
    : params.timeLeft > 0 && params.timeLeft <= 20
      ? 0.12 + ((20 - params.timeLeft) / 20) * 0.14
      : 0;
  const closeGameBoost = Math.abs(params.scoreDiff) <= 1 ? 0.08 : 0;
  const cheerBoost = params.cheerTimer > 0 ? 0.45 : 0;

  const raw = 0.22 + edgeRatio * 0.5 + shotSurge + clutchBoost + closeGameBoost + cheerBoost;
  const intensity01 = Math.max(0.18, Math.min(1, Number(raw.toFixed(3))));
  const isHighDanger = edgeRatio >= 0.62 || params.cheerTimer > 0 || params.goldenGoal;
  const tempoMul = Number((0.96 + intensity01 * 0.18).toFixed(3));
  const pulseIntervalSec = Number((0.78 - intensity01 * 0.44).toFixed(3));

  return {
    intensity01,
    tempoMul,
    pulseIntervalSec,
    isHighDanger,
  };
}

export type WinnerCelebrationId = 'sui' | 'yamal' | 'neymar';

const CELEBRATION_POOL: readonly WinnerCelebrationId[] = ['sui', 'yamal', 'neymar'];

export function pickWinnerCelebration(seed: number): WinnerCelebrationId {
  const safeSeed = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : 0;
  return CELEBRATION_POOL[safeSeed % CELEBRATION_POOL.length];
}

export function clampBallInGoalCage(params: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pitchHalfLength: number;
  goalHeight: number;
  goalDepth?: number;
  side: 1 | -1;
}): { x: number; y: number; vx: number; vy: number; hitNet: boolean } {
  const { radius, pitchHalfLength, goalHeight, side } = params;
  const depth = params.goalDepth ?? 3.0;
  const minDepthX = pitchHalfLength + 0.16;
  const maxDepthX = pitchHalfLength + Math.max(radius + 0.25, depth - 0.22 - radius);
  let x = params.x;
  let y = params.y;
  let vx = params.vx;
  let vy = params.vy;
  let hitNet = false;

  const signedDepth = side * x;
  if (signedDepth < minDepthX) {
    x = side * minDepthX;
    if (side * vx < 0) vx = -vx * 0.25;
  } else if (signedDepth > maxDepthX) {
    x = side * maxDepthX;
    if (side * vx > 0) {
      vx = -side * Math.max(1.2, Math.abs(vx) * 0.34);
      hitNet = true;
    } else if (Math.abs(vx) < 0.8) {
      // Gently release slow ball resting against the back net mesh
      vx = -side * 1.1;
    }
  }

  const maxY = Math.max(radius + 0.08, goalHeight - 0.22 - radius);
  if (y < radius) {
    y = radius;
    if (vy < 0) vy = -vy * 0.32;
    vx *= 0.86;
  } else if (y > maxY) {
    y = maxY;
    if (vy >= -0.4) {
      vy = -Math.max(1.6, Math.abs(vy) * 0.36);
      hitNet = true;
    }
  }

  // Prevent corner hanging: if trapped near upper back corner with low speed, push cleanly down & out
  if (signedDepth > maxDepthX - 0.35 && y > maxY - 0.55 && Math.hypot(vx, vy) < 2.2) {
    vx = -side * 1.8;
    vy = Math.min(vy, -2.4);
  }

  return { x, y, vx, vy, hitNet };
}

export const SOCCER_MAX_FREEZE_SEC = 2.6;

export function capFreezeTimer(
  currentSec: number,
  incomingSec: number,
  maxSec = SOCCER_MAX_FREEZE_SEC
): number {
  const safeMax = Math.max(0.5, Number.isFinite(maxSec) ? maxSec : SOCCER_MAX_FREEZE_SEC);
  const safeCur = Math.max(0, Number.isFinite(currentSec) ? currentSec : 0);
  const safeIn = Math.max(0, Number.isFinite(incomingSec) ? incomingSec : 0);
  // Refresh up to cap without unbounded stacking
  return Math.min(safeMax, Math.max(safeCur, safeIn));
}

export type SoccerBannerSlot = 'none' | 'winner' | 'goal' | 'frozen' | 'power';

export function resolveSoccerBannerPriority(state: {
  hasWinnerCelebration: boolean;
  hasGoalCelebration: boolean;
  isFrozen: boolean;
  hasPowerLabel: boolean;
}): SoccerBannerSlot {
  if (state.hasWinnerCelebration) return 'winner';
  if (state.hasGoalCelebration) return 'goal';
  if (state.isFrozen) return 'frozen';
  if (state.hasPowerLabel) return 'power';
  return 'none';
}

