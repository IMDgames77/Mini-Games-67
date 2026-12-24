import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampKartToBarrier,
  computeAiAvoidanceSteer,
  computeAiTargetSpeed,
  computeTrackElevation,
  computeTrackSlopePitch,
  computeTrackXZ,
} from './trackMath.ts';
import {
  ClockOffsetTracker,
  SnapshotBuffer,
  computeGoalAnthemEnvelope,
  extrapolateBallWithBounds,
  packSoccerFlags,
  reconcileAxisValue,
  stepPredictedPlayerState,
  unpackSoccerFlags,
} from './soccerNet.ts';

test('computeTrackElevation produces continuous periodic multi-elevation bridges and tunnels', () => {
  const y0 = computeTrackElevation(0, 0);
  const yEnd = computeTrackElevation(Math.PI * 2, 0);
  assert.ok(Math.abs(y0 - yEnd) < 1e-5, 'elevation must seamlessly wrap around t=0..2π');

  const yBridge = computeTrackElevation(0.95, 0);
  const yTunnel = computeTrackElevation(2.85, 0);
  assert.ok(yBridge > 7.0, `sky bridge must elevate smoothly > 7m, got ${yBridge}`);
  assert.ok(yTunnel < -0.5, `tunnel dip must drop cleanly below ground, got ${yTunnel}`);

  const pitchUp = computeTrackSlopePitch(1.8, 3.0);
  const pitchDown = computeTrackSlopePitch(-1.8, 3.0);
  assert.ok(pitchUp > 0.3 && pitchDown < -0.3);
});

test('AI racing helpers brake before tight corners and steer around obstacles ahead', () => {
  const straightSpeed = computeAiTargetSpeed(0.05, 50, 0);
  const cornerSpeed = computeAiTargetSpeed(0.95, 50, 0);
  const turboSpeed = computeAiTargetSpeed(0.1, 50, 1.5);
  assert.ok(straightSpeed > cornerSpeed, 'AI must decelerate in tight corners');
  assert.ok(turboSpeed > straightSpeed, 'boost must increase AI target speed');

  const steerRight = computeAiAvoidanceSteer(0, [{ laneOffset: 0.2, halfWidth: 1.5, distAlong: 10 }], 5.4);
  assert.ok(steerRight < -0.2 || steerRight > 0.2, `AI must steer clear of hazard in lane, got ${steerRight}`);
});

test('SnapshotBuffer interpolates smooth online state at renderDelayMs and caps dead-reckoning', () => {
  const buf = new SnapshotBuffer<{ t: number; bx: number; by: number }>(8);
  buf.push({ t: 1000, bx: 0, by: 1 });
  buf.push({ t: 1020, bx: 2, by: 3 });
  buf.push({ t: 1040, bx: 4, by: 5 });

  // Target render time = 1052 - 42 = 1010 -> halfway between 1000 and 1020
  const mid = buf.sample(1052, 42, 0.09);
  assert.ok(mid);
  assert.equal(mid.prev.t, 1000);
  assert.equal(mid.next.t, 1020);
  assert.ok(Math.abs(mid.alpha - 0.5) < 1e-6);
  assert.equal(mid.extrapSec, 0);

  // Far future sample caps extrapSec at 0.09s
  const future = buf.sample(1400, 42, 0.09);
  assert.ok(future);
  assert.equal(future.next.t, 1040);
  assert.equal(future.extrapSec, 0.09);
});

