export type GamepadBrand = 'xbox' | 'playstation' | 'nintendo' | 'generic';

export type NavDir = 'up' | 'down' | 'left' | 'right';
export type AimCurvePreset = 'linear' | 'smooth' | 'snappy';

export function aimCurveToPower(curve: AimCurvePreset): number {
  if (curve === 'linear') return 1.0;
  if (curve === 'snappy') return 0.78;
  return 1.45;
}

export interface GamepadDeviceInfo {
  connected: boolean;
  index: number;
  name: string;
  rawId: string;
  brand: GamepadBrand;
  standard: boolean;
}

export interface NormalizedGamepadState {
  connected: boolean;
  index: number;
  brand: GamepadBrand;
  name: string;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lt: number;
  rt: number;
  buttons: {
    south: boolean; // A / Cross / B (confirm / jump / drift)
    east: boolean; // B / Circle / A (back / kick / shoot / nitro)
    west: boolean; // X / Square / Y (lob / reload / bomb)
    north: boolean; // Y / Triangle / X (super / next weapon / horn)
    lb: boolean; // L1 / LB (dash / prev weapon / prev tab)
    rb: boolean; // R1 / RB (dash / next weapon / next tab)
    lt: boolean; // L2 / LT digital threshold
    rt: boolean; // R2 / RT digital threshold
    back: boolean; // Select / Share / Minus (emote / map)
    start: boolean; // Start / Options / Plus (pause)
    l3: boolean;
    r3: boolean;
    dUp: boolean;
    dDown: boolean;
    dLeft: boolean;
    dRight: boolean;
  };
}

export interface MenuRepeatState {
  dir: NavDir | null;
  holdTime: number;
  repeatAccum: number;
}

export interface SpatialRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SpatialCandidate<T = string> {
  id: T;
  rect: SpatialRect;
}

export function clampAxis(v: number, min = -1, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

export function classifyGamepadBrand(id: string): { brand: GamepadBrand; name: string } {
  const s = (id || '').toLowerCase();
  if (/xbox|xinput|microsoft|045e/.test(s)) {
    return { brand: 'xbox', name: 'يد تحكم Xbox' };
  }
  if (/playstation|dualsense|dualshock|wireless controller|sony|054c/.test(s)) {
    return { brand: 'playstation', name: 'يد تحكم PlayStation' };
  }
  if (/nintendo|switch|pro controller|joy-con|057e/.test(s)) {
    return { brand: 'nintendo', name: 'يد تحكم Nintendo' };
  }
  const cleaned = (id || '')
    .replace(/\(.*?vendor:.*?\)/gi, '')
    .replace(/standard gamepad/gi, '')
    .trim();
  return {
    brand: 'generic',
    name: cleaned ? `يد تحكم (${cleaned.slice(0, 22)})` : 'يد تحكم',
  };
}

export function applyAxisDeadzone(
  raw: number,
  innerDeadzone = 0.14,
  outerThreshold = 0.96,
  curvePower = 1.45
): number {
  const abs = Math.abs(raw);
  if (!Number.isFinite(raw) || abs <= innerDeadzone) return 0;
  const span = Math.max(0.05, outerThreshold - innerDeadzone);
  const norm = Math.min(1, (abs - innerDeadzone) / span);
  const curved = Math.pow(norm, curvePower);
  return raw < 0 ? -curved : curved;
}

export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  innerDeadzone = 0.14,
  outerThreshold = 0.96,
  curvePower = 1.45
): { x: number; y: number; magnitude: number } {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(x, y);
  if (mag <= innerDeadzone || mag === 0) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const span = Math.max(0.05, outerThreshold - innerDeadzone);
  const norm = Math.min(1, (mag - innerDeadzone) / span);
  const curved = Math.pow(norm, curvePower);
  return {
    x: (x / mag) * curved,
    y: (y / mag) * curved,
    magnitude: curved,
  };
}

export function readTriggerValue(
  btn: { pressed?: boolean; value?: number } | undefined,
  deadzone = 0.08
): number {
  if (!btn) return 0;
  const raw = typeof btn.value === 'number' && Number.isFinite(btn.value) ? btn.value : btn.pressed ? 1 : 0;
  if (raw <= deadzone) return 0;
  return clampAxis((raw - deadzone) / Math.max(0.1, 1 - deadzone), 0, 1);
}

function isBtnPressed(btn: { pressed?: boolean; value?: number } | undefined, threshold = 0.45): boolean {
  if (!btn) return false;
  if (typeof btn.value === 'number' && Number.isFinite(btn.value)) {
    return Boolean(btn.pressed || btn.value >= threshold);
  }
  return Boolean(btn.pressed);
}

