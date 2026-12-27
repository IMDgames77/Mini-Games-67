import {
  normalizeGamepadSnapshot,
  pickBestGamepad,
  readMenuDirection,
  stepMenuRepeat,
  type GamepadDeviceInfo,
  type MenuRepeatState,
  type NavDir,
  type NormalizedGamepadState,
} from './gamepad';

export interface GamepadManagerCallbacks {
  onConnectionChange?: (info: GamepadDeviceInfo | null) => void;
  onFocusMove?: (dir: NavDir, state: NormalizedGamepadState) => void;
  onTabChange?: (delta: -1 | 1, state: NormalizedGamepadState) => void;
  onConfirm?: (state: NormalizedGamepadState) => void;
  onBack?: (state: NormalizedGamepadState) => void;
  onOptions?: (state: NormalizedGamepadState) => void;
  onTriangle?: (state: NormalizedGamepadState) => void;
}

export interface GamepadManagerOptions {
  deadzone?: number;
  initialRepeatDelaySec?: number;
  repeatIntervalSec?: number;
  debounceMs?: number;
}

export class GamepadManager {
  private readonly callbacks: GamepadManagerCallbacks;
  private readonly deadzone: number;
  private readonly initialRepeatDelaySec: number;
  private readonly repeatIntervalSec: number;
  private readonly debounceMs: number;
  private repeatState: MenuRepeatState = { dir: null, holdTime: 0, repeatAccum: 0 };
  private prev = {
    south: false,
    east: false,
    north: false,
    lb: false,
    rb: false,
    start: false,
  };
  private lastActionMs = 0;
  private connectedKey = '';
  private disposed = false;

  constructor(callbacks: GamepadManagerCallbacks = {}, options: GamepadManagerOptions = {}) {
    this.callbacks = callbacks;
    this.deadzone = options.deadzone ?? 0.15;
    this.initialRepeatDelaySec = options.initialRepeatDelaySec ?? 0.3;
    this.repeatIntervalSec = options.repeatIntervalSec ?? 0.11;
    this.debounceMs = options.debounceMs ?? 60;
  }

  poll(dt: number, nowMs = performance.now()): NormalizedGamepadState | null {
    if (this.disposed || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return null;
    }
    const pad = pickBestGamepad(navigator.getGamepads());
    if (!pad || !pad.connected) {
      if (this.connectedKey) {
        this.connectedKey = '';
        this.callbacks.onConnectionChange?.(null);
      }
      this.resetEdges();
      return null;
    }

    const key = `${pad.index}:${pad.id}`;
    if (this.connectedKey !== key) {
      this.connectedKey = key;
      const snap = normalizeGamepadSnapshot(pad, this.deadzone);
      this.callbacks.onConnectionChange?.({
        connected: true,
        index: pad.index,
        name: snap.name,
        rawId: pad.id,
        brand: snap.brand,
        standard: pad.mapping === 'standard',
      });
    }

    const snap = normalizeGamepadSnapshot(pad, this.deadzone);
    const dir = readMenuDirection(snap);
    const stepped = stepMenuRepeat(
      this.repeatState,
      dir,
      dt,
      this.initialRepeatDelaySec,
      this.repeatIntervalSec
    );
    this.repeatState = stepped.state;
    if (stepped.triggerDir) {
      this.callbacks.onFocusMove?.(stepped.triggerDir, snap);
    }

    const canFire = nowMs - this.lastActionMs >= this.debounceMs;
    if (canFire) {
      if (snap.buttons.lb && !this.prev.lb) {
        this.lastActionMs = nowMs;
        this.callbacks.onTabChange?.(-1, snap);
      } else if (snap.buttons.rb && !this.prev.rb) {
        this.lastActionMs = nowMs;
        this.callbacks.onTabChange?.(1, snap);
      } else if (snap.buttons.south && !this.prev.south) {
        this.lastActionMs = nowMs;
        this.callbacks.onConfirm?.(snap);
      } else if (snap.buttons.east && !this.prev.east) {
        this.lastActionMs = nowMs;
        this.callbacks.onBack?.(snap);
      } else if (snap.buttons.start && !this.prev.start) {
        this.lastActionMs = nowMs;
        this.callbacks.onOptions?.(snap);
      } else if (snap.buttons.north && !this.prev.north) {
        this.lastActionMs = nowMs;
        this.callbacks.onTriangle?.(snap);
      }
    }

    this.prev.south = snap.buttons.south;
    this.prev.east = snap.buttons.east;
    this.prev.north = snap.buttons.north;
    this.prev.lb = snap.buttons.lb;
    this.prev.rb = snap.buttons.rb;
    this.prev.start = snap.buttons.start;
    return snap;
  }

  private resetEdges(): void {
    this.repeatState = { dir: null, holdTime: 0, repeatAccum: 0 };
    this.prev.south = false;
    this.prev.east = false;
    this.prev.north = false;
    this.prev.lb = false;
    this.prev.rb = false;
    this.prev.start = false;
  }

  dispose(): void {
    this.disposed = true;
    this.resetEdges();
  }
}
