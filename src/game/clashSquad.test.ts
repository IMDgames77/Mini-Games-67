import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySafeZoneDamage,
  canReviveTeammate,
  computeSafeZoneRadius,
  createInitialClashMatch,
  CS_ARMOR_COST,
  CS_ARMOR_GAIN,
  CS_LOSS_REWARD,
  CS_START_CASH,
  CS_WIN_REWARD,
  CS_WIN_ROUNDS,
  CS_ZONE_MIN_RADIUS,
  CS_ZONE_START_RADIUS,
  CS_ZONE_START_REMAINING,
  purchaseClashItem,
  resolveClashRoundEnd,
} from './clashSquad.ts';

test('Clash Squad buy phase economy enforces cash, phase lock, and survivor gear carryover', () => {
  const m0 = createInitialClashMatch();
  assert.equal(m0.round, 1);
  assert.equal(m0.phase, 'BUY');
  assert.equal(m0.cash, CS_START_CASH);

  // Too expensive on round 1 ($500 cash, MP5 is $650)
  const failMp5 = purchaseClashItem(m0, 'mp5');
  assert.equal(failMp5.ok, false);
  assert.equal(failMp5.reason, 'insufficient_cash');

  // Armor ($400) succeeds -> $100 left, +60 armor
  const buyArmor = purchaseClashItem(m0, 'armor');
  assert.equal(buyArmor.ok, true);
  assert.equal(buyArmor.state.cash, 100);
  assert.equal(buyArmor.state.armor, CS_ARMOR_GAIN);

  // Buying blocked during COMBAT phase
  const combatBlocked = purchaseClashItem({ ...buyArmor.state, phase: 'COMBAT' }, 'g18');
  assert.equal(combatBlocked.ok, false);
  assert.equal(combatBlocked.reason, 'not_buy_phase');

  // Win round while alive -> keeps gear + gets +$1500
  const round1End = resolveClashRoundEnd(buyArmor.state, 'blue', true);
  assert.equal(round1End.matchOver, false);
  assert.equal(round1End.state.round, 2);
  assert.equal(round1End.state.blueRounds, 1);
  assert.equal(round1End.state.cash, 100 + CS_WIN_REWARD);
  assert.equal(round1End.state.armor, CS_ARMOR_GAIN);

  // Lose round and die -> gets +$1000, weapon/armor reset
  const richBuy = purchaseClashItem(round1End.state, 'scar');
  assert.equal(richBuy.ok, true);
  const round2Loss = resolveClashRoundEnd(richBuy.state, 'red', false);
  assert.equal(round2Loss.state.redRounds, 1);
  assert.equal(round2Loss.state.primaryWepIdx, 0);
  assert.equal(round2Loss.state.armor, 0);
  assert.equal(round2Loss.cashAwarded, CS_LOSS_REWARD);
});

test('Clash Squad match ends at 4 round wins (Best of 7)', () => {
  let state = createInitialClashMatch();
  for (let i = 0; i < CS_WIN_ROUNDS - 1; i++) {
    const res = resolveClashRoundEnd(state, 'blue', true);
    assert.equal(res.matchOver, false);
    state = res.state;
  }
  const finalRes = resolveClashRoundEnd(state, 'blue', true);
  assert.equal(finalRes.matchOver, true);
  assert.equal(finalRes.matchWinner, 'blue');
  assert.equal(finalRes.state.blueRounds, CS_WIN_ROUNDS);
  assert.equal(CS_ARMOR_COST, 400);
});

test('Shrinking zone starts shrinking after 50% round time and applies DPS outside radius', () => {
  assert.equal(computeSafeZoneRadius(70), CS_ZONE_START_RADIUS);
  assert.equal(computeSafeZoneRadius(CS_ZONE_START_REMAINING), CS_ZONE_START_RADIUS);

  const mid = computeSafeZoneRadius(CS_ZONE_START_REMAINING * 0.5);
  assert.ok(mid < CS_ZONE_START_RADIUS && mid > CS_ZONE_MIN_RADIUS);
  assert.equal(computeSafeZoneRadius(0), CS_ZONE_MIN_RADIUS);

  const inside = applySafeZoneDamage(100, 10, 20, 1);
  assert.equal(inside.outsideZone, false);
  assert.equal(inside.hp, 100);

  const outside = applySafeZoneDamage(100, 25, 20, 1, 8);
  assert.equal(outside.outsideZone, true);
  assert.equal(outside.hp, 92);
});

test('canReviveTeammate allows standing teammate within range and rejects enemies or downed revivers', () => {
  assert.equal(
    canReviveTeammate(
      { x: 0, z: 0, hp: 90, knocked: false, team: 'blue' },
      { x: 2.0, z: 0, knocked: true, alive: true, team: 'blue' }
    ),
    true
  );
  assert.equal(
    canReviveTeammate(
      { x: 0, z: 0, hp: 90, knocked: false, team: 'blue' },
      { x: 2.0, z: 0, knocked: true, alive: true, team: 'red' }
    ),
    false
  );
  assert.equal(
    canReviveTeammate(
      { x: 0, z: 0, hp: 20, knocked: true, team: 'blue' },
      { x: 1.0, z: 0, knocked: true, alive: true, team: 'blue' }
    ),
    false
  );
});
