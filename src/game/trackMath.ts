export interface TrackHazardAhead {
  laneOffset: number;
  halfWidth: number;
  distAlong: number;
}

const TAU = Math.PI * 2;

const smoothBell = (t: number, center: number, width: number): number => {
  const raw = Math.abs(t - center);
  const d = Math.min(raw, TAU - raw);
  if (d >= width) return 0;
  const u = d / width;
  const c = 1 - u * u;
  return c * c;
};

/**
 * Computes periodic 3D track elevation Y for angular parameter t in [0, 2π).
 * Features:
 * - Sky-Bridge overpass climb & high deck around t ≈ 0.95 (y ≈ 8.2m)
 * - Fast downhill plunge & valley drop into Neon Tunnel at t ∈ [2.35, 3.35] (y ≈ -1.6m)
 * - Jump ramp crests around t ≈ 1.85 and t ≈ 4.35
 * - Rolling alpine bends on the back stretch
 */
export function computeTrackElevation(t: number, trackIndex = 0): number {
  const a = ((t % TAU) + TAU) % TAU;
  if (trackIndex === 1) {
    // Sunset / Canyon loop variant
    const skyBridge = 9.0 * smoothBell(a, 1.05, 0.78);
    const tunnelDip = -2.2 * smoothBell(a, 2.9, 0.72);
    const jumpHill = 4.6 * smoothBell(a, 4.45, 0.52);
    const ridge = 2.0 * Math.sin(a * 2 + 0.35) * (1 - smoothBell(a, 0, 0.35));
    return Math.max(-2.6, skyBridge + tunnelDip + jumpHill + ridge);
  }
  const skyBridge = 8.4 * smoothBell(a, 0.95, 0.74);
  const rampA = 3.2 * smoothBell(a, 1.85, 0.36);
  const tunnelDip = -1.7 * smoothBell(a, 2.85, 0.68);
  const rampB = 3.6 * smoothBell(a, 4.35, 0.44);
  const canyonHill = 2.6 * smoothBell(a, 5.25, 0.62);
  // Subtle harmonic blend vanishes cleanly around start/finish t=0
  const wave = 0.55 * (1 - Math.cos(a * 2)) * Math.sin(a);
  return Math.max(-2.1, skyBridge + rampA + tunnelDip + rampB + canyonHill + wave);
}

export function computeTrackSlopePitch(dy: number, stepArc: number): number {
  const raw = Math.atan2(dy, Math.max(0.05, stepArc));
  return Math.max(-0.48, Math.min(0.48, raw));
}

export function computeAiTargetSpeed(
  curvature: number,
  baseSpeed: number,
  boostRemaining: number
): number {
  const absCurve = Math.abs(curvature);
  const cornerBrake = Math.max(0.54, 1 - absCurve * 0.42);
  const boostMult = boostRemaining > 0 ? 1.24 : 1.0;
  return baseSpeed * cornerBrake * boostMult;
}

export function computeAiAvoidanceSteer(
  laneOffset: number,
  hazardsAhead: TrackHazardAhead[],
  trackHalfWidth = 5.4
): number {
  const safeHalf = Math.max(2.0, trackHalfWidth - 1.15);
  let targetLane = laneOffset;

  if (Math.abs(laneOffset) > safeHalf) {
    targetLane = Math.sign(laneOffset) * safeHalf * 0.75;
  }

  let closestThreat: TrackHazardAhead | null = null;
  for (let i = 0; i < hazardsAhead.length; i++) {
    const h = hazardsAhead[i];
    if (h.distAlong < -1 || h.distAlong > 24) continue;
    if (Math.abs(targetLane - h.laneOffset) < h.halfWidth + 1.1) {
      if (!closestThreat || h.distAlong < closestThreat.distAlong) {
        closestThreat = h;
      }
    }
  }

  if (closestThreat) {
    const leftChoice = Math.max(-safeHalf, closestThreat.laneOffset - closestThreat.halfWidth - 1.55);
    const rightChoice = Math.min(safeHalf, closestThreat.laneOffset + closestThreat.halfWidth + 1.55);
    const leftClear = Math.abs(leftChoice - closestThreat.laneOffset) >= closestThreat.halfWidth + 0.9;
    const rightClear = Math.abs(rightChoice - closestThreat.laneOffset) >= closestThreat.halfWidth + 0.9;

    if (leftClear && rightClear) {
      targetLane =
        Math.abs(laneOffset - leftChoice) <= Math.abs(laneOffset - rightChoice)
          ? leftChoice
          : rightChoice;
    } else if (leftClear) {
      targetLane = leftChoice;
    } else if (rightClear) {
      targetLane = rightChoice;
    }
  }

  return Math.max(-1, Math.min(1, (targetLane - laneOffset) * 0.45));
}

/**
 * Generates a flowing Grand Prix circuit centerline with sweeping hairpins,
 * S-bends, and fast straights that smoothly closes at t = 0..2π without self-intersection.
 */
export function computeTrackXZ(
  t: number,
  A: number,
  B: number,
  e: number,
  k: number
): [number, number] {
  const r =
    1 +
    0.16 * Math.cos(2 * t) -
    0.11 * Math.sin(3 * t) +
    0.05 * Math.cos(4 * t) +
    e * Math.cos(k * t);
  const x = A * r * Math.cos(t) + 11 * Math.sin(2 * t);
  const z = B * r * Math.sin(t) - 8 * Math.cos(3 * t);
  return [x, z];
}

export interface BarrierSlideResult {
  hit: boolean;
  clampedLane: number;
  newHeading: number;
  speedFactor: number;
}

/**
 * Clamps an off-line kart smoothly against the outer/inner crash guardrail,
 * deflecting heading back toward track tangent instead of dropping off the road.
 */
export function clampKartToBarrier(
  lane: number,
  heading: number,
  trackHeading: number,
  maxSafeLane: number
): BarrierSlideResult {
  if (Math.abs(lane) <= maxSafeLane) {
    return { hit: false, clampedLane: lane, newHeading: heading, speedFactor: 1 };
  }
  const clampedLane = Math.sign(lane) * maxSafeLane;
  let diff = (heading - trackHeading) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  const nextDiff = diff * 0.35 - Math.sign(lane) * 0.08;
  return {
    hit: true,
    clampedLane,
    newHeading: trackHeading + nextDiff,
    speedFactor: 0.93,
  };
}

