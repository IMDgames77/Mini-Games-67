import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sfx } from './audio';
import {
  aimCurveToPower,
  clampAxis,
  getConnectedGamepadsList,
  normalizeGamepadSnapshot,
  pickPlayerGamepads,
  triggerGamepadRumble,
} from './gamepad';
import {
  getCachedModeBuilder,
  loadModeBuilder,
  MODE_REGISTRY,
  preloadGameMode,
  type ModeBuilder,
} from './modes/registry';
import {
  type DevRoomApi,
  type EngineCallbacks,
  type HudSnapshot,
  type InputState,
  type ModeController,
  type SoccerMatchConfig,
  type SquadMemberDisplay,
} from './modes/types';
import { ParticlePool, TracerPool } from './particles';
import {
  DEFAULT_CONTROLLER_CFG,
  resolveGraphicsQuality,
  type GameMode,
  type GraphicsQuality,
  type PlayerSaveData,
  type ShopCategory,
  type SoccerQuickChatId,
} from './rules';
import {
  loadAdvancedGraphics,
  resolvePixelRatioForConfig,
  sanitizeAdvancedGraphics,
  type AdvancedGraphicsConfig,
} from './profile';
import { createSkyDome, setTextureMaxAnisotropy } from './textures';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class BeanArenaEngine {
  readonly isSoftwareGl: boolean;
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private scene: THREE.Scene | null = null;
  private envMap: THREE.Texture | null = null;
  private graphicsQuality: GraphicsQuality = 'ultra';
  private advGraphics: AdvancedGraphicsConfig = loadAdvancedGraphics();
  private lastRenderMs = 0;
  private squadMembers: SquadMemberDisplay[] = [];
  private controller: ModeController | null = null;
  private devRoomApi: DevRoomApi | null = null;
  private onDevRoomApiChange: ((api: DevRoomApi | null) => void) | null = null;
  private particles: ParticlePool | null = null;
  private tracers: TracerPool | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private bigMapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;
  private resizeObserver: ResizeObserver;
  private mode: GameMode = 'LOBBY';
  private paused = false;
  private lobbySuspended = false;
  private over = false;
  private hitstopTimer = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private appHidden = typeof document !== 'undefined' ? document.hidden : false;
  private lastTickMs = performance.now();
  private elapsedSec = 0;
  private prevA = false;
  private prevB = false;
  private prevC = false;
  private prevD = false;
  private prevE = false;
  private prevDash = false;
  private prevPadA = false;
  private prevPadB = false;
  private prevPadC = false;
  private prevPadD = false;
  private prevPadE = false;
  private prevPadDash = false;
  private prevPadLb = false;
  private prevPadR3 = false;
  private prevPadBack = false;
  private prevPadNorth = false;
  private prevPadDUp = false;
  private prevPadDRight = false;
  private prevPadDDown = false;
  private prevPadDLeft = false;
  private clashBuyPhase = false;
  private prevP2A = false;
  private prevP2B = false;
  private prevP2C = false;
  private prevP2D = false;
  private prevP2Dash = false;
  private prevP2DUp = false;
  private prevP2DRight = false;
  private prevP2DDown = false;
  private prevP2DLeft = false;
  private gameplayPadLocked = false;
  private switchGeneration = 0;
  private isSwitchingScene = false;
  private onVisibilityChangeHandler: () => void;
  private onPageHideHandler: () => void;
  private onPageShowHandler: () => void;
  private soccerConfig: SoccerMatchConfig = { matchType: 'solo' };

  readonly input: InputState = {
    held: {
      A: false,
      B: false,
      C: false,
      D: false,
      E: false,
      L: false,
      R: false,
      dash: false,
      revive: false,
    },
    justPressed: {
      A: false,
      B: false,
      C: false,
      D: false,
      E: false,
      dash: false,
      weaponIdx: null,
      prevWeapon: false,
      emote: null,
      quickChat: null,
      toggleShop: false,
      buyItem: null,
      revive: false,
      toggleAds: false,
    },
    p2: {
      connected: false,
      moveX: 0,
      held: { A: false, B: false, C: false, D: false, dash: false },
      justPressed: { A: false, B: false, C: false, D: false, dash: false, quickChat: null },
    },
    joyX: 0,
    joyY: 0,
    padJoyX: 0,
    padJoyY: 0,
    moveX: 0,
    steerX: 0,
    aimX: 0,
    aimY: 0,
    brake: 0,
    controllerActive: false,
    p1PadIndex: null,
    p2PadIndex: null,
    connectedPadCount: 0,
    keys: {},
    lookDx: 0,
    lookDy: 0,
    lobbySpin: 0,
    lobbyPitch: 0,
    lobbyMoveX: 0,
    lobbyMoveY: 0,
    lobbyZoom: 0,
    lobbyInteractAt: -10000,
  };

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    options?: { deferInitialMode?: boolean }
  ) {
    this.container = container;
    this.callbacks = {
      ...callbacks,
      onTriggerHitstop: (d: number) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, d);
        callbacks.onTriggerHitstop(d);
      },
    };
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    let detectedSoftGl = false;
    try {
      const gl = this.renderer.getContext();
      if (gl && !gl.isContextLost()) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        detectedSoftGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      }
    } catch {
      detectedSoftGl = false;
    }
    this.isSoftwareGl = detectedSoftGl;
    // Software GL (SwiftShader/llvmpipe) emits empty VALIDATE_STATUS false / 1282 logs during program validation
    this.renderer.debug.checkShaderErrors = !detectedSoftGl;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQuality(resolveGraphicsQuality(callbacks.getSave()));
    this.applyAdvancedGraphics(this.advGraphics);
    setTextureMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.container.appendChild(canvas);

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);

    try {
      if (!this.isContextLostNow()) {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      }
    } catch {
      this.envMap = null;
    }

    const handleResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(handleResize);
    this.resizeObserver.observe(this.container);
    handleResize();

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      window.dispatchEvent(new CustomEvent('arena:webgl-context-lost'));
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (this.disposed) return;
      this.contextLost = false;
      try {
        this.envMap?.dispose();
        const pmremRestore = new THREE.PMREMGenerator(this.renderer);
        this.envMap = pmremRestore.fromScene(new RoomEnvironment(), 0.04).texture;
        pmremRestore.dispose();
        const cfg = MODE_REGISTRY[this.mode];
        this.renderer.setClearColor(cfg?.skyHorizon ?? 0x070c18, 1);
        if (this.scene) {
          this.scene.environment = this.envMap;
        }
        this.renderer.shadowMap.needsUpdate = true;
      } catch {
        this.renderer.setClearColor(0x070c18, 1);
      }
      window.dispatchEvent(new CustomEvent('arena:webgl-context-restored'));
      this.lastTickMs = performance.now();
      this.scheduleNextFrame();
    });

    this.onVisibilityChangeHandler = () => {
      this.appHidden = document.hidden;
      sfx.setBackgroundSuspended(this.appHidden);
      if (this.appHidden) {
        this.clearHeldInputs();
        if (this.mode === 'RACING') sfx.updateEngine(0, 0, true);
        if (this.mode === 'HEADBALL') sfx.updateSoccerAudio(0, 0, 60, true);
      } else {
        this.lastTickMs = performance.now();
        this.scheduleNextFrame();
      }
    };
    this.onPageHideHandler = () => {
      this.appHidden = true;
      sfx.setBackgroundSuspended(true);
      this.clearHeldInputs();
      if (this.mode === 'RACING') sfx.updateEngine(0, 0, true);
      if (this.mode === 'HEADBALL') sfx.updateSoccerAudio(0, 0, 60, true);
    };
    this.onPageShowHandler = () => {
      this.appHidden = typeof document !== 'undefined' ? document.hidden : false;
      sfx.setBackgroundSuspended(this.appHidden);
      if (!this.appHidden) {
        this.lastTickMs = performance.now();
        this.scheduleNextFrame();
      }
    };
    document.addEventListener('visibilitychange', this.onVisibilityChangeHandler);
    window.addEventListener('pagehide', this.onPageHideHandler);
    window.addEventListener('pageshow', this.onPageShowHandler);
    sfx.setBackgroundSuspended(this.appHidden);

    if (!options?.deferInitialMode) {
      this.switchMode('LOBBY');
    }
    this.startLoop();
  }

  private isContextLostNow(): boolean {
    if (this.contextLost) return true;
    try {
      return Boolean(this.renderer.getContext?.()?.isContextLost?.());
    } catch {
      return true;
    }
  }

  private get isMobile(): boolean {
    return typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
  }

  setMinimapCanvas(el: HTMLCanvasElement | null): void {
    this.minimapCanvas = el;
  }

  setBigMapCanvas(el: HTMLCanvasElement | null): void {
    this.bigMapCanvas = el;
  }

  setSoccerMatchConfig(cfg: SoccerMatchConfig): void {
    this.soccerConfig = { ...cfg };
  }

  getSoccerMatchConfig(): SoccerMatchConfig {
    return { ...this.soccerConfig };
  }

  setDevRoomApiListener(cb: ((api: DevRoomApi | null) => void) | null): void {
    this.onDevRoomApiChange = cb;
    cb?.(this.devRoomApi);
  }

  getDevRoomApi(): DevRoomApi | null {
    return this.devRoomApi;
  }

  triggerHaptic = (playerIdx: 0 | 1, strong = 0.55, weak = 0.35, durationMs = 110): void => {
    const cfg = this.callbacks.getSave().controllerCfg ?? DEFAULT_CONTROLLER_CFG;
    if (!cfg.vibration) return;
    const padIdx = playerIdx === 0 ? this.input.p1PadIndex : this.input.p2PadIndex;
    if (padIdx !== null) {
      triggerGamepadRumble(padIdx, strong, weak, durationMs);
    }
  };

  preloadMode(mode: GameMode): void {
    preloadGameMode(mode);
  }

  applyQuality(qualityOrLegacy: GraphicsQuality | number): void {
    const tier: GraphicsQuality =
      qualityOrLegacy === 'low' || qualityOrLegacy === 'medium' || qualityOrLegacy === 'ultra'
        ? qualityOrLegacy
        : qualityOrLegacy === 0
          ? 'low'
          : 'ultra';
    this.graphicsQuality = tier;
    const mobile = this.isMobile;
    const targetDpr = this.isSoftwareGl
      ? 1
      : tier === 'ultra'
        ? Math.min(window.devicePixelRatio || 1, mobile ? 1.45 : 1.75)
        : tier === 'medium'
          ? Math.min(window.devicePixelRatio || 1, mobile ? 1.2 : 1.35)
          : 1.0;
    this.renderer.setPixelRatio(Math.max(1, Math.min(1.75, targetDpr)));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && tier !== 'low';
  }

  applyAdvancedGraphics(raw: Partial<AdvancedGraphicsConfig>): void {
    const cfg = sanitizeAdvancedGraphics(raw);
    this.advGraphics = cfg;
    const tier: GraphicsQuality =
      cfg.quality === 'low' ? 'low' : cfg.quality === 'medium' ? 'medium' : 'ultra';
    this.graphicsQuality = tier;
    const targetDpr = this.isSoftwareGl
      ? 1
      : resolvePixelRatioForConfig(cfg, window.devicePixelRatio || 1, this.isMobile);
    this.renderer.setPixelRatio(targetDpr);
    const shadowsEnabled = !this.isSoftwareGl && cfg.shadows !== 'low';
    if (this.renderer.shadowMap.enabled !== shadowsEnabled) {
      this.renderer.shadowMap.enabled = shadowsEnabled;
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.scene) {
      const envScale =
        cfg.reflections === 'low'
          ? 0.25
          : cfg.reflections === 'medium'
            ? 0.52
            : cfg.reflections === 'high'
              ? 0.72
              : 0.92;
      this.scene.environmentIntensity = this.mode === 'LOBBY' ? Math.min(0.62, envScale * 0.65) : envScale;
    }
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearHeldInputs();
      if (this.mode === 'RACING') sfx.updateEngine(0, 0, true);
      if (this.mode === 'HEADBALL') sfx.updateSoccerAudio(0, 0, 60, true);
    }
  }

  setLobbySuspended(suspended: boolean): void {
    this.lobbySuspended = suspended;
  }

  setGamepadUiLocked(locked: boolean): void {
    this.gameplayPadLocked = locked;
    if (locked) {
      this.releasePadHeldButtons();
    }
  }

  private isKeyboardActionHeld(action: 'A' | 'B' | 'C' | 'D' | 'E' | 'dash'): boolean {
    const k = this.input.keys;
    switch (action) {
      case 'A':
        return Boolean(k.Space || k.KeyW || k.ArrowUp);
      case 'B':
        return Boolean(k.KeyJ || k.KeyF);
      case 'C':
        return Boolean(k.KeyK || k.KeyQ);
      case 'D':
        return Boolean(k.KeyL || k.KeyE);
      case 'E':
        return Boolean(this.mode === 'LONEWOLF' && k.KeyR);
      case 'dash':
        return Boolean(k.ShiftLeft || k.ShiftRight);
    }
  }

  private releasePadHeldButtons(): void {
    const pairs: Array<[keyof Pick<typeof this.input.held, 'A' | 'B' | 'C' | 'D' | 'E' | 'dash'>, boolean]> = [
      ['A', this.prevPadA],
      ['B', this.prevPadB],
      ['C', this.prevPadC],
      ['D', this.prevPadD],
      ['E', this.prevPadE],
      ['dash', this.prevPadDash],
    ];
    for (const [k, wasPad] of pairs) {
      if (wasPad && !this.isKeyboardActionHeld(k)) {
        this.input.held[k] = false;
      }
    }
    this.prevPadA = false;
    this.prevPadB = false;
    this.prevPadC = false;
    this.prevPadD = false;
    this.prevPadE = false;
    this.prevPadDash = false;
    this.prevPadLb = false;
    this.prevPadR3 = false;
    this.prevPadBack = false;
    this.prevPadDUp = false;
    this.prevPadDRight = false;
    this.prevPadDDown = false;
    this.prevPadDLeft = false;
    this.input.padJoyX = 0;
    this.input.padJoyY = 0;
    this.input.moveX = 0;
    this.input.steerX = 0;
    this.input.aimX = 0;
    this.input.aimY = 0;
    this.input.brake = 0;
  }

  private pollGameplayGamepad(): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    const connectedList = getConnectedGamepadsList(pads);
    this.input.connectedPadCount = connectedList.length;
    const [rawPad, rawPad2] = pickPlayerGamepads(pads);
    const cfg = this.callbacks.getSave().controllerCfg ?? DEFAULT_CONTROLLER_CFG;
    sfx.setVibrationEnabled(cfg.vibration);
    const curvePower = aimCurveToPower(cfg.aimCurve);

    this.input.p1PadIndex = rawPad ? rawPad.index : null;
    this.input.p2PadIndex = rawPad2 ? rawPad2.index : null;

    if (!rawPad) {
      this.input.controllerActive = false;
      this.releasePadHeldButtons();
    } else {
      const snap = normalizeGamepadSnapshot(rawPad, cfg.deadzone, curvePower);
      this.input.controllerActive = snap.connected;
      if (!snap.connected) {
        this.releasePadHeldButtons();
      } else if (this.mode === 'LOBBY') {
        this.releasePadHeldButtons();
        this.input.padJoyX = clampAxis(snap.lx, -1, 1);
        this.input.padJoyY = 0; // Horizontal-only character rotation in Lobby
        this.input.aimX = this.gameplayPadLocked ? 0 : snap.rx;
        this.input.aimY = this.gameplayPadLocked ? 0 : (cfg.invertY ? -snap.ry : snap.ry);
        if (Math.hypot(snap.lx, this.input.aimX, this.input.aimY) > 0.05) {
          this.input.lobbyInteractAt = performance.now();
        }
      } else if (this.paused || this.over || this.gameplayPadLocked) {
        this.releasePadHeldButtons();
      } else {
        const allowDpadMove = this.mode !== 'HEADBALL' || !cfg.dpadEmotes;
        const dpadX = allowDpadMove ? (snap.buttons.dRight ? 1 : 0) - (snap.buttons.dLeft ? 1 : 0) : 0;
        const dpadY = allowDpadMove ? (snap.buttons.dUp ? 1 : 0) - (snap.buttons.dDown ? 1 : 0) : 0;
        const analogX = Math.abs(snap.lx) > 0.01 ? snap.lx : dpadX;
        const analogY = Math.abs(snap.ly) > 0.01 ? -snap.ly : dpadY;

        this.input.moveX = clampAxis(analogX, -1, 1);
        this.input.steerX = clampAxis(analogX, -1, 1);
        this.input.padJoyX = clampAxis(analogX, -1, 1);
        this.input.padJoyY = clampAxis(analogY, -1, 1);
        this.input.aimX = snap.rx;
        this.input.aimY = cfg.invertY ? -snap.ry : snap.ry;
        this.input.brake = this.mode === 'RACING' ? snap.lt : 0;

        let padA = snap.buttons.south;
        let padB = false;
        let padC = false;
        let padD = false;
        let padE = false;
        let padDash = false;

        if (this.mode === 'HEADBALL') {
          padA = snap.buttons.south || (!cfg.dpadEmotes && snap.buttons.dUp) || snap.ly < -0.74;
          padB = snap.buttons.east || snap.buttons.rt;
          padC = snap.buttons.west || snap.buttons.lt;
          padD = snap.buttons.north;
          padDash = snap.buttons.lb || snap.buttons.rb;
          if (cfg.dpadEmotes) {
            let qc: SoccerQuickChatId | null = null;
            if (snap.buttons.dUp && !this.prevPadDUp) qc = 'fire';
            else if (snap.buttons.dRight && !this.prevPadDRight) qc = 'clap';
            else if (snap.buttons.dDown && !this.prevPadDDown) qc = 'laugh';
            else if (snap.buttons.dLeft && !this.prevPadDLeft) qc = 'shield';
            if (qc) this.input.justPressed.quickChat = qc;
          }
          if (snap.buttons.r3 && !this.prevPadR3) this.input.justPressed.quickChat = 'fire';
          if (snap.buttons.back && !this.prevPadBack) this.input.justPressed.quickChat = 'clap';
        } else if (this.mode === 'LONEWOLF') {
          padA = snap.buttons.south;
          padB = snap.buttons.rt || snap.buttons.east;
          padC = snap.buttons.lt;
          padD = this.clashBuyPhase ? snap.buttons.rb : (snap.buttons.north || snap.buttons.rb);
          padE = snap.buttons.west;
          if (snap.buttons.lb && !this.prevPadLb) {
            this.input.justPressed.prevWeapon = true;
          }
          if (
            (snap.buttons.back && !this.prevPadBack) ||
            (snap.buttons.dUp && !this.prevPadDUp) ||
            (this.clashBuyPhase && snap.buttons.north && !this.prevPadNorth)
          ) {
            this.input.justPressed.toggleShop = true;
          }
        } else if (this.mode === 'RACING') {
          padA = snap.buttons.south || snap.buttons.lb;
          padB = snap.buttons.rt || snap.buttons.east;
          padC = snap.buttons.north || snap.buttons.l3;
          padD = snap.buttons.west || snap.buttons.rb;
        }

        const syncBtn = (
          key: 'A' | 'B' | 'C' | 'D' | 'E' | 'dash',
          next: boolean,
          prev: boolean
        ): boolean => {
          if (next) {
            this.input.held[key] = true;
          } else if (prev && !this.isKeyboardActionHeld(key)) {
            this.input.held[key] = false;
          }
          return next;
        };

        this.prevPadA = syncBtn('A', padA, this.prevPadA);
        this.prevPadB = syncBtn('B', padB, this.prevPadB);
        this.prevPadC = syncBtn('C', padC, this.prevPadC);
        this.prevPadD = syncBtn('D', padD, this.prevPadD);
        this.prevPadE = syncBtn('E', padE, this.prevPadE);
        this.prevPadDash = syncBtn('dash', padDash, this.prevPadDash);
        this.prevPadLb = snap.buttons.lb;
        this.prevPadR3 = snap.buttons.r3;
        this.prevPadBack = snap.buttons.back;
        this.prevPadNorth = snap.buttons.north;
        this.prevPadDUp = snap.buttons.dUp;
        this.prevPadDRight = snap.buttons.dRight;
        this.prevPadDDown = snap.buttons.dDown;
        this.prevPadDLeft = snap.buttons.dLeft;
      }
    }

    // Player 2 input polling (Pad 2 or Local 2P Keyboard-Split fallback)
    const p2 = this.input.p2;
    p2.justPressed.quickChat = null;
    const isLocal2pSoccer = this.mode === 'HEADBALL' && this.soccerConfig.matchType === 'local2p';
    if (!this.paused && !this.over && !this.gameplayPadLocked && isLocal2pSoccer) {
      if (rawPad2) {
        const snap2 = normalizeGamepadSnapshot(rawPad2, cfg.deadzone, curvePower);
        p2.connected = snap2.connected;
        const allowDpad2 = !cfg.dpadEmotes;
        const dpad2X = allowDpad2 ? (snap2.buttons.dRight ? 1 : 0) - (snap2.buttons.dLeft ? 1 : 0) : 0;
        p2.moveX = clampAxis(Math.abs(snap2.lx) > 0.01 ? snap2.lx : dpad2X, -1, 1);
        p2.held.A = snap2.buttons.south || snap2.ly < -0.74;
        p2.held.B = snap2.buttons.east || snap2.buttons.rt;
        p2.held.C = snap2.buttons.west || snap2.buttons.lt;
        p2.held.D = snap2.buttons.north;
        p2.held.dash = snap2.buttons.lb || snap2.buttons.rb;
        if (cfg.dpadEmotes) {
          if (snap2.buttons.dUp && !this.prevP2DUp) p2.justPressed.quickChat = 'fire';
          else if (snap2.buttons.dRight && !this.prevP2DRight) p2.justPressed.quickChat = 'clap';
          else if (snap2.buttons.dDown && !this.prevP2DDown) p2.justPressed.quickChat = 'laugh';
          else if (snap2.buttons.dLeft && !this.prevP2DLeft) p2.justPressed.quickChat = 'shield';
        }
        this.prevP2DUp = snap2.buttons.dUp;
        this.prevP2DRight = snap2.buttons.dRight;
        this.prevP2DDown = snap2.buttons.dDown;
        this.prevP2DLeft = snap2.buttons.dLeft;
      } else {
        // Keyboard split fallback for testing/playing 2P without 2 physical controllers
        const k = this.input.keys;
        p2.connected = false;
        p2.moveX = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
        p2.held.A = Boolean(k.ArrowUp);
        p2.held.B = Boolean(k.Slash || k.KeyM);
        p2.held.C = Boolean(k.Period || k.KeyN);
        p2.held.D = Boolean(k.Enter || k.Quote);
        p2.held.dash = Boolean(k.ControlRight);
      }
      p2.justPressed.A = p2.held.A && !this.prevP2A;
      p2.justPressed.B = p2.held.B && !this.prevP2B;
      p2.justPressed.C = p2.held.C && !this.prevP2C;
      p2.justPressed.D = p2.held.D && !this.prevP2D;
      p2.justPressed.dash = p2.held.dash && !this.prevP2Dash;
      this.prevP2A = p2.held.A;
      this.prevP2B = p2.held.B;
      this.prevP2C = p2.held.C;
      this.prevP2D = p2.held.D;
      this.prevP2Dash = p2.held.dash;
    } else {
      p2.connected = Boolean(rawPad2?.connected);
      p2.moveX = 0;
      p2.held.A = p2.held.B = p2.held.C = p2.held.D = p2.held.dash = false;
      p2.justPressed.A = p2.justPressed.B = p2.justPressed.C = p2.justPressed.D = p2.justPressed.dash = false;
      this.prevP2A = this.prevP2B = this.prevP2C = this.prevP2D = this.prevP2Dash = false;
    }
  }

  setOver(over: boolean): void {
    this.over = over;
    if (over) {
      this.clearHeldInputs();
      sfx.stopSoccerAudio();
    }
  }

  clearHeldInputs(): void {
    this.input.keys = {};
    this.input.held = {
      A: false,
      B: false,
      C: false,
      D: false,
      E: false,
      L: false,
      R: false,
      dash: false,
      revive: false,
    };
    this.input.justPressed.toggleShop = false;
    this.input.justPressed.buyItem = null;
    this.input.justPressed.revive = false;
    this.input.justPressed.toggleAds = false;
    this.input.justPressed.spectateNext = false;
    this.input.justPressed.spectatePrev = false;
    this.input.justPressed.spectateLike = false;
    this.input.justPressed.spectateEmote = null;
    this.input.justPressed.playEmoteIdx = null;
    this.input.justPressed.stopEmote = false;
    this.input.p2.moveX = 0;
    this.input.p2.held = { A: false, B: false, C: false, D: false, dash: false };
    this.input.p2.justPressed = { A: false, B: false, C: false, D: false, dash: false, quickChat: null };
    this.input.joyX = 0;
    this.input.joyY = 0;
    this.input.padJoyX = 0;
    this.input.padJoyY = 0;
    this.input.moveX = 0;
    this.input.steerX = 0;
    this.input.aimX = 0;
    this.input.aimY = 0;
    this.input.brake = 0;
    this.input.lookDx = 0;
    this.input.lookDy = 0;
    this.prevPadA = false;
    this.prevPadB = false;
    this.prevPadC = false;
    this.prevPadD = false;
    this.prevPadE = false;
    this.prevPadDash = false;
    this.prevPadLb = false;
    this.prevPadR3 = false;
    this.prevPadBack = false;
    this.prevPadNorth = false;
    this.prevPadDUp = false;
    this.prevPadDRight = false;
    this.prevPadDDown = false;
    this.prevPadDLeft = false;
    this.prevP2A = this.prevP2B = this.prevP2C = this.prevP2D = this.prevP2Dash = false;
  }

  setVaultOpen(open: boolean, preview?: { cat: ShopCategory; index: number } | null): void {
    this.controller?.setVaultOpen?.(open, preview);
  }

  playEmote(index: number | null): void {
    this.controller?.playEmote?.(index);
  }

  setSquadMembers(members: SquadMemberDisplay[]): void {
    this.squadMembers = members;
    this.controller?.setSquadMembers?.(members);
  }

  notifySaveChanged(save: PlayerSaveData, preview?: { cat: ShopCategory; index: number } | null): void {
    const nextTier = resolveGraphicsQuality(save);
    this.applyQuality(nextTier);
    sfx.setVibrationEnabled((save.controllerCfg ?? DEFAULT_CONTROLLER_CFG).vibration);
    this.controller?.onSaveChanged?.(save, preview);
  }

  private disposeScene(): void {
    this.controller?.dispose?.();
    this.controller = null;
    if (!this.scene) return;
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !m.geometry.userData?.shared) {
        m.geometry.dispose();
      }
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (mat.userData?.shared) return;
          const std = mat as THREE.MeshStandardMaterial;
          if (std.map && !std.map.userData?.shared) std.map.dispose();
          if (std.emissiveMap && !std.emissiveMap.userData?.shared) std.emissiveMap.dispose();
          if (std.bumpMap && !std.bumpMap.userData?.shared) std.bumpMap.dispose();
          if (std.roughnessMap && !std.roughnessMap.userData?.shared) std.roughnessMap.dispose();
          if (std.normalMap && !std.normalMap.userData?.shared) std.normalMap.dispose();
          if (std.metalnessMap && !std.metalnessMap.userData?.shared) std.metalnessMap.dispose();
          if (std.aoMap && !std.aoMap.userData?.shared) std.aoMap.dispose();
          mat.dispose();
        });
      }
    });
    this.scene = null;
    // Clear stale WebGL framebuffer to deep obsidian so previous scene pixels or white never flash
    if (!this.isContextLostNow()) {
      this.renderer.setRenderTarget(null);
      this.renderer.setClearColor(0x070c18, 1);
      this.renderer.clear(true, true, true);
    }
  }

  private buildSceneAndController(mode: GameMode, builder: ModeBuilder): THREE.Scene {
    const cfg = MODE_REGISTRY[mode];
    this.mode = mode;
    this.paused = false;
    this.over = false;
    this.hitstopTimer = 0;
    this.input.lobbySpin = 0;
    this.input.lobbyPitch = 0;
    this.input.lobbyMoveX = 0;
    this.input.lobbyMoveY = 0;
    this.input.lobbyZoom = 0;
    this.input.lobbyInteractAt = -10000;
    this.clearHeldInputs();
    this.camera.clear();
    this.camera.rotation.set(0, 0, 0);
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();

    const sc = new THREE.Scene();
    sc.background = new THREE.Color(cfg.skyHorizon);
    if (!this.contextLost) {
      this.renderer.setClearColor(cfg.skyHorizon, 1);
    }
    sc.fog = mode === 'LOBBY' ? null : new THREE.Fog(cfg.skyHorizon, cfg.fogNear, cfg.fogNear + (mode === 'RACING' ? 280 : 230));
    sc.environment = this.envMap;
    sc.environmentIntensity = mode === 'RACING' ? 0.52 : mode === 'LOBBY' ? 0.34 : mode === 'HEADBALL' ? 0.42 : 0.38;
    this.renderer.toneMappingExposure = mode === 'RACING' ? 1.04 : mode === 'LOBBY' ? 1.06 : 1.05;
    createSkyDome(sc, cfg.skyTop, cfg.skyHorizon);

    sc.add(
      new THREE.HemisphereLight(
        mode === 'LONEWOLF' ? 0xffe0b2 : mode === 'HEADBALL' ? 0x9bd7ff : mode === 'RACING' ? 0x7cb8ff : 0xa6e0ff,
        mode === 'LONEWOLF' ? 0x8d542f : mode === 'LOBBY' ? 0x3b7d3c : 0x1b3a5f,
        cfg.hemIntensity
      )
    );
    const d = new THREE.DirectionalLight(
      mode === 'LONEWOLF' ? 0xffe6bd : 0xfff3d4,
      cfg.dirIntensity
    );
    d.position.set(mode === 'LONEWOLF' ? 28 : 22, mode === 'LONEWOLF' ? 34 : 44, mode === 'LONEWOLF' ? 24 : 18);
    d.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    const sSize =
      this.graphicsQuality === 'low'
        ? 512
        : this.graphicsQuality === 'medium'
          ? (this.isMobile ? 768 : 1024)
          : 1024;
    d.shadow.mapSize.set(sSize, sSize);
    d.shadow.normalBias = 0.04;
    d.shadow.bias = -0.0005;
    const camS = d.shadow.camera;
    camS.left = camS.bottom = -cfg.shadowExtent;
    camS.right = camS.top = cfg.shadowExtent;
    camS.far = 150;
    sc.add(d);

    const rim = new THREE.DirectionalLight(
      mode === 'LONEWOLF' ? 0xffab40 : 0x4dd0ff,
      cfg.rimIntensity
    );
    rim.position.set(-22, 18, -22);
    sc.add(rim);

    this.scene = sc;
    this.particles = new ParticlePool(sc);
    this.tracers = new TracerPool(sc);

    const mkMesh = (
      geo: THREE.BufferGeometry,
      matOrColor: THREE.Material | number,
      x = 0,
      y = 0,
      z = 0
    ): THREE.Mesh => {
      const mat =
        typeof matOrColor === 'number'
          ? new THREE.MeshStandardMaterial({ color: matOrColor, roughness: 0.45 })
          : matOrColor;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      sc.add(m);
      return m;
    };

    this.clashBuyPhase = false;
    const wrappedCallbacks: EngineCallbacks = {
      ...this.callbacks,
      onHudUpdate: (snapshot: HudSnapshot) => {
        this.clashBuyPhase = snapshot?.mode === 'LONEWOLF' && snapshot.phase === 'BUY';
        this.callbacks.onHudUpdate(snapshot);
      },
    };

    const builderCtx = {
      scene: sc,
      camera: this.camera,
      renderer: this.renderer,
      particles: this.particles,
      tracers: this.tracers,
      input: this.input,
      callbacks: wrappedCallbacks,
      minimapCanvas: this.minimapCanvas,
      getMinimapCanvas: () => this.minimapCanvas,
      getBigMapCanvas: () => this.bigMapCanvas,
      isSoftwareGl: this.isSoftwareGl,
      soccerConfig: { ...this.soccerConfig },
      triggerHaptic: this.triggerHaptic,
      onDevRoomReady: (api: DevRoomApi | null) => {
        this.devRoomApi = api;
        this.onDevRoomApiChange?.(api);
      },
      mkMesh,
    };

    this.controller = builder(builderCtx);
    if (this.mode === 'LOBBY' && this.squadMembers.length > 0) {
      this.controller.setSquadMembers?.(this.squadMembers);
    }
    return sc;
  }

  switchMode(mode: GameMode): void {
    const gen = ++this.switchGeneration;
    sfx.stopEngine();
    sfx.stopSoccerAudio();
    sfx.stopEmoteTrack(0.05);
    if (mode !== 'LOBBY') {
      sfx.stopLobbyBgm(0.18);
    } else {
      sfx.startLobbyBgm();
    }
    this.disposeScene();

    const cached = getCachedModeBuilder(mode);
    if (cached) {
      try {
        const sc = this.buildSceneAndController(mode, cached);
        if (!this.isSoftwareGl && !this.isContextLostNow()) {
          this.renderer.compile(sc, this.camera);
        }
      } catch {
        const fallback = new THREE.Scene();
        fallback.background = new THREE.Color(0x070c18);
        this.scene = fallback;
        if (!this.isContextLostNow()) {
          this.renderer.setClearColor(0x070c18, 1);
        }
      }
      return;
    }

    void loadModeBuilder(mode)
      .then((builder) => {
        if (this.disposed || gen !== this.switchGeneration) return;
        const sc = this.buildSceneAndController(mode, builder);
        if (!this.isSoftwareGl && !this.isContextLostNow()) {
          this.renderer.compile(sc, this.camera);
        }
      })
      .catch(() => {
        if (this.disposed || gen !== this.switchGeneration) return;
        const fallback = new THREE.Scene();
        fallback.background = new THREE.Color(0x070c18);
        this.scene = fallback;
        if (!this.isContextLostNow()) {
          this.renderer.setClearColor(0x070c18, 1);
        }
      });
  }

  async switchModeAsync(
    mode: GameMode,
    onProgress?: (pct: number, stage: string) => void
  ): Promise<boolean> {
    const gen = ++this.switchGeneration;
    this.isSwitchingScene = true;
    const yieldFrame = () =>
      new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        window.requestAnimationFrame(done);
        window.setTimeout(done, 48);
      });

    try {
      onProgress?.(14, 'تحرير موارد الساحة السابقة...');
      await yieldFrame();
      if (this.disposed || gen !== this.switchGeneration) return false;
      sfx.stopEngine();
      sfx.stopSoccerAudio();
      sfx.stopEmoteTrack(0.05);
      if (mode !== 'LOBBY') {
        sfx.stopLobbyBgm(0.18);
      } else {
        sfx.startLobbyBgm();
      }
      this.disposeScene();
      await yieldFrame();
      if (this.disposed || gen !== this.switchGeneration) return false;

      onProgress?.(44, 'تحميل وحدة اللعب والموارد...');
      const builder = await loadModeBuilder(mode);
      if (this.disposed || gen !== this.switchGeneration) return false;
      onProgress?.(68, MODE_REGISTRY[mode].loadingStage);
      const sc = this.buildSceneAndController(mode, builder);
      await yieldFrame();
      if (this.disposed || gen !== this.switchGeneration) return false;

      onProgress?.(88, 'مزامنة المظللات والرسوميات...');
      let compileTimedOut = false;
      if (!this.isSoftwareGl && !this.isContextLostNow()) {
        const r = this.renderer as THREE.WebGLRenderer & {
          compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<THREE.Object3D>;
        };
        try {
          if (typeof r.compileAsync === 'function') {
            let timerId = 0;
            const compilePromise = r.compileAsync(sc, this.camera).catch(() => {});
            const timeoutPromise = new Promise<'timeout'>((resolve) => {
              timerId = window.setTimeout(() => resolve('timeout'), 2500);
            });
            const outcome = await Promise.race([compilePromise.then(() => 'done' as const), timeoutPromise]);
            window.clearTimeout(timerId);
            compileTimedOut = outcome === 'timeout';
          } else {
            this.renderer.compile(sc, this.camera);
          }
        } catch {
          // Ignore transient WebGL compile errors if context dropped mid-load
        }
      }
      if (this.disposed || gen !== this.switchGeneration) return false;

      // Warm up one real frame only after compilation settles (avoid mid-link VALIDATE_STATUS false)
      onProgress?.(96, 'تحضير المشهد الأول...');
      if (!compileTimedOut && !this.isContextLostNow()) {
        try {
          this.renderer.render(sc, this.camera);
        } catch {
          // Recover on next frame
        }
      }
      await yieldFrame();
      if (this.disposed || gen !== this.switchGeneration) return false;

      onProgress?.(100, 'جاهز للانطلاق!');
      return !this.disposed && gen === this.switchGeneration;
    } finally {
      if (gen === this.switchGeneration) {
        this.isSwitchingScene = false;
      }
    }
  }

  async bootAsync(
    initialMode: GameMode,
    onProgress?: (pct: number, stage: string) => void
  ): Promise<boolean> {
    const yieldFrame = () =>
      new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        window.requestAnimationFrame(done);
        window.setTimeout(done, 48);
      });

    onProgress?.(12, 'تهيئة محرك الرسوميات ثلاثي الأبعاد...');
    await yieldFrame();
    if (this.disposed) return false;

    onProgress?.(28, 'تحميل الأصوات والمؤثرات الحية...');
    await sfx.preloadCriticalAudio(this.isSoftwareGl ? 320 : 1200);
    if (this.disposed) return false;

    // Preload lobby/mode scene and compile shaders with first frame rendered
    return this.switchModeAsync(initialMode, (pct, stage) => {
      const mapped = Math.round(36 + (pct / 100) * 64);
      onProgress?.(Math.min(100, mapped), stage);
    });
  }

  private afterDraw(cb: () => void): void {
    if (this.isContextLostNow()) {
      this.frameId = window.setTimeout(cb, 120);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed || this.appHidden) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.appHidden) return;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(this.tickFrame, 16);
    } else {
      this.frameId = window.requestAnimationFrame(this.tickFrame);
    }
  }

  private tickFrame = () => {
    if (this.disposed || this.appHidden) return;
    const nowMs = performance.now();
    // Respect 30 FPS cap when selected for mid/low-end phones
    if (!this.isSoftwareGl && this.advGraphics.fpsCap === 30) {
      const sinceLast = nowMs - this.lastRenderMs;
      if (sinceLast < 31.5) {
        this.frameId = window.requestAnimationFrame(this.tickFrame);
        return;
      }
    }
    this.lastRenderMs = nowMs;
    const rawDt = Math.max(0, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedSec += dt;
    const elapsed = this.elapsedSec;

    this.pollGameplayGamepad();

    const h = this.input.held;
    this.input.justPressed.A = h.A && !this.prevA;
    this.input.justPressed.B = h.B && !this.prevB;
    this.input.justPressed.C = h.C && !this.prevC;
    this.input.justPressed.D = h.D && !this.prevD;
    this.input.justPressed.E = h.E && !this.prevE;
    this.input.justPressed.dash = h.dash && !this.prevDash;
    this.prevA = h.A;
    this.prevB = h.B;
    this.prevC = h.C;
    this.prevD = h.D;
    this.prevE = h.E;
    this.prevDash = h.dash;

    const skipLobbyTick = this.mode === 'LOBBY' && this.lobbySuspended;
    if (this.mode === 'LOBBY' && !this.paused && !this.over) {
      sfx.tickLobbyBGM(elapsed, false);
    }
    if (!this.paused && !skipLobbyTick && this.scene) {
      let simDt = dt;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        simDt = 0;
      }
      try {
        this.controller?.update(dt, elapsed, simDt);
      } catch (err) {
        console.error('Engine tick error:', err);
      }
      this.particles?.update(dt);
      this.tracers?.update(dt);
    }

    this.input.lookDx = 0;
    this.input.lookDy = 0;
    this.input.justPressed.weaponIdx = null;
    this.input.justPressed.prevWeapon = false;
    this.input.justPressed.emote = null;
    this.input.justPressed.quickChat = null;
    this.input.justPressed.toggleShop = false;
    this.input.justPressed.buyItem = null;
    this.input.justPressed.revive = false;
    this.input.justPressed.toggleAds = false;
    this.input.justPressed.spectateNext = false;
    this.input.justPressed.spectatePrev = false;
    this.input.justPressed.spectateLike = false;
    this.input.justPressed.spectateEmote = null;
    this.input.justPressed.playEmoteIdx = null;
    this.input.justPressed.stopEmote = false;
    this.input.justPressed.deployGlooWall = false;
    this.input.p2.justPressed.quickChat = null;

    if (this.scene && !skipLobbyTick && !this.isSwitchingScene && !this.isContextLostNow()) {
      try {
        this.renderer.render(this.scene, this.camera);
      } catch {
        this.contextLost = true;
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tickFrame);
    } else {
      this.frameId = window.requestAnimationFrame(this.tickFrame);
    }
  };

  private startLoop(): void {
    this.lastTickMs = performance.now();
    this.scheduleNextFrame();
  }

  async setLobbyCharacter(glbUrl: string, slotIndex: number): Promise<void> {
    const ctrl = this.controller as unknown as {
      setLobbyCharacter?: (url: string, idx: number) => Promise<void>;
    } | null;
    if (this.mode === 'LOBBY' && ctrl?.setLobbyCharacter) {
      await ctrl.setLobbyCharacter(glbUrl, slotIndex);
    }
  }

  setSquadCount(count: number): void {
    const ctrl = this.controller as unknown as {
      setSquadCount?: (n: number) => void;
    } | null;
    if (this.mode === 'LOBBY' && ctrl?.setSquadCount) {
      ctrl.setSquadCount(count);
    }
  }

  dispose(): void {
    this.disposed = true;
    document.removeEventListener('visibilitychange', this.onVisibilityChangeHandler);
    window.removeEventListener('pagehide', this.onPageHideHandler);
    window.removeEventListener('pageshow', this.onPageShowHandler);
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    sfx.stopEngine();
    sfx.stopSoccerAudio();
    sfx.stopEmoteTrack(0.04);
    sfx.stopLobbyBgm(0.05);
    this.disposeScene();
    this.envMap?.dispose();
    try {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    } catch {
      // Ignore already-lost context
    }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
