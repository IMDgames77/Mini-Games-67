import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aimCurveToPower,
  applyAxisDeadzone,
  applyRadialDeadzone,
  classifyGamepadBrand,
  createEmptyGamepadState,
  findSpatialFocusTarget,
  getConnectedGamepadsList,
  normalizeGamepadSnapshot,
  pickBestGamepad,
  pickPlayerGamepads,
  readDpadDirection,
  readMenuDirection,
  readTriggerValue,
  stepMenuRepeat,
  type MenuRepeatState,
} from './gamepad.ts';

test('classifyGamepadBrand identifies Xbox, PlayStation, Nintendo, and generic pads cleanly', () => {
  assert.equal(classifyGamepadBrand('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)').brand, 'xbox');
  assert.equal(classifyGamepadBrand('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)').brand, 'playstation');
  assert.equal(classifyGamepadBrand('Nintendo Switch Pro Controller').brand, 'nintendo');
  const generic = classifyGamepadBrand('8BitDo Ultimate Bluetooth');
  assert.equal(generic.brand, 'generic');
  assert.ok(generic.name.includes('8BitDo'));
});

test('applyRadialDeadzone and applyAxisDeadzone eliminate drift and preserve smooth analog range', () => {
  assert.deepEqual(applyRadialDeadzone(0.08, -0.09, 0.14), { x: 0, y: 0, magnitude: 0 });
  assert.equal(applyAxisDeadzone(0.1, 0.14), 0);

  const micro = applyRadialDeadzone(0.25, 0, 0.14, 0.96, 1.5);
  assert.ok(micro.x > 0 && micro.x < 0.25, 'small tilt should map to gentle micro-input');

  const diag = applyRadialDeadzone(1, 1, 0.14, 0.96, 1.45);
  assert.ok(Math.hypot(diag.x, diag.y) <= 1.0001, 'diagonal stick input must be radially clamped to <= 1');
  assert.ok(Math.abs(diag.x - diag.y) < 1e-6);
});

test('readTriggerValue and normalizeGamepadSnapshot support standard and fallback pads', () => {
  assert.equal(readTriggerValue({ pressed: false, value: 0.03 }), 0);
  assert.ok(readTriggerValue({ pressed: true, value: 0.54 }) > 0.45);

  const fakePad = {
    id: 'Xbox 360 Controller (STANDARD GAMEPAD)',
    mapping: 'standard' as GamepadMappingType,
    connected: true,
    axes: [0.65, -0.4, -0.8, 0.25],
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: i === 0 || i === 9 || i === 15,
      value: i === 7 ? 0.85 : i === 0 || i === 9 || i === 15 ? 1 : 0,
      touched: false,
    })),
  };

  const snap = normalizeGamepadSnapshot(fakePad);
  assert.equal(snap.connected, true);
  assert.equal(snap.brand, 'xbox');
  assert.ok(snap.lx > 0.45 && snap.ly < -0.2);
  assert.ok(snap.rx < -0.5 && snap.ry > 0.05);
  assert.ok(snap.rt > 0.75);
  assert.equal(snap.buttons.south, true);
  assert.equal(snap.buttons.start, true);
  assert.equal(snap.buttons.dRight, true);
  assert.equal(snap.buttons.rt, true);

  assert.equal(readMenuDirection(snap), 'right');
});

test('readDpadDirection ignores Left Stick deflection so showcase 3D stick control does not hijack UI focus', () => {
  const snap = createEmptyGamepadState();
  snap.connected = true;
  snap.lx = 0.95;
  snap.ly = -0.9;
  assert.equal(readMenuDirection(snap), 'up');
  assert.equal(readDpadDirection(snap), null);

  snap.buttons.dLeft = true;
  assert.equal(readDpadDirection(snap), 'left');
});

test('pickBestGamepad prefers standard mapped connected gamepad over unmapped devices', () => {
  const unmapped = { connected: true, mapping: '' as GamepadMappingType, id: 'Generic' } as Gamepad;
  const standard = { connected: true, mapping: 'standard' as GamepadMappingType, id: 'DualSense' } as Gamepad;
  assert.equal(pickBestGamepad([null, unmapped, standard]), standard);
});

test('findSpatialFocusTarget navigates 2D grids and rows accurately', () => {
  const candidates = [
    { id: 'card-0', rect: { left: 100, top: 400, right: 260, bottom: 480, width: 160, height: 80 } },
    { id: 'card-1', rect: { left: 280, top: 400, right: 440, bottom: 480, width: 160, height: 80 } },
    { id: 'card-2', rect: { left: 460, top: 400, right: 620, bottom: 480, width: 160, height: 80 } },
    { id: 'play', rect: { left: 660, top: 400, right: 820, bottom: 480, width: 160, height: 80 } },
    { id: 'arena-night', rect: { left: 290, top: 340, right: 370, bottom: 375, width: 80, height: 35 } },
  ];

  assert.equal(findSpatialFocusTarget(candidates[0].rect, candidates, 'right'), 'card-1');
  assert.equal(findSpatialFocusTarget(candidates[2].rect, candidates, 'right'), 'play');
  assert.equal(findSpatialFocusTarget(candidates[3].rect, candidates, 'left'), 'card-2');
  assert.equal(findSpatialFocusTarget(candidates[1].rect, candidates, 'up'), 'arena-night');
  assert.equal(findSpatialFocusTarget(candidates[4].rect, candidates, 'down'), 'card-1');
});

test('stepMenuRepeat fires immediately on press, waits initialDelay, then repeats smoothly', () => {
  let state: MenuRepeatState = { dir: null, holdTime: 0, repeatAccum: 0 };
  let res = stepMenuRepeat(state, 'down', 0.016, 0.32, 0.1);
  assert.equal(res.triggerDir, 'down');
  state = res.state;

  // Within initial delay -> no repeat yet
  res = stepMenuRepeat(state, 'down', 0.2, 0.32, 0.1);
  assert.equal(res.triggerDir, null);
  state = res.state;

  // Crosses initial delay (0.2 + 0.15 = 0.35 >= 0.32), repeatAccum = 0.15 >= 0.1 -> triggers repeat
  res = stepMenuRepeat(state, 'down', 0.15, 0.32, 0.1);
  assert.equal(res.triggerDir, 'down');
  state = res.state;

  // Release resets
  res = stepMenuRepeat(state, null, 0.016, 0.32, 0.1);
  assert.equal(res.triggerDir, null);
  assert.equal(res.state.dir, null);
});

test('pickPlayerGamepads detects 2 controllers for local 2P and honors aim curves', () => {
  const padA = { connected: true, index: 0, mapping: 'standard' as GamepadMappingType, id: 'Xbox' } as Gamepad;
  const padB = { connected: true, index: 1, mapping: 'standard' as GamepadMappingType, id: 'DualSense' } as Gamepad;
  const list = getConnectedGamepadsList([null, padA, padB]);
  assert.equal(list.length, 2);

  const [p1, p2] = pickPlayerGamepads([padA, padB]);
  assert.equal(p1, padA);
  assert.equal(p2, padB);

  assert.equal(aimCurveToPower('linear'), 1.0);
  assert.ok(aimCurveToPower('smooth') > aimCurveToPower('snappy'));
});