export function getConnectedGamepadsList(
  pads: ArrayLike<Gamepad | null | undefined> | null | undefined
): Gamepad[] {
  if (!pads) return [];
  const standard: Gamepad[] = [];
  const other: Gamepad[] = [];
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    if (p.mapping === 'standard') standard.push(p);
    else other.push(p);
  }
  return [...standard, ...other];
}

export function pickPlayerGamepads(
  pads: ArrayLike<Gamepad | null | undefined> | null | undefined
): [Gamepad | null, Gamepad | null] {
  const list = getConnectedGamepadsList(pads);
  return [list[0] ?? null, list[1] ?? null];
}

export function triggerGamepadRumble(
  padIndex: number | null | undefined,
  strongMagnitude = 0.55,
  weakMagnitude = 0.35,
  durationMs = 110
): void {
  if (padIndex === null || padIndex === undefined || padIndex < 0) return;
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  try {
    const pads = navigator.getGamepads();
    const pad = pads[padIndex];
    const actuator = (pad as unknown as {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          params: { startDelay: number; duration: number; weakMagnitude: number; strongMagnitude: number }
        ) => Promise<unknown>;
      };
    } | null)?.vibrationActuator;
    if (actuator?.playEffect) {
      void actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(25, Math.min(450, Math.round(durationMs))),
          weakMagnitude: clampAxis(weakMagnitude, 0, 1),
          strongMagnitude: clampAxis(strongMagnitude, 0, 1),
        })
        .catch(() => {});
    }
  } catch {
    // Ignore unsupported vibration controllers
  }
}

export function pickBestGamepad(pads: ArrayLike<Gamepad | null | undefined> | null | undefined): Gamepad | null {
  if (!pads) return null;
  let fallback: Gamepad | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    if (p.mapping === 'standard') return p;
    if (!fallback) fallback = p;
  }
  return fallback;
}

export function createEmptyGamepadState(): NormalizedGamepadState {
  return {
    connected: false,
    index: -1,
    brand: 'generic',
    name: '',
    lx: 0,
    ly: 0,
    rx: 0,
    ry: 0,
    lt: 0,
    rt: 0,
    buttons: {
      south: false,
      east: false,
      west: false,
      north: false,
      lb: false,
      rb: false,
      lt: false,
      rt: false,
      back: false,
      start: false,
      l3: false,
      r3: false,
      dUp: false,
      dDown: false,
      dLeft: false,
      dRight: false,
    },
  };
}

export function normalizeGamepadSnapshot(
  pad: (Pick<Gamepad, 'id' | 'mapping' | 'axes' | 'buttons' | 'connected'> & { index?: number }) | null,
  deadzone = 0.14,
  curvePower = 1.45
): NormalizedGamepadState {
  if (!pad || !pad.connected) return createEmptyGamepadState();

  const { brand, name } = classifyGamepadBrand(pad.id || '');
  const axes = pad.axes || [];
  const btns = pad.buttons || [];
  const isStandard = pad.mapping === 'standard';
  const safeDz = clampAxis(deadzone, 0.04, 0.35);

  const left = applyRadialDeadzone(axes[0] ?? 0, axes[1] ?? 0, safeDz, 0.96, Math.min(1.45, curvePower));
  const rawRx = axes[2] ?? 0;
  // Some generic Android/HID controllers map right Y on axes[5] when axes[3] is zero/unused
  const rawRy = isStandard ? (axes[3] ?? 0) : (Math.abs(axes[3] ?? 0) > 0.02 || axes.length <= 5 ? (axes[3] ?? 0) : (axes[5] ?? 0));
  const right = applyRadialDeadzone(rawRx, rawRy, Math.max(0.05, safeDz * 0.95), 0.96, curvePower);

  const lt = readTriggerValue(btns[6], 0.08);
  const rt = readTriggerValue(btns[7], 0.08);

  // Support Android/generic HID hat-switch D-Pad on axes[9] if standard D-Pad buttons aren't active
  let dUp = isBtnPressed(btns[12]);
  let dDown = isBtnPressed(btns[13]);
  let dLeft = isBtnPressed(btns[14]);
  let dRight = isBtnPressed(btns[15]);
  if (!dUp && !dDown && !dLeft && !dRight && !isStandard && typeof axes[9] === 'number' && Math.abs(axes[9]) <= 1.05) {
    const hat = axes[9];
    // Standard USB HID hat mapped to [-1, 1] by Chromium
    if (hat < -0.8) dUp = true;
    else if (hat > -0.8 && hat < -0.4) { dUp = true; dRight = true; }
    else if (hat >= -0.4 && hat < -0.15) dRight = true;
    else if (hat >= -0.15 && hat < 0.15) { dDown = true; dRight = true; }
    else if (hat >= 0.15 && hat < 0.45) dDown = true;
    else if (hat >= 0.45 && hat < 0.72) { dDown = true; dLeft = true; }
    else if (hat >= 0.72 && hat < 0.92) dLeft = true;
    else if (hat >= 0.92 && hat <= 1.05) { dUp = true; dLeft = true; }
  }

  return {
    connected: true,
    index: typeof pad.index === 'number' ? pad.index : 0,
    brand,
    name,
    lx: left.x,
    ly: left.y,
    rx: right.x,
    ry: right.y,
    lt,
    rt,
    buttons: {
      south: isBtnPressed(btns[0]),
      east: isBtnPressed(btns[1]),
      west: isBtnPressed(btns[2]),
      north: isBtnPressed(btns[3]),
      lb: isBtnPressed(btns[4]),
      rb: isBtnPressed(btns[5]),
      lt: lt >= 0.28 || isBtnPressed(btns[6]),
      rt: rt >= 0.28 || isBtnPressed(btns[7]),
      back: isBtnPressed(btns[8]),
      start: isBtnPressed(btns[9]),
      l3: isBtnPressed(btns[10]),
      r3: isBtnPressed(btns[11]),
      dUp,
      dDown,
      dLeft,
      dRight,
    },
  };
}