test('Grand Prix circuit curve closes seamlessly without overlapping and guardrails deflect off-track karts', () => {
  const configs = [
    { A: 102, B: 74, e: 0, k: 3 },
    { A: 108, B: 78, e: 0.1, k: 3 },
    { A: 112, B: 76, e: 0.12, k: 2 },
    { A: 104, B: 76, e: 0.08, k: 4 },
  ];
  for (const c of configs) {
    const p0 = computeTrackXZ(0, c.A, c.B, c.e, c.k);
    const pEnd = computeTrackXZ(Math.PI * 2, c.A, c.B, c.e, c.k);
    assert.ok(Math.hypot(p0[0] - pEnd[0], p0[1] - pEnd[1]) < 1e-4, 'GP track must close cleanly at 2π');

    const N = 180;
    const pts = Array.from({ length: N }, (_, i) =>
      computeTrackXZ((i / N) * Math.PI * 2, c.A, c.B, c.e, c.k)
    );
    let minNonAdj = Infinity;
    for (let i = 0; i < N; i++) {
      for (let j = i + 16; j < N; j++) {
        if (N - (j - i) < 16) continue;
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d < minNonAdj) minNonAdj = d;
      }
    }
    assert.ok(minNonAdj > 26, `track non-adjacent separation must exceed guardrail span, got ${minNonAdj}`);
  }

  const inside = clampKartToBarrier(4.0, 1.2, 1.2, 9.55);
  assert.equal(inside.hit, false);
  assert.equal(inside.clampedLane, 4.0);

  const outerHit = clampKartToBarrier(12.2, 0.4, 1.2, 9.55);
  assert.equal(outerHit.hit, true);
  assert.equal(outerHit.clampedLane, 9.55);
  assert.ok(outerHit.speedFactor < 1 && outerHit.speedFactor > 0.85);
});

test('Soccer online ClockOffsetTracker, flag bitpacking, guest prediction & reconciliation, and Goal Anthem envelope', () => {
  const clock = new ClockOffsetTracker();
  assert.equal(clock.hasSync(), false);
  clock.observe(5000, 1000);
  assert.equal(clock.hasSync(), true);
  assert.equal(Math.round(clock.toHostTime(1200)), 5200);
  clock.observe(5022, 1020);
  assert.ok(clock.recommendedDelayMs(true) >= 28 && clock.recommendedDelayMs(true) <= 75);
  assert.ok(clock.recommendedDelayMs(false) >= 78 && clock.recommendedDelayMs(false) <= 165);

  const packed = packSoccerFlags({ kick: 2, giant: true, ice: false, miniGoal: true, dash: true });
  const unpacked = unpackSoccerFlags(packed);
  assert.deepEqual(unpacked, { kick: 2, giant: true, ice: false, miniGoal: true, dash: true });
  assert.deepEqual(unpackSoccerFlags(0), { kick: 0, giant: false, ice: false, miniGoal: false, dash: false });

  const pred = stepPredictedPlayerState({
    x: 4,
    y: 0,
    vx: 0,
    vy: 0,
    inputX: -1,
    wantJump: true,
    isFrozen: false,
    isGiant: false,
    dt: 0.016,
    pitchHalfLength: 17.6,
  });
  assert.ok(pred.vx < 0 && pred.x < 4 && pred.y > 0.05 && pred.vy > 10);

  // Deadband suppresses micro-jitter; moderate drift blends smoothly; large teleport snaps
  assert.equal(reconcileAxisValue({ predicted: 5.0, authoritative: 5.015, dt: 0.016 }), 5.0);
  const blended = reconcileAxisValue({ predicted: 5.0, authoritative: 5.8, dt: 0.016 });
  assert.ok(blended > 5.0 && blended < 5.8);
  assert.equal(reconcileAxisValue({ predicted: 5.0, authoritative: 9.0, dt: 0.016 }), 9.0);

  const bouncedBall = extrapolateBallWithBounds({
    x: 16.7,
    y: 0.8,
    vx: 8,
    vy: -6,
    dt: 0.06,
    pitchHalfLength: 17.6,
  });
  assert.ok(bouncedBall.y >= 0.7);
  assert.ok(bouncedBall.vy >= 0);

  // Goal Anthem Envelope: 0 -> fast fade-in -> 1.0 beat sustain -> smooth quadratic fade-out to 0
  assert.equal(computeGoalAnthemEnvelope({ elapsedSec: 0 }), 0);
  const midFadeIn = computeGoalAnthemEnvelope({ elapsedSec: 0.04, fadeInSec: 0.08 });
  assert.ok(midFadeIn > 0.4 && midFadeIn < 0.6);
  assert.equal(computeGoalAnthemEnvelope({ elapsedSec: 1.2, holdEndSec: 2.65, totalSec: 3.85 }), 1);
  const tailFade = computeGoalAnthemEnvelope({ elapsedSec: 3.45, holdEndSec: 2.65, totalSec: 3.85 });
  assert.ok(tailFade > 0.05 && tailFade < 0.25);
  assert.equal(computeGoalAnthemEnvelope({ elapsedSec: 3.9, holdEndSec: 2.65, totalSec: 3.85 }), 0);
});

