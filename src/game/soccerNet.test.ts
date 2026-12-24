import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capFreezeTimer,
  clampBallInGoalCage,
  computeCrowdMatchDynamics,
  pickWinnerCelebration,
  resolveSoccerBannerPriority,
  SOCCER_MAX_FREEZE_SEC,
} from './soccerNet';

test('clampBallInGoalCage keeps right-side scored ball strictly inside back and roof net', () => {
  const res = clampBallInGoalCage({
    x: 24.5,
    y: 7.5,
    vx: 18,
    vy: 12,
    radius: 0.7,
    pitchHalfLength: 14,
    goalHeight: 4.5,
    goalDepth: 3.0,
    side: 1,
  });
  assert.equal(res.hitNet, true);
  assert.ok(res.x <= 14 + 3.0 - 0.14 - 0.7 + 1e-6);
  assert.ok(res.x >= 14 + 0.14 - 1e-6);
  assert.ok(res.y <= 4.5 - 0.14 - 0.7 + 1e-6);
  assert.ok(res.vx < 0);
  assert.ok(res.vy < 0);
});

test('clampBallInGoalCage releases slow ball stuck in upper back corner downward and inward', () => {
  const res = clampBallInGoalCage({
    x: 16.0,
    y: 3.5,
    vx: 0.1,
    vy: 0.1,
    radius: 0.7,
    pitchHalfLength: 14,
    goalHeight: 4.5,
    goalDepth: 3.0,
    side: 1,
  });
  assert.ok(res.vx <= -1.8, `expected inward vx <= -1.8, got ${res.vx}`);
  assert.ok(res.vy <= -2.4, `expected downward vy <= -2.4, got ${res.vy}`);
});

test('clampBallInGoalCage keeps left-side scored ball caught inside left net cage', () => {
  const res = clampBallInGoalCage({
    x: -19.2,
    y: 0.2,
    vx: -20,
    vy: -6,
    radius: 0.7,
    pitchHalfLength: 14,
    goalHeight: 4.5,
    goalDepth: 3.0,
    side: -1,
  });
  assert.equal(res.hitNet, true);
  assert.ok(res.x >= -(14 + 3.0 - 0.14 - 0.7) - 1e-6);
  assert.ok(res.y >= 0.7 - 1e-6);
  assert.ok(res.vx > 0);
  assert.ok(res.vy >= 0);
});

test('pickWinnerCelebration cycles deterministically across sui, yamal, and neymar', () => {
  assert.equal(pickWinnerCelebration(0), 'sui');
  assert.equal(pickWinnerCelebration(1), 'yamal');
  assert.equal(pickWinnerCelebration(2), 'neymar');
  assert.equal(pickWinnerCelebration(3), 'sui');
  assert.equal(pickWinnerCelebration(-5), 'neymar');
});

test('computeCrowdMatchDynamics escalates intensity near goal and in final seconds', () => {
  const calm = computeCrowdMatchDynamics({
    ballX: 0,
    ballSpeedX: 0,
    pitchHalfLength: 14,
    timeLeft: 45,
    goldenGoal: false,
    cheerTimer: 0,
    scoreDiff: 3,
  });
  const intense = computeCrowdMatchDynamics({
    ballX: 12.5,
    ballSpeedX: 18,
    pitchHalfLength: 14,
    timeLeft: 4,
    goldenGoal: false,
    cheerTimer: 0,
    scoreDiff: 0,
  });
  assert.ok(intense.intensity01 > calm.intensity01);
  assert.equal(intense.isHighDanger, true);
  assert.ok(intense.tempoMul > calm.tempoMul);
});

test('capFreezeTimer prevents infinite stacking and respects max duration', () => {
  assert.equal(capFreezeTimer(0, 2.0), 2.0);
  assert.equal(capFreezeTimer(1.8, 2.4), 2.4);
  assert.equal(capFreezeTimer(2.4, 2.4), 2.4);
  assert.equal(capFreezeTimer(1.5, 9.0), SOCCER_MAX_FREEZE_SEC);
  assert.equal(capFreezeTimer(Number.NaN, 1.2), 1.2);
  assert.equal(capFreezeTimer(2.1, -3.0), 2.1);
});

test('resolveSoccerBannerPriority enforces strict single-slot hierarchy', () => {
  assert.equal(
    resolveSoccerBannerPriority({
      hasWinnerCelebration: true,
      hasGoalCelebration: true,
      isFrozen: true,
      hasPowerLabel: true,
    }),
    'winner'
  );
  assert.equal(
    resolveSoccerBannerPriority({
      hasWinnerCelebration: false,
      hasGoalCelebration: true,
      isFrozen: true,
      hasPowerLabel: true,
    }),
    'goal'
  );
  assert.equal(
    resolveSoccerBannerPriority({
      hasWinnerCelebration: false,
      hasGoalCelebration: false,
      isFrozen: true,
      hasPowerLabel: true,
    }),
    'frozen'
  );
  assert.equal(
    resolveSoccerBannerPriority({
      hasWinnerCelebration: false,
      hasGoalCelebration: false,
      isFrozen: false,
      hasPowerLabel: true,
    }),
    'power'
  );
  assert.equal(
    resolveSoccerBannerPriority({
      hasWinnerCelebration: false,
      hasGoalCelebration: false,
      isFrozen: false,
      hasPowerLabel: false,
    }),
    'none'
  );
});