export function readMenuDirection(snap: NormalizedGamepadState, stickThreshold = 0.52): NavDir | null {
  if (snap.buttons.dUp || snap.ly < -stickThreshold) return 'up';
  if (snap.buttons.dDown || snap.ly > stickThreshold) return 'down';
  if (snap.buttons.dLeft || snap.lx < -stickThreshold) return 'left';
  if (snap.buttons.dRight || snap.lx > stickThreshold) return 'right';
  return null;
}

export function readDpadDirection(snap: NormalizedGamepadState): NavDir | null {
  if (snap.buttons.dUp) return 'up';
  if (snap.buttons.dDown) return 'down';
  if (snap.buttons.dLeft) return 'left';
  if (snap.buttons.dRight) return 'right';
  return null;
}

export function stepMenuRepeat(
  state: MenuRepeatState,
  activeDir: NavDir | null,
  dt: number,
  initialDelay = 0.32,
  repeatInterval = 0.105
): { state: MenuRepeatState; triggerDir: NavDir | null } {
  if (!activeDir) {
    return {
      state: { dir: null, holdTime: 0, repeatAccum: 0 },
      triggerDir: null,
    };
  }
  if (activeDir !== state.dir) {
    return {
      state: { dir: activeDir, holdTime: 0, repeatAccum: 0 },
      triggerDir: activeDir,
    };
  }
  const holdTime = state.holdTime + dt;
  if (holdTime < initialDelay) {
    return {
      state: { dir: activeDir, holdTime, repeatAccum: 0 },
      triggerDir: null,
    };
  }
  const repeatAccum = state.repeatAccum + dt;
  if (repeatAccum >= repeatInterval) {
    return {
      state: { dir: activeDir, holdTime, repeatAccum: repeatAccum - repeatInterval },
      triggerDir: activeDir,
    };
  }
  return {
    state: { dir: activeDir, holdTime, repeatAccum },
    triggerDir: null,
  };
}

export function findSpatialFocusTarget<T>(
  currentRect: SpatialRect,
  candidates: Array<SpatialCandidate<T>>,
  dir: NavDir
): T | null {
  const curCx = currentRect.left + currentRect.width / 2;
  const curCy = currentRect.top + currentRect.height / 2;

  let bestId: T | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const r = c.rect;
    if (r.width <= 0 || r.height <= 0) continue;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = cx - curCx;
    const dy = cy - curCy;

    let primary = 0;
    let ortho = 0;
    let alignedOverlap = false;

    if (dir === 'left') {
      if (dx >= -4) continue;
      primary = -dx;
      ortho = Math.abs(dy);
      alignedOverlap = r.bottom >= currentRect.top + 4 && r.top <= currentRect.bottom - 4;
    } else if (dir === 'right') {
      if (dx <= 4) continue;
      primary = dx;
      ortho = Math.abs(dy);
      alignedOverlap = r.bottom >= currentRect.top + 4 && r.top <= currentRect.bottom - 4;
    } else if (dir === 'up') {
      if (dy >= -4) continue;
      primary = -dy;
      ortho = Math.abs(dx);
      alignedOverlap = r.right >= currentRect.left + 4 && r.left <= currentRect.right - 4;
    } else {
      if (dy <= 4) continue;
      primary = dy;
      ortho = Math.abs(dx);
      alignedOverlap = r.right >= currentRect.left + 4 && r.left <= currentRect.right - 4;
    }

    // Prefer controls that overlap the perpendicular corridor, then nearest weighted distance
    const penaltyWeight = alignedOverlap ? 1.35 : 2.35;
    const score = primary + ortho * penaltyWeight + (alignedOverlap ? 0 : 120);
    if (score < bestScore) {
      bestScore = score;
      bestId = c.id;
    }
  }

  return bestId;
}
