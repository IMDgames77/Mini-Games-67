import test from 'node:test';
import assert from 'node:assert/strict';
import { clampBallInGoalCage, computeCrowdMatchDynamics, pickWinnerCelebration } from './soccerNet';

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
