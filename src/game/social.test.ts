import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeGraphicsLoad,
  DEFAULT_ADVANCED_GRAPHICS,
  formatNumericUid,
  getRankMetaForLevel,
  GRAPHICS_PRESETS,
  resolvePixelRatioForConfig,
  sanitizeAdvancedGraphics,
} from './profile';
import {
  DEFAULT_SOCIAL_PREFS,
  groupFriendsByStatus,
  INVITE_BLOCK_DURATION_MS,
  isSenderInviteMuted,
  muteSenderInvitesFor5Min,
  shouldPlaySquadEmote,
} from '../firebase/social';

test('formatNumericUid is deterministic, numeric, and 10 digits', () => {
  const a = formatNumericUid('user_abc_123');
  const b = formatNumericUid('user_abc_123');
  const c = formatNumericUid('user_xyz_789');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^[1-9]\d{9}$/);
});

test('computeGraphicsLoad orders low < medium < high < ultra and warns on extreme load', () => {
  const low = computeGraphicsLoad(GRAPHICS_PRESETS.low, true);
  const med = computeGraphicsLoad(GRAPHICS_PRESETS.medium, false);
  const high = computeGraphicsLoad(GRAPHICS_PRESETS.high, false);
  const ultra = computeGraphicsLoad(GRAPHICS_PRESETS.ultra, true);
  assert.ok(low.score01 < med.score01);
  assert.ok(med.score01 < high.score01);
  assert.ok(high.score01 < ultra.score01);
  assert.equal(ultra.level, 'extreme');
  assert.ok(Boolean(ultra.warning));
  assert.ok(Boolean(low.level === 'low'));
});

test('resolvePixelRatioForConfig always clamps DPR inside [1.0, 1.75]', () => {
  assert.equal(resolvePixelRatioForConfig(GRAPHICS_PRESETS.low, 3.0, true), 1.0);
  assert.equal(resolvePixelRatioForConfig(GRAPHICS_PRESETS.ultra, 3.0, false), 1.75);
  assert.equal(resolvePixelRatioForConfig(GRAPHICS_PRESETS.medium, 0.75, false), 1.0);
  const sane = sanitizeAdvancedGraphics({ fpsCap: 999 as 60, quality: 'bad' as 'medium' });
  assert.equal(sane.fpsCap, 60);
  assert.equal(sane.quality, DEFAULT_ADVANCED_GRAPHICS.quality);
});

test('getRankMetaForLevel scales badges with level', () => {
  assert.equal(getRankMetaForLevel(1).title, 'برونزي');
  assert.equal(getRankMetaForLevel(10).title, 'ذهبي');
  assert.equal(getRankMetaForLevel(45).title, 'أسطوري');
});

test('shouldPlaySquadEmote deduplicates repeated instanceId and timestamps', () => {
  const ev = { uid: 'u1', emoteIdx: 13, startedAtMs: 1000, instanceId: 'inst_1' };
  const first = shouldPlaySquadEmote(null, ev);
  assert.equal(first.shouldPlay, true);
  assert.equal(first.nextKey, 'id:inst_1');

  const dup = shouldPlaySquadEmote(first.nextKey, ev);
  assert.equal(dup.shouldPlay, false);
  assert.equal(dup.nextKey, 'id:inst_1');

  const next = shouldPlaySquadEmote(first.nextKey, { ...ev, instanceId: 'inst_2' });
  assert.equal(next.shouldPlay, true);
  assert.equal(next.nextKey, 'id:inst_2');

  assert.equal(shouldPlaySquadEmote('id:inst_2', null).shouldPlay, false);
});

test('muteSenderInvitesFor5Min enforces exact 5-minute cooldown window', () => {
  const now = 1_000_000;
  const muted = muteSenderInvitesFor5Min(DEFAULT_SOCIAL_PREFS, 'senderA', now);
  assert.equal(isSenderInviteMuted(muted, 'senderA', now + 1000), true);
  assert.equal(isSenderInviteMuted(muted, 'senderA', now + INVITE_BLOCK_DURATION_MS - 1), true);
  assert.equal(isSenderInviteMuted(muted, 'senderA', now + INVITE_BLOCK_DURATION_MS + 1), false);
  assert.equal(isSenderInviteMuted(muted, 'senderB', now + 1000), false);
});

test('groupFriendsByStatus cleanly separates online, inMatch, offline, and blocked', () => {
  const sample = [
    { uid: '1', displayName: 'A', sk: 0, hat: 0, xp: 100, status: 'online' as const },
    { uid: '2', displayName: 'B', sk: 1, hat: 0, xp: 200, status: 'in_match' as const },
    { uid: '3', displayName: 'C', sk: 2, hat: 0, xp: 50, status: 'offline' as const },
    { uid: '4', displayName: 'D', sk: 3, hat: 0, xp: 0, status: 'online' as const },
  ];
  const g = groupFriendsByStatus(sample, ['4']);
  assert.deepEqual(g.online.map((f) => f.uid), ['1']);
  assert.deepEqual(g.inMatch.map((f) => f.uid), ['2']);
  assert.deepEqual(g.offline.map((f) => f.uid), ['3']);
  assert.deepEqual(g.blocked.map((f) => f.uid), ['4']);
});
