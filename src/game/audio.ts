import { computeGoalAnthemEnvelope, type CrowdMatchDynamics } from './soccerNet';

const GOAL_ANTHEM_URL = '/audio/goal-anthem.opus';
const GOAL_ANTHEM_FALLBACK_URL =
  '/assets/aistudio/Zack_Editz___-_Treated_you_bad_hoodtrap_remix__michaeljackson_86056cb0.opus';
const LOBBY_BGM_URL = '/assets/aistudio/Nexus_Lobby__e2e7ab30__6db8704a.mp3';
const LOBBY_BGM_VOL_STORAGE_KEY = 'ba6_lobby_bgm_vol';

const ANTHEM_CUES: ReadonlyArray<{ offset: number; duration: number }> = [
  { offset: 6.18, duration: 5.8 },
  { offset: 9.15, duration: 5.6 },
  { offset: 11.65, duration: 5.1 },
  { offset: 6.95, duration: 6.2 },
];

const SFX_URLS = {
  kick: '/assets/aistudio/freesound_community-soccer-ball-kick-37625_3b5bf005.mp3',
  cheer:
    '/assets/aistudio/ElevenLabs_Crowd_cheering_loudly_as_a_team_scores_a_goal__euphoric_sound_7b0ff4f8.mp3',
  roar: '/assets/aistudio/arunangshubanerjee-live-football-match-stadium-crowd-cheering-563439_bc3612ee.mp3',
  applause:
    '/assets/aistudio/ElevenLabs_Fans_clapping_rhythmically_during_a_successful_play__unified_applause_0b68cebc.mp3',
  chant: '/assets/aistudio/freesound_community-manchester-united-football-club-55798_a35f2ce2.mp3',
  combo: '/assets/aistudio/freesound_gamestudio-clear-combo-7-394494_3f7f0a48.mp3',
  shotgun: '/assets/aistudio/freesound_community-shotgun-shooting-things-105837_ca3874b1.mp3',
  blaster: '/assets/aistudio/universfield-game-blaster-shot-635112_aa013619.mp3',
  whoosh: '/assets/aistudio/oxidvideos-video-game-sword-swing-sfx-409364_5f104f1e.mp3',
  drag: '/assets/aistudio/freesound_community-drag-racing-2-6842_52b17017.mp3',
} as const;

type SfxKey = keyof typeof SFX_URLS;

const SHOTGUN_SLICES: ReadonlyArray<{ offset: number; duration: number }> = [
  { offset: 0.72, duration: 0.65 },
  { offset: 3.06, duration: 0.62 },
  { offset: 6.92, duration: 0.62 },
];
const SHOTGUN_RACK_SLICE = { offset: 2.12, duration: 0.35 };

const DRAG_BOOST_SLICES: ReadonlyArray<{ offset: number; duration: number }> = [
  { offset: 1.65, duration: 2.2 },
  { offset: 18.2, duration: 2.2 },
  { offset: 32.75, duration: 2.6 },
  { offset: 51.2, duration: 1.8 },
];

export function pickNextHypeCueIndex(
  prevIdx: number,
  count: number,
  rng: () => number = Math.random
): number {
  if (count <= 1) return 0;
  const safePrev = Number.isInteger(prevIdx) && prevIdx >= 0 && prevIdx < count ? prevIdx : -1;
  const raw = rng();
  const r = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  if (safePrev === -1) {
    return Math.floor(r * count);
  }
  const offset = 1 + Math.floor(r * (count - 1));
  return (safePrev + offset) % count;
}

const BGM_MELODY = [
  523, 0, 659, 784, 659, 880, 784, 659,
  587, 0, 698, 880, 784, 698, 659, 587,
  523, 659, 784, 1046, 880, 784, 659, 523,
  587, 698, 880, 988, 1046, 0, 784, 0,
];
const BGM_BASS = [
  131, 0, 131, 196, 147, 0, 147, 220,
  175, 0, 175, 262, 196, 0, 196, 147,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private echoSend: GainNode | null = null;
  private engOsc: OscillatorNode | null = null;
  private engGain: GainNode | null = null;
  private crowdSrc: AudioBufferSourceNode | null = null;
  private crowdGain: GainNode | null = null;
  private roarSrc: AudioBufferSourceNode | null = null;
  private roarGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private chantSrc: AudioBufferSourceNode | null = null;
  private chantGain: GainNode | null = null;
  private chantFilter: BiquadFilterNode | null = null;
  private soccerActive = false;
  private anthemRawPromise: Promise<ArrayBuffer | null> | null = null;
  private anthemBuffer: AudioBuffer | null = null;
  private anthemDecodePromise: Promise<AudioBuffer | null> | null = null;
  private anthemSrc: AudioBufferSourceNode | null = null;
  private anthemGain: GainNode | null = null;
  private anthemFallbackEl: HTMLAudioElement | null = null;
  private anthemFallbackTimer: number | null = null;
  private anthemSessionId = 0;
  private anthemEnabled = true;
  private anthemVolume = 0.82;
  private lastAnthemCueIdx = -1;
  private anthemDuckUntil = 0;
  private lobbyBgmGain: GainNode | null = null;
  private lobbyBgmFilter: BiquadFilterNode | null = null;
  private lobbyBgmDucked = false;
  private lobbyBgmRawPromise: Promise<ArrayBuffer | null> | null = null;
  private lobbyBgmBuffer: AudioBuffer | null = null;
  private lobbyBgmDecodePromise: Promise<AudioBuffer | null> | null = null;
  private lobbyBgmSrc: AudioBufferSourceNode | null = null;
  private lobbyBgmFallbackEl: HTMLAudioElement | null = null;
  private lobbyBgmWanted = false;
  private lobbyBgmSessionId = 0;
  private lobbyBgmVolume = 0.48;
  private lobbyBgmFailed = false;
  private lobbyBgmLastRetryMs = 0;

  private clipRawPromises = new Map<SfxKey, Promise<ArrayBuffer | null>>();
  private clipBuffers = new Map<SfxKey, AudioBuffer>();
  private clipDecodePromises = new Map<SfxKey, Promise<AudioBuffer | null>>();
  private shotgunIdx = 0;
  private dragIdx = 0;
  private roarIdx = 0;
  private applauseCooldown = 0;

  private drumCooldown = 0;
  private enabled = true;
  private bgmTimer = 0;
  private bgmIndex = 0;
  private gestureUnlocked = false;
  private pendingSoccerAudio = false;
  private vibrationEnabled = true;
  private backgroundSuspended = false;

  // Emote Music Track Engine (beat-exact sync for uploaded Fortnite emotes)
  private emoteRawPromises = new Map<string, Promise<ArrayBuffer | null>>();
  private emoteBuffers = new Map<string, AudioBuffer>();
  private emoteSrc: AudioBufferSourceNode | null = null;
  private emoteGain: GainNode | null = null;
  private emoteHtmlEl: HTMLAudioElement | null = null;
  private emoteActiveUrl: string | null = null;
  private emoteActiveStyle: string | null = null;
  private emoteSessionId = 0;
  private emoteStartCtxTime = 0;
  private emoteStartPerfMs = 0;
  private emoteDurationSec = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const storedVol = Number(window.localStorage.getItem(LOBBY_BGM_VOL_STORAGE_KEY));
        if (Number.isFinite(storedVol) && storedVol >= 0 && storedVol <= 1) {
          this.lobbyBgmVolume = storedVol;
        }
      } catch {
        // Ignore storage errors
      }
      const unlock = () => {
        const firstUnlock = !this.gestureUnlocked;
        this.gestureUnlocked = true;
        if (this.ctx && this.ctx.state === 'suspended' && this.enabled && !this.backgroundSuspended) {
          void this.ctx.resume().catch(() => {});
        }
        if (firstUnlock) {
          this.preloadCoreClips();
        }
        if (this.pendingSoccerAudio && !this.crowdSrc && this.enabled) {
          this.pendingSoccerAudio = false;
          this.startSoccerAudio();
        }
        if (this.lobbyBgmWanted && !this.lobbyBgmSrc && !this.lobbyBgmFallbackEl && this.enabled && !this.backgroundSuspended) {
          this.startLobbyBgm();
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('pointerup', unlock, { passive: true });
      window.addEventListener('click', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
      window.addEventListener('touchend', unlock, { passive: true });
    }
  }

  private hasUserGesture(): boolean {
    if (this.gestureUnlocked) return true;
    if (typeof navigator !== 'undefined') {
      const ua = (navigator as unknown as { userActivation?: { hasBeenActive?: boolean } }).userActivation;
      if (ua?.hasBeenActive) {
        this.gestureUnlocked = true;
        return true;
      }
    }
    return false;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      this.pendingSoccerAudio = false;
      this.stopEngine();
      this.stopSoccerAudio();
      this.stopGoalAnthem(0.05);
      this.stopEmoteTrack(0.05);
      this.stopLobbyBgmInternal(0.08, false);
    } else if (!this.backgroundSuspended) {
      if (this.ctx && this.ctx.state === 'suspended' && this.hasUserGesture()) {
        void this.ctx.resume().catch(() => {});
      }
      if (this.lobbyBgmWanted && this.hasUserGesture()) {
        this.startLobbyBgm();
      }
    }
  }

  setAnthemSettings(enabled: boolean, volume: number): void {
    this.anthemEnabled = enabled;
    const safeVol = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.82;
    this.anthemVolume = safeVol;
    if (!enabled) {
      this.stopGoalAnthem(0.06);
    }
  }

  setBackgroundSuspended(suspended: boolean): void {
    this.backgroundSuspended = suspended;
    if (suspended) {
      this.stopGoalAnthem(0.05);
      this.stopEmoteTrack(0.05);
      this.stopLobbyBgmInternal(0.05, false);
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.enabled) {
      if (this.ctx && this.ctx.state === 'suspended' && this.hasUserGesture()) {
        void this.ctx.resume().catch(() => {});
      }
      if (this.lobbyBgmWanted && this.hasUserGesture()) {
        this.startLobbyBgm();
      }
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.backgroundSuspended) return null;
    if (!this.hasUserGesture()) return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
        this.buildStadiumEchoBus(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private buildStadiumEchoBus(c: AudioContext): void {
    try {
      const send = c.createGain();
      send.gain.value = 0.28;
      const delay = c.createDelay(0.5);
      delay.delayTime.value = 0.135;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1750;
      const fb = c.createGain();
      fb.gain.value = 0.24;

      send.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(c.destination);
      this.echoSend = send;
    } catch {
      this.echoSend = null;
    }
  }

  private preloadClip(key: SfxKey): Promise<AudioBuffer | null> {
    if (typeof window === 'undefined') return Promise.resolve(null);
    const existing = this.clipBuffers.get(key);
    if (existing) return Promise.resolve(existing);

    let rawP = this.clipRawPromises.get(key);
    if (!rawP) {
      rawP = fetch(SFX_URLS[key])
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
      this.clipRawPromises.set(key, rawP);
    }

    const c = this.ctx;
    if (!c) return Promise.resolve(null);

    let decP = this.clipDecodePromises.get(key);
    if (!decP) {
      decP = rawP
        .then((arr) => (arr ? c.decodeAudioData(arr.slice(0)) : null))
        .then((decoded) => {
          if (decoded) this.clipBuffers.set(key, decoded);
          return decoded;
        })
        .catch(() => null);
      this.clipDecodePromises.set(key, decP);
    }
    return decP;
  }

  private preloadCoreClips(): void {
    this.preloadGoalAnthem();
    void this.preloadClip('roar');
    void this.preloadClip('chant');
    void this.preloadClip('applause');
    void this.preloadClip('cheer');
    void this.preloadClip('kick');
    void this.preloadClip('combo');
    void this.preloadClip('blaster');
    void this.preloadClip('whoosh');
    void this.preloadClip('shotgun');
    void this.preloadClip('drag');
  }

  async preloadCriticalAudio(timeoutMs = 1400): Promise<void> {
    if (typeof window === 'undefined') return;
    this.preloadCoreClips();
    const waitAll = Promise.allSettled([
      this.anthemRawPromise ?? Promise.resolve(null),
      this.clipRawPromises.get('kick') ?? Promise.resolve(null),
      this.clipRawPromises.get('cheer') ?? Promise.resolve(null),
      this.clipRawPromises.get('roar') ?? Promise.resolve(null),
    ]);
    await Promise.race([
      waitAll,
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  }

  private playClip(
    key: SfxKey,
    opts?: {
      offset?: number;
      duration?: number;
      volume?: number;
      rate?: number;
      fadeInSec?: number;
      fadeOutSec?: number;
      echo?: boolean;
    }
  ): boolean {
    const c = this.ensureContext();
    if (!c) return false;
    const buf = this.clipBuffers.get(key);
    if (!buf) {
      void this.preloadClip(key);
      return false;
    }
    try {
      const now = c.currentTime;
      const offset = Math.max(0, Math.min(Math.max(0, buf.duration - 0.08), opts?.offset ?? 0));
      const avail = Math.max(0.06, buf.duration - offset);
      const dur = Math.min(avail, Math.max(0.06, opts?.duration ?? avail));
      const vol = Math.max(0.01, Math.min(1, opts?.volume ?? 0.35));
      const rate = Math.max(0.6, Math.min(1.6, opts?.rate ?? 1));
      const fadeIn = Math.min(dur * 0.25, opts?.fadeInSec ?? 0.008);
      const fadeOut = Math.min(dur * 0.65, opts?.fadeOutSec ?? 0.12);
      const playSec = dur / rate;

      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol, now + fadeIn);
      gain.gain.setValueAtTime(vol, now + Math.max(fadeIn, playSec - fadeOut));
      gain.gain.exponentialRampToValueAtTime(0.0005, now + playSec);

      src.connect(gain);
      gain.connect(c.destination);
      if (opts?.echo && this.echoSend) {
        const wet = c.createGain();
        wet.gain.value = 0.22;
        gain.connect(wet);
        wet.connect(this.echoSend);
      }

      src.start(now, offset, dur + 0.02);
      src.stop(now + playSec + 0.03);
      return true;
    } catch {
      return false;
    }
  }

  private getDuckScale(): number {
    return typeof performance !== 'undefined' && performance.now() < this.anthemDuckUntil ? 0.15 : 1;
  }

  private applyAmbientDucking(fadeSec = 0.18): void {
    const c = this.ctx;
    if (!c) return;
    const duck = this.getDuckScale();
    const now = c.currentTime;
    if (this.crowdGain && this.crowdGain.gain.value > 0.0002) {
      this.crowdGain.gain.setTargetAtTime(Math.max(0.0001, (this.roarSrc ? 0.0001 : 0.006) * duck), now, fadeSec);
    }
    if (this.roarGain && this.roarGain.gain.value > 0.0002) {
      this.roarGain.gain.setTargetAtTime(Math.max(0.0001, 0.095 * duck), now, fadeSec);
    }
    if (this.chantGain && this.chantGain.gain.value > 0.0002) {
      this.chantGain.gain.setTargetAtTime(Math.max(0.0001, 0.048 * duck), now, fadeSec);
    }
    if (this.engGain && this.engGain.gain.value > 0.0002) {
      this.engGain.gain.setTargetAtTime(Math.max(0.0001, this.engGain.gain.value * duck), now, fadeSec);
    }
  }

  tone(
    freq: number,
    dur = 0.1,
    type: OscillatorType = 'square',
    vol = 0.07,
    slide = 0,
    jitter = 0,
    useEcho = false
  ): void {
    const c = this.ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const f = jitter ? freq * (1 + (Math.random() * 2 - 1) * jitter) : freq;
    const isHarsh = type === 'square' || type === 'sawtooth';
    osc.type = isHarsh && type === 'square' ? 'triangle' : type;
    osc.frequency.setValueAtTime(Math.max(20, f), now);
    if (slide !== 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, f + slide), now + dur);
    }
    const safeVol = isHarsh ? vol * 0.8 : vol;
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, safeVol), now + Math.min(0.014, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    if (isHarsh) {
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(3400, Math.max(540, f * 3.4)), now);
      lp.Q.value = 0.85;
      osc.connect(lp);
      lp.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(c.destination);
    if (useEcho && this.echoSend) {
      gain.connect(this.echoSend);
    }
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  noise(dur = 0.2, freq = 800, vol = 0.08, q = 1.2, useEcho = false): void {
    const c = this.ensureContext();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    if (useEcho && this.echoSend) {
      gain.connect(this.echoSend);
    }
    src.start();
  }

  setVibrationEnabled(on: boolean): void {
    this.vibrationEnabled = on;
  }

  haptic = (ms: number | number[] = 15): void => {
    if (!this.enabled || !this.vibrationEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore vibration permission restrictions
    }
  };

  click = (): void => {
    this.tone(760, 0.045, 'sine', 0.055, 220, 0.03);
    this.tone(420, 0.035, 'triangle', 0.03, 90);
  };

  jump = (): void => {
    this.tone(290, 0.14, 'sine', 0.075, 320, 0.05);
    this.tone(540, 0.08, 'triangle', 0.03, 180);
  };

  land = (): void => {
    this.tone(95, 0.065, 'sine', 0.045, -52);
    this.noise(0.035, 310, 0.022);
  };

  step = (): void => this.noise(0.04, 340, 0.026);

  kick = (power = 1): void => {
    const boost = Math.min(1.4, Math.max(0.8, power));
    const played = this.playClip('kick', {
      offset: 0.06,
      duration: 0.7,
      volume: Math.min(0.55, 0.34 * boost),
      rate: 0.94 + Math.random() * 0.12,
      fadeOutSec: 0.14,
    });
    // Low sine thump gives weighty boot contact underneath the leather snap
    this.tone(150 * boost, 0.11, 'sine', played ? 0.1 : 0.17, -105, 0.05);
    if (!played) {
      this.tone(235 * boost, 0.07, 'triangle', 0.09, -150);
      this.noise(0.055, 920, 0.08, 1.4);
    }
    this.haptic(18);
  };

  header = (): void => {
    this.tone(112, 0.11, 'sine', 0.14, -66, 0.05);
    this.tone(185, 0.05, 'triangle', 0.06, -95);
    this.noise(0.045, 380, 0.045, 0.9);
    this.haptic(14);
  };

  powerKick = (): void => {
    const played = this.playClip('blaster', {
      offset: 0.03,
      duration: 0.65,
      volume: 0.24,
      rate: 0.96,
      fadeOutSec: 0.16,
      echo: true,
    });
    this.playClip('kick', { offset: 0.06, duration: 0.65, volume: 0.42, rate: 0.9, fadeOutSec: 0.14 });
    this.tone(205, 0.22, 'sine', played ? 0.14 : 0.21, -170, 0.03, true);
    if (!played) {
      this.tone(330, 0.18, 'sawtooth', 0.09, -240, 0.04, true);
      this.noise(0.18, 1450, 0.12, 0.9, true);
    }
    this.haptic([24, 18, 28]);
  };

  clang = (): void => {
    this.tone(520, 0.42, 'triangle', 0.12, -18, 0.015, true);
    this.tone(780, 0.38, 'sine', 0.1, -24, 0.015, true);
    this.tone(1180, 0.28, 'sine', 0.06, -45, 0.02, true);
    this.noise(0.04, 2400, 0.05, 1.5, true);
    this.haptic(28);
  };

  bump = (): void => {
    this.tone(165, 0.095, 'sine', 0.095, -75, 0.04);
    this.noise(0.055, 520, 0.055, 1.1);
    window.setTimeout(() => this.tone(245, 0.075, 'triangle', 0.05, -60), 38);
  };

  iceCrack = (): void => {
    this.noise(0.14, 3400, 0.085, 2.2, true);
    this.tone(1680, 0.08, 'triangle', 0.07, 520);
    window.setTimeout(() => this.noise(0.12, 2600, 0.07, 1.8), 60);
    this.haptic(15);
  };

  bomb = (): void => {
    this.tone(118, 0.36, 'sawtooth', 0.14, -90);
    this.tone(76, 0.42, 'sine', 0.18, -50);
    this.noise(0.38, 360, 0.18);
    this.noise(0.22, 1200, 0.09);
    this.haptic([35, 30, 45]);
  };

  whistle = (): void => {
    const c = this.ensureContext();
    if (!c) return;
    try {
      const now = c.currentTime;
      const dur = 0.34;
      const o1 = c.createOscillator();
      const o2 = c.createOscillator();
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      const mainGain = c.createGain();

      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(2650, now);
      o2.frequency.setValueAtTime(2830, now);
      o1.frequency.linearRampToValueAtTime(2740, now + dur);

      lfo.type = 'sine';
      lfo.frequency.value = 38;
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(o1.frequency);
      lfoGain.connect(o2.frequency);

      mainGain.gain.setValueAtTime(0.001, now);
      mainGain.gain.linearRampToValueAtTime(0.068, now + 0.025);
      mainGain.gain.setValueAtTime(0.068, now + dur - 0.06);
      mainGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      o1.connect(mainGain);
      o2.connect(mainGain);
      mainGain.connect(c.destination);
      if (this.echoSend) mainGain.connect(this.echoSend);

      lfo.start(now);
      o1.start(now);
      o2.start(now);
      lfo.stop(now + dur);
      o1.stop(now + dur);
      o2.stop(now + dur);
    } catch {
      this.tone(2650, 0.16, 'sine', 0.065, 130);
    }
  };

  crowd = (forPlayer = true): void => {
    if (forPlayer) {
      const playedCheer = this.playClip('cheer', {
        offset: 0.12,
        duration: 4.5,
        volume: 0.24,
        fadeInSec: 0.06,
        fadeOutSec: 1.0,
        echo: true,
      });
      if (!playedCheer) {
        this.noise(1.45, 800, 0.16, 0.75, true);
        this.noise(0.95, 1650, 0.085, 0.9, true);
      }
      [523, 659, 784, 1046].forEach((f, i) =>
        window.setTimeout(() => this.tone(f, 0.3, 'triangle', playedCheer ? 0.055 : 0.095, 32, 0.01, true), i * 75)
      );
    } else {
      const roarOffsets = [1.5, 6.2, 11.4];
      const off = roarOffsets[this.roarIdx++ % roarOffsets.length];
      const playedRoar = this.playClip('roar', {
        offset: off,
        duration: 2.8,
        volume: 0.2,
        fadeInSec: 0.08,
        fadeOutSec: 0.75,
        echo: true,
      });
      if (!playedRoar) {
        this.noise(1.25, 760, 0.13, 0.75, true);
      }
      this.tone(310, 0.38, 'sawtooth', 0.05, -90, 0, true);
    }
    this.haptic([25, 40, 35]);
  };

  countdownBeep = (secsLeft: number): void => {
    const pitch = 640 + Math.max(0, 5 - secsLeft) * 115;
    this.tone(pitch, secsLeft <= 1 ? 0.24 : 0.11, 'triangle', 0.085, secsLeft <= 1 ? 80 : 0, 0, true);
  };

  /**
   * Enthusiastic stadium crowd 5-second countdown:
   * layered crowd swell, rhythmic clap/drum hit, rising brassy chord, and optional Arabic speech chant.
   */
  crowdCountdown = (secsLeft: number): void => {
    if (!this.enabled || this.backgroundSuspended) return;
    const clamped = Math.max(1, Math.min(5, Math.round(secsLeft)));
    const hype = (6 - clamped) / 5; // 0.2 -> 1.0
    const isFinal = clamped === 1;

    // 1) Crowd chant burst swell (real stadium MP3 layer if loaded)
    const playedRoar = this.playClip('roar', {
      offset: 1.0 + (5 - clamped) * 0.65,
      duration: isFinal ? 0.92 : 0.62,
      volume: 0.18 + hype * 0.14,
      rate: 0.98 + hype * 0.14,
      fadeInSec: 0.05,
      fadeOutSec: 0.26,
      echo: true,
    });
    if (!playedRoar) {
      this.noise(0.45, 920 + hype * 650, 0.1 + hype * 0.06, 0.85, true);
    }

    // 2) Stadium rhythmic clap + low drum punch
    this.playClip('applause', {
      offset: 0.18,
      duration: 0.42,
      volume: 0.15 + hype * 0.1,
      rate: 1.0 + hype * 0.08,
      fadeOutSec: 0.14,
    });
    this.tone(92 + hype * 24, 0.16, 'sine', 0.13 + hype * 0.06, -48);

    // 3) Rising harmonic countdown tone (stadium organ/horn)
    const note = [0, 587.33, 523.25, 440, 392, 349.23][clamped] ?? 440;
    this.tone(note, isFinal ? 0.34 : 0.19, 'triangle', 0.095 + hype * 0.04, isFinal ? 90 : 20, 0.015, true);
    if (isFinal) {
      this.tone(note * 1.5, 0.32, 'sine', 0.065, 60, 0.02, true);
    }

    // 4) Enthusiastic Arabic spoken countdown ("خمسة.. أربعة.. ثلاثة.. اثنان.. واحد!") when supported
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const words = ['', 'واحِد!', 'اثْنان!', 'ثَلاثة!', 'أَرْبَعة!', 'خَمْسة!'];
        const utter = new SpeechSynthesisUtterance(words[clamped]);
        utter.lang = 'ar-SA';
        utter.rate = 1.28 + hype * 0.18;
        utter.pitch = 1.12 + hype * 0.25;
        utter.volume = Math.min(0.85, 0.55 + hype * 0.25);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore browsers blocking speechSynthesis
      }
    }
    this.haptic(isFinal ? [25, 20, 35] : 16);
  };

  fireworks = (): void => {
    [0, 140, 300, 480].forEach((delay, idx) => {
      window.setTimeout(() => {
        this.tone(420 + idx * 90, 0.12, 'sine', 0.06, 520, 0.06, true);
        window.setTimeout(() => this.noise(0.24, 1800 + idx * 320, 0.09, 0.8, true), 95);
      }, delay);
    });
  };

  emote = (kind: 'laugh' | 'angry' | 'clap' | 'fire' | 'shield'): void => {
    if (kind === 'laugh') {
      [0, 65, 130].forEach((d, i) => window.setTimeout(() => this.tone(587 + i * 110, 0.06, 'sine', 0.055, 85), d));
    } else if (kind === 'angry') {
      this.tone(175, 0.18, 'triangle', 0.075, -48);
      this.tone(220, 0.14, 'sine', 0.045, -55);
    } else if (kind === 'clap') {
      const played = this.playClip('applause', { offset: 0.2, duration: 1.4, volume: 0.26, fadeOutSec: 0.35 });
      if (!played) {
        [0, 90, 180].forEach((d) => window.setTimeout(() => this.noise(0.05, 1900, 0.06, 1.1), d));
      }
    } else if (kind === 'shield') {
      this.tone(330, 0.12, 'triangle', 0.065, 180);
      window.setTimeout(() => this.tone(494, 0.14, 'sine', 0.06, 110), 55);
    } else {
      this.tone(523, 0.13, 'triangle', 0.065, 392);
    }
  };

  jumpPad = (): void => {
    const played = this.playClip('whoosh', {
      offset: 0.04,
      duration: 0.75,
      volume: 0.26,
      rate: 1.15,
      fadeOutSec: 0.18,
    });
    this.tone(240, 0.18, 'sine', played ? 0.065 : 0.1, 680);
    this.tone(520, 0.14, 'triangle', 0.055, 580);
    if (!played) {
      this.noise(0.12, 1400, 0.045);
    }
  };

  streak = (): void => {
    this.playClip('combo', { offset: 0.02, duration: 0.95, volume: 0.32, fadeOutSec: 0.2, echo: true });
    [523, 659, 784, 1046].forEach((f, i) =>
      window.setTimeout(() => this.tone(f, 0.2, 'triangle', 0.055, 36, 0, true), i * 65)
    );
    this.haptic([15, 25, 20]);
  };

  turfBounce = (): void => {
    this.tone(145, 0.075, 'sine', 0.11, -55);
    this.noise(0.04, 380, 0.04);
  };

  bombBeep = (): void => {
    this.tone(880, 0.065, 'triangle', 0.065, 45);
  };

  spark = (): void => {
    this.noise(0.055, 2900, 0.032);
  };

  shoot = (w: number): void => {
    if (w === 0) {
      // Crisp Tactical Pistol: tight sub punch + dry bandpass crack
      this.tone(190, 0.06, 'sine', 0.11, -125, 0.05);
      this.tone(420, 0.032, 'triangle', 0.05, -240, 0.04);
      this.noise(0.048, 1950, 0.095, 1.4);
      this.haptic(10);
    } else if (w === 1) {
      // Punchy Tactical Assault Rifle: low thump + crisp supersonic snap
      this.tone(142, 0.075, 'sine', 0.125, -96, 0.05);
      this.tone(290, 0.045, 'triangle', 0.065, -175, 0.04);
      this.noise(0.072, 1180, 0.115, 1.1);
      this.haptic(14);
    } else if (w === 2) {
      // M1014 Shotgun - rotate 3 punchy MP3 slices + sub chest thump
      const slice = SHOTGUN_SLICES[this.shotgunIdx++ % SHOTGUN_SLICES.length];
      const played = this.playClip('shotgun', {
        offset: slice.offset,
        duration: slice.duration,
        volume: 0.4,
        rate: 0.97 + Math.random() * 0.06,
        fadeOutSec: 0.14,
      });
      this.tone(102, 0.16, 'sine', played ? 0.1 : 0.16, -72);
      if (!played) {
        this.tone(155, 0.14, 'triangle', 0.13, -110, 0.04);
        this.noise(0.15, 680, 0.15, 0.9);
      }
      this.haptic(24);
    } else if (w === 5) {
      // Plasma-X Blaster
      const played = this.playClip('blaster', {
        offset: 0.02,
        duration: 0.72,
        volume: 0.34,
        rate: 0.98 + Math.random() * 0.08,
        fadeOutSec: 0.14,
      });
      if (!played) {
        this.tone(580, 0.15, 'triangle', 0.095, -420, 0.03);
        this.tone(140, 0.12, 'sine', 0.1, -92);
        this.noise(0.1, 2200, 0.085, 1.2);
      }
      this.haptic(20);
    } else if (w === 4) {
      // Tactical Knife / Whoosh
      const played = this.playClip('whoosh', {
        offset: 0.05,
        duration: 0.55,
        volume: 0.34,
        rate: 1.08,
        fadeOutSec: 0.12,
      });
      if (!played) {
        this.noise(0.09, 2100, 0.09);
      }
      this.haptic(12);
    } else {
      // SMG / Sniper crisp echo boom
      this.tone(w === 3 ? 115 : 165, w === 3 ? 0.2 : 0.065, 'sine', 0.13, -88, 0.04, w === 3);
      this.tone(w === 3 ? 320 : 280, w === 3 ? 0.1 : 0.04, 'triangle', 0.075, -190, 0.04, w === 3);
      this.noise(w === 3 ? 0.18 : 0.058, w === 3 ? 880 : 1450, 0.12, 1.1, w === 3);
      this.haptic(w === 3 ? 22 : 12);
    }
  };

  hit = (): void => {
    this.tone(1040, 0.05, 'sine', 0.085, -340, 0.05);
    this.haptic(12);
  };

  telegraph = (): void => this.tone(660, 0.18, 'sine', 0.045, 290);

  pickup = (): void => {
    const played = this.playClip('combo', {
      offset: 0.02,
      duration: 0.85,
      volume: 0.26,
      rate: 1.06,
      fadeOutSec: 0.16,
    });
    this.tone(660, 0.08, 'sine', played ? 0.035 : 0.075, 140);
    if (!played) {
      window.setTimeout(() => this.tone(880, 0.09, 'sine', 0.075, 140), 55);
      window.setTimeout(() => this.tone(1320, 0.13, 'triangle', 0.08, 120), 115);
    }
    this.haptic(14);
  };

  boost = (): void => {
    const slice = DRAG_BOOST_SLICES[this.dragIdx++ % DRAG_BOOST_SLICES.length];
    const played = this.playClip('drag', {
      offset: slice.offset,
      duration: slice.duration,
      volume: 0.24,
      fadeInSec: 0.05,
      fadeOutSec: 0.42,
    });
    this.tone(190, 0.28, 'triangle', played ? 0.048 : 0.09, 440);
    if (!played) {
      this.tone(360, 0.24, 'sine', 0.06, 520);
      this.noise(0.24, 1650, 0.065, 1.0);
    }
    this.haptic(20);
  };

  horn = (): void => {
    this.tone(392, 0.14, 'triangle', 0.075);
    window.setTimeout(() => this.tone(523, 0.2, 'triangle', 0.075), 110);
  };

  drift = (): void => {
    this.noise(0.085, 2400, 0.042, 1.8);
    this.tone(280, 0.06, 'sine', 0.015, 65);
  };
  beep = (hi: boolean): void => this.tone(hi ? 880 : 440, hi ? 0.25 : 0.1, 'triangle', 0.09);

  reload = (): void => {
    const played = this.playClip('shotgun', {
      offset: SHOTGUN_RACK_SLICE.offset,
      duration: SHOTGUN_RACK_SLICE.duration,
      volume: 0.28,
      fadeOutSec: 0.08,
    });
    this.noise(0.06, 980, played ? 0.03 : 0.06);
    this.tone(210, 0.07, 'triangle', 0.045);
    window.setTimeout(() => {
      this.tone(310, 0.07, 'triangle', 0.055);
      this.noise(0.05, 1650, 0.05);
    }, 580);
  };

  win = (): void => {
    this.playClip('applause', {
      offset: 0.05,
      duration: 2.8,
      volume: 0.28,
      fadeInSec: 0.05,
      fadeOutSec: 0.75,
      echo: true,
    });
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      window.setTimeout(() => this.tone(f, 0.28, 'triangle', 0.085, 0, 0, true), i * 85)
    );
  };

  error = (): void => this.tone(185, 0.18, 'triangle', 0.065, -55);

  preloadGoalAnthem(): void {
    if (typeof window === 'undefined') return;
    if (!this.anthemRawPromise) {
      this.anthemRawPromise = fetch(GOAL_ANTHEM_URL)
        .then((res) => (res.ok ? res : fetch(GOAL_ANTHEM_FALLBACK_URL)))
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
    }
    const c = this.ctx;
    if (c && !this.anthemBuffer && !this.anthemDecodePromise) {
      this.anthemDecodePromise = this.anthemRawPromise
        .then((arr) => {
          if (!arr) return null;
          return c.decodeAudioData(arr.slice(0));
        })
        .then((decoded) => {
          if (decoded) this.anthemBuffer = decoded;
          return decoded;
        })
        .catch(() => null);
    }
  }

  goalExplosionBlast = (): void => {
    this.tone(58, 0.36, 'sine', 0.16, -24);
    this.tone(116, 0.24, 'triangle', 0.12, -40);
    this.noise(0.28, 1250, 0.085);
    this.haptic(65);
  };

  playGoalAnthem(opts?: {
    totalSec?: number;
    holdEndSec?: number;
    volume?: number;
    audioUrlOverride?: string | null;
  }): void {
    if (!this.enabled || !this.anthemEnabled || this.backgroundSuspended) return;
    this.stopGoalAnthem(0.03);

    const overrideUrl = opts?.audioUrlOverride?.trim() || null;
    this.lastAnthemCueIdx = pickNextHypeCueIndex(this.lastAnthemCueIdx, ANTHEM_CUES.length);
    const cue = ANTHEM_CUES[this.lastAnthemCueIdx];

    const totalSec = Math.max(1.8, opts?.totalSec ?? cue.duration);
    const defaultHold = Math.max(0.85, totalSec - 1.5);
    const holdEndSec = Math.max(0.8, Math.min(totalSec - 0.35, opts?.holdEndSec ?? defaultHold));
    const peakVolume = Math.max(0.05, Math.min(0.95, (opts?.volume ?? 0.72) * this.anthemVolume));
    const session = ++this.anthemSessionId;

    this.anthemDuckUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + totalSec * 1000;
    this.applyAmbientDucking(0.14);

    if (overrideUrl) {
      const c = this.ensureContext();
      const startOverrideDecoded = (buf: AudioBuffer) => {
        if (this.anthemSessionId !== session || !this.enabled || !this.anthemEnabled || this.backgroundSuspended || !c) {
          return;
        }
        try {
          const src = c.createBufferSource();
          src.buffer = buf;
          const gain = c.createGain();
          const now = c.currentTime;
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(peakVolume, now + 0.08);
          gain.gain.setValueAtTime(peakVolume, now + holdEndSec);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + totalSec);
          src.connect(gain);
          gain.connect(c.destination);
          const safeOffset = buf.duration > totalSec + 1.5 ? Math.min(buf.duration - totalSec - 0.4, 0.8) : 0;
          src.start(now, safeOffset, totalSec + 0.1);
          src.stop(now + totalSec + 0.04);
          src.onended = () => {
            if (this.anthemSrc === src) {
              this.anthemSrc = null;
              this.anthemGain = null;
            }
            if (this.anthemSessionId === session) {
              this.anthemDuckUntil = 0;
              this.applyAmbientDucking(0.25);
            }
          };
          this.anthemSrc = src;
          this.anthemGain = gain;
        } catch {
          // ignore
        }
      };

      const cached = this.emoteBuffers.get(overrideUrl);
      if (c && cached) {
        startOverrideDecoded(cached);
        return;
      }
      if (c) {
        void this.loadEmoteRaw(overrideUrl).then(async (raw) => {
          if (!raw || this.anthemSessionId !== session) return;
          try {
            const decoded = await c.decodeAudioData(raw.slice(0));
            this.emoteBuffers.set(overrideUrl, decoded);
            startOverrideDecoded(decoded);
          } catch {
            // ignore decode failure
          }
        });
        return;
      }
      try {
        const el = new Audio(overrideUrl);
        this.anthemFallbackEl = el;
        el.volume = peakVolume;
        void el.play().catch(() => {});
        const stopAt = performance.now() + totalSec * 1000;
        this.anthemFallbackTimer = window.setInterval(() => {
          if (this.anthemSessionId !== session || performance.now() >= stopAt) {
            this.stopGoalAnthem(0.02);
          }
        }, 50);
        return;
      } catch {
        // fall through to default anthem
      }
    }

    this.preloadGoalAnthem();
    const c = this.ensureContext();
    if (c && this.anthemBuffer) {
      try {
        const src = c.createBufferSource();
        src.buffer = this.anthemBuffer;
        const gain = c.createGain();
        const now = c.currentTime;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakVolume, now + 0.08);
        gain.gain.setValueAtTime(peakVolume, now + holdEndSec);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + totalSec);

        src.connect(gain);
        gain.connect(c.destination);
        if (this.echoSend) {
          const wet = c.createGain();
          wet.gain.value = 0.16;
          gain.connect(wet);
          wet.connect(this.echoSend);
        }

        const startOffset = Math.min(
          Math.max(0, this.anthemBuffer.duration - totalSec - 0.1),
          cue.offset
        );
        src.start(now, startOffset, totalSec + 0.1);
        src.stop(now + totalSec + 0.04);
        src.onended = () => {
          if (this.anthemSrc === src) {
            this.anthemSrc = null;
            this.anthemGain = null;
          }
          if (this.anthemSessionId === session) {
            this.anthemDuckUntil = 0;
            this.applyAmbientDucking(0.25);
          }
        };
        this.anthemSrc = src;
        this.anthemGain = gain;
        return;
      } catch {
        // Fallback to HTMLAudioElement below
      }
    }

    if (c && !this.anthemBuffer) {
      this.preloadGoalAnthem();
    }

    try {
      const audio = this.anthemFallbackEl ?? new Audio(GOAL_ANTHEM_URL);
      this.anthemFallbackEl = audio;
      audio.preload = 'auto';
      audio.loop = false;
      audio.onerror = () => {
        if (audio.src && !audio.src.includes('Zack_Editz')) {
          audio.src = GOAL_ANTHEM_FALLBACK_URL;
        }
      };
      audio.currentTime = cue.offset;
      audio.volume = 0.01;
      const startedAt = performance.now();

      const tickEnvelope = () => {
        if (this.anthemSessionId !== session || !this.enabled || !this.anthemEnabled || this.backgroundSuspended) {
          this.stopGoalAnthem(0.02);
          return;
        }
        const elapsed = (performance.now() - startedAt) / 1000;
        const env = computeGoalAnthemEnvelope({
          elapsedSec: elapsed,
          fadeInSec: 0.08,
          holdEndSec,
          totalSec,
        });
        audio.volume = Math.max(0, Math.min(1, env * peakVolume));
        if (elapsed >= totalSec) {
          this.stopGoalAnthem(0.01);
        }
      };

      void audio.play().catch(() => {});
      this.anthemFallbackTimer = window.setInterval(tickEnvelope, 32);
    } catch {
      // Audio playback blocked gracefully
    }
  }

  stopGoalAnthem(fadeSec = 0.08): void {
    this.anthemSessionId++;
    this.anthemDuckUntil = 0;
    this.applyAmbientDucking(0.25);
    if (this.anthemFallbackTimer !== null) {
      window.clearInterval(this.anthemFallbackTimer);
      this.anthemFallbackTimer = null;
    }
    if (this.anthemFallbackEl) {
      try {
        this.anthemFallbackEl.pause();
        this.anthemFallbackEl.volume = 0;
      } catch {
        // ignore
      }
    }
    if (this.anthemSrc && this.anthemGain && this.ctx) {
      const src = this.anthemSrc;
      const gain = this.anthemGain;
      this.anthemSrc = null;
      this.anthemGain = null;
      try {
        const now = this.ctx.currentTime;
        const safeFade = Math.max(0.02, fadeSec);
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0005, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + safeFade);
        src.stop(now + safeFade + 0.02);
      } catch {
        try {
          src.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  private startRoarLoop(c: AudioContext, buf: AudioBuffer): void {
    if (!this.soccerActive || !this.enabled || this.roarSrc) return;
    try {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1450;
      filter.Q.value = 0.7;

      const gain = c.createGain();
      gain.gain.value = 0.078 * this.getDuckScale();

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      if (this.echoSend) {
        const wet = c.createGain();
        wet.gain.value = 0.14;
        gain.connect(wet);
        wet.connect(this.echoSend);
      }
      src.start(0, Math.random() * Math.max(0.5, buf.duration - 2));
      this.roarSrc = src;
      this.crowdFilter = filter;
      this.roarGain = gain;

      // Smoothly silence synth rumble bed once real stadium crowd MP3 kicks in
      if (this.crowdGain) {
        this.crowdGain.gain.setTargetAtTime(0.0001, c.currentTime, 0.25);
      }
    } catch {
      this.roarSrc = null;
      this.roarGain = null;
      this.crowdFilter = null;
    }
  }

  private startChantLoop(c: AudioContext, buf: AudioBuffer): void {
    if (!this.soccerActive || !this.enabled || this.chantSrc) return;
    try {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1850;
      filter.Q.value = 0.7;

      const gain = c.createGain();
      gain.gain.value = 0.042 * this.getDuckScale();

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(0, Math.random() * Math.max(1, buf.duration - 2));
      this.chantSrc = src;
      this.chantFilter = filter;
      this.chantGain = gain;
    } catch {
      this.chantSrc = null;
      this.chantFilter = null;
      this.chantGain = null;
    }
  }

  startSoccerAudio(): void {
    this.stopSoccerAudio();
    this.preloadGoalAnthem();
    if (!this.enabled) return;
    if (!this.hasUserGesture()) {
      this.pendingSoccerAudio = true;
      return;
    }
    this.pendingSoccerAudio = false;
    this.soccerActive = true;
    const c = this.ensureContext();
    if (!c) return;
    this.preloadCoreClips();
    void this.preloadClip('cheer');
    void this.preloadClip('applause');
    void this.preloadClip('roar').then((decoded) => {
      if (decoded && this.ctx) {
        this.startRoarLoop(this.ctx, decoded);
      }
    });
    void this.preloadClip('chant').then((decoded) => {
      if (decoded && this.ctx) {
        this.startChantLoop(this.ctx, decoded);
      }
    });

    try {
      // Gentle warm fallback bed only until real stadium crowd MP3 buffer finishes decoding
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.45;
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.7;

      const gain = c.createGain();
      gain.gain.value = 0.006;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start();

      this.crowdSrc = src;
      this.crowdGain = gain;
      this.drumCooldown = 0.5;
      this.applauseCooldown = 2.8;
    } catch {
      this.stopSoccerAudio();
    }
  }

  updateSoccerAudio(
    dt: number,
    intensity01: number,
    timeLeft: number,
    paused: boolean,
    dynamics?: CrowdMatchDynamics
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duck = this.getDuckScale();
    const clampedIntensity = Math.max(0, Math.min(1, dynamics?.intensity01 ?? intensity01));
    const tempoMul = dynamics?.tempoMul ?? (0.96 + clampedIntensity * 0.16);
    const pulseInterval = dynamics?.pulseIntervalSec ?? (0.78 - clampedIntensity * 0.44);
    const highDanger = dynamics?.isHighDanger ?? (clampedIntensity > 0.65 || (timeLeft > 0 && timeLeft <= 18));
    const active = this.enabled && !paused && !this.backgroundSuspended;

    if (this.crowdGain) {
      const bedGain = active && !this.roarSrc ? (0.005 + clampedIntensity * 0.012) * duck : 0.0001;
      this.crowdGain.gain.setTargetAtTime(bedGain, now, 0.14);
    }

    if (this.roarGain) {
      const roarTarget = active ? (0.068 + clampedIntensity * 0.145) * duck : 0.0001;
      this.roarGain.gain.setTargetAtTime(roarTarget, now, 0.14);
    }
    if (this.crowdFilter) {
      this.crowdFilter.frequency.setTargetAtTime(1150 + clampedIntensity * 2300, now, 0.18);
    }
    if (this.roarSrc) {
      this.roarSrc.playbackRate.setTargetAtTime(Math.max(0.94, Math.min(1.16, tempoMul)), now, 0.25);
    }

    if (this.chantGain) {
      const chantTarget = active ? (0.034 + clampedIntensity * 0.078) * duck : 0.0001;
      this.chantGain.gain.setTargetAtTime(chantTarget, now, 0.16);
    }
    if (this.chantFilter) {
      this.chantFilter.frequency.setTargetAtTime(1600 + clampedIntensity * 1500, now, 0.2);
    }
    if (this.chantSrc) {
      this.chantSrc.playbackRate.setTargetAtTime(0.96 + (tempoMul - 1) * 0.65, now, 0.25);
    }

    if (active) {
      this.applauseCooldown -= dt;
      if (duck >= 0.99 && highDanger && this.applauseCooldown <= 0) {
        this.applauseCooldown = clampedIntensity > 0.78 ? 6.2 : 8.8;
        this.playClip('applause', {
          offset: 0.12,
          duration: 2.3,
          volume: 0.15 + clampedIntensity * 0.08,
          rate: 0.98 + clampedIntensity * 0.08,
          fadeOutSec: 0.65,
          echo: true,
        });
      }
      if (highDanger || (timeLeft > 0 && timeLeft <= 22)) {
        this.drumCooldown -= dt;
        if (this.drumCooldown <= 0) {
          this.drumCooldown = Math.max(0.32, pulseInterval);
          this.tone(84 + clampedIntensity * 14, 0.11, 'sine', (0.036 + clampedIntensity * 0.03) * duck, -42);
        }
      }
    }
  }

  stopSoccerAudio(): void {
    this.pendingSoccerAudio = false;
    this.soccerActive = false;
    this.stopGoalAnthem(0.06);
    if (this.crowdSrc) {
      try {
        this.crowdSrc.stop();
        this.crowdSrc.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.crowdSrc = null;
      this.crowdGain = null;
    }
    if (this.roarSrc) {
      try {
        this.roarSrc.stop();
        this.roarSrc.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.roarSrc = null;
      this.roarGain = null;
      this.crowdFilter = null;
    }
    if (this.chantSrc) {
      try {
        this.chantSrc.stop();
        this.chantSrc.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.chantSrc = null;
      this.chantGain = null;
      this.chantFilter = null;
    }
  }

  startEngine(): void {
    this.stopEngine();
    const c = this.ensureContext();
    if (!c) return;
    void this.preloadClip('drag');
    void this.preloadClip('combo');
    void this.preloadClip('applause');
    this.engOsc = c.createOscillator();
    this.engGain = c.createGain();
    const f = c.createBiquadFilter();
    this.engOsc.type = 'sawtooth';
    this.engOsc.frequency.value = 55;
    f.type = 'lowpass';
    f.frequency.value = 320;
    this.engGain.gain.value = 0.034;
    this.engOsc.connect(f);
    f.connect(this.engGain);
    this.engGain.connect(c.destination);
    this.engOsc.start();
  }

  updateEngine(speed: number, boostTimer: number, paused: boolean): void {
    if (!this.engOsc || !this.engGain || !this.ctx) return;
    const duck = this.getDuckScale();
    this.engOsc.frequency.setTargetAtTime(
      50 + speed * 3.8 + (boostTimer > 0 ? 38 : 0),
      this.ctx.currentTime,
      0.045
    );
    this.engGain.gain.setTargetAtTime(
      this.enabled && !paused ? Math.min(0.05, 0.028 + speed * 0.0007) * duck : 0.0001,
      this.ctx.currentTime,
      0.05
    );
  }

  stopEngine(): void {
    if (this.engOsc) {
      try {
        this.engOsc.stop();
        this.engOsc.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      this.engOsc = null;
      this.engGain = null;
    }
  }

  private loadEmoteRaw(url: string): Promise<ArrayBuffer | null> {
    const existing = this.emoteRawPromises.get(url);
    if (existing) return existing;
    const p = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
    this.emoteRawPromises.set(url, p);
    return p;
  }

  preloadEmoteTrack(url?: string): void {
    if (!url || typeof window === 'undefined') return;
    void this.loadEmoteRaw(url);
  }

  isEmoteTrackPlaying(): boolean {
    return this.emoteActiveStyle !== null;
  }

  getEmoteTrackTime(fallbackElapsed: number): number {
    if (this.emoteHtmlEl && !this.emoteHtmlEl.paused && Number.isFinite(this.emoteHtmlEl.currentTime)) {
      return this.emoteHtmlEl.currentTime;
    }
    if (this.emoteSrc && this.ctx && this.emoteDurationSec > 0) {
      const dt = Math.max(0, this.ctx.currentTime - this.emoteStartCtxTime);
      return dt % this.emoteDurationSec;
    }
    if (this.emoteActiveStyle && this.emoteStartPerfMs > 0) {
      return Math.max(0, (performance.now() - this.emoteStartPerfMs) / 1000);
    }
    return fallbackElapsed;
  }

  stopEmoteTrack(fadeSec = 0.14): void {
    this.emoteSessionId++;
    this.emoteActiveUrl = null;
    this.emoteActiveStyle = null;
    this.emoteStartPerfMs = 0;
    if (this.emoteSrc && this.emoteGain && this.ctx) {
      const src = this.emoteSrc;
      const gain = this.emoteGain;
      this.emoteSrc = null;
      this.emoteGain = null;
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.03, fadeSec));
        src.stop(now + Math.max(0.04, fadeSec + 0.02));
      } catch {
        // Ignore already-stopped source
      }
    }
    if (this.emoteHtmlEl) {
      const el = this.emoteHtmlEl;
      this.emoteHtmlEl = null;
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore HTML audio pause error
      }
    }
  }

  playEmoteTrack(style: string, audioUrl?: string, opts?: { volume?: number; loop?: boolean; durationSec?: number }): void {
    if (this.emoteActiveStyle === style && this.emoteActiveUrl === (audioUrl ?? null)) {
      return;
    }
    this.stopEmoteTrack(0.08);
    this.emoteActiveStyle = style;
    this.emoteActiveUrl = audioUrl ?? null;
    this.emoteStartPerfMs = performance.now();
    this.emoteDurationSec = opts?.durationSec ?? 0;

    if (!this.enabled || this.backgroundSuspended) return;

    // Synthesized festive arcade stinger for classic emotes without custom MP3 tracks
    if (!audioUrl) {
      if (style === 'sui') {
        this.tone(523, 0.16, 'triangle', 0.11, 220);
        setTimeout(() => { if (this.emoteActiveStyle === 'sui') this.tone(784, 0.28, 'sawtooth', 0.08, 120); }, 180);
      } else if (style === 'backflip') {
        this.tone(330, 0.26, 'sine', 0.09, 520);
        setTimeout(() => { if (this.emoteActiveStyle === 'backflip') this.tone(880, 0.24, 'triangle', 0.1, -180); }, 340);
      } else if (style === 'laugh') {
        [520, 620, 520, 660].forEach((f, i) =>
          setTimeout(() => { if (this.emoteActiveStyle === 'laugh') this.tone(f, 0.09, 'triangle', 0.08); }, i * 110)
        );
      } else {
        this.tone(587, 0.14, 'triangle', 0.07, 140);
      }
      return;
    }

    const sessionId = ++this.emoteSessionId;
    const targetVol = Math.min(1, Math.max(0.05, opts?.volume ?? 0.72));
    const loop = opts?.loop !== false;

    const startHtmlFallback = () => {
      if (sessionId !== this.emoteSessionId || !this.enabled || this.backgroundSuspended) return;
      try {
        const el = new Audio(audioUrl);
        el.loop = loop;
        el.volume = targetVol;
        el.preload = 'auto';
        this.emoteHtmlEl = el;
        void el.play().catch(() => {
          // Will unlock on next gesture if blocked by autoplay policy
        });
      } catch {
        // Ignore audio element failures in restricted environments
      }
    };

    const ctx = this.ensureContext();
    if (!ctx) {
      startHtmlFallback();
      return;
    }

    const playDecoded = (buf: AudioBuffer) => {
      if (sessionId !== this.emoteSessionId || !this.enabled || this.backgroundSuspended) return;
      const curCtx = this.ensureContext();
      if (!curCtx) {
        startHtmlFallback();
        return;
      }
      try {
        const src = curCtx.createBufferSource();
        const gain = curCtx.createGain();
        src.buffer = buf;
        src.loop = loop;
        gain.gain.setValueAtTime(0.0001, curCtx.currentTime);
        gain.gain.linearRampToValueAtTime(targetVol, curCtx.currentTime + 0.08);
        src.connect(gain);
        gain.connect(curCtx.destination);
        src.start(0);
        this.emoteSrc = src;
        this.emoteGain = gain;
        this.emoteStartCtxTime = curCtx.currentTime;
        this.emoteDurationSec = buf.duration || this.emoteDurationSec;
      } catch {
        startHtmlFallback();
      }
    };

    const cachedBuf = this.emoteBuffers.get(audioUrl);
    if (cachedBuf) {
      playDecoded(cachedBuf);
      return;
    }

    void this.loadEmoteRaw(audioUrl).then(async (raw) => {
      if (!raw || sessionId !== this.emoteSessionId) {
        if (!raw) startHtmlFallback();
        return;
      }
      try {
        const decoded = await ctx.decodeAudioData(raw.slice(0));
        this.emoteBuffers.set(audioUrl, decoded);
        playDecoded(decoded);
      } catch {
        startHtmlFallback();
      }
    });
  }

  getLobbyBgmVolume(): number {
    return this.lobbyBgmVolume;
  }

  setLobbyBgmVolume(volume: number): void {
    const safe = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.34;
    this.lobbyBgmVolume = safe;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOBBY_BGM_VOL_STORAGE_KEY, String(safe));
      } catch {
        // Ignore storage errors
      }
    }
    this.applyLobbyBgmTarget(0.12);
  }

  private getLobbyBgmTargetGain(): number {
    if (!this.enabled || this.backgroundSuspended || !this.lobbyBgmWanted) return 0;
    const duckScale = this.lobbyBgmDucked ? 0.45 : 1;
    const emoteScale = this.emoteActiveUrl ? 0.04 : 1;
    return Math.max(0, Math.min(1, this.lobbyBgmVolume * duckScale * emoteScale * this.getDuckScale()));
  }

  private applyLobbyBgmTarget(tau = 0.14): void {
    const targetGain = this.getLobbyBgmTargetGain();
    const targetFreq = this.lobbyBgmDucked ? 1000 : 16000;
    if (this.ctx && this.lobbyBgmFilter && this.lobbyBgmGain) {
      const now = this.ctx.currentTime;
      try {
        this.lobbyBgmFilter.frequency.cancelScheduledValues(now);
        this.lobbyBgmFilter.frequency.setTargetAtTime(targetFreq, now, tau);
        this.lobbyBgmGain.gain.cancelScheduledValues(now);
        this.lobbyBgmGain.gain.setTargetAtTime(Math.max(0.0001, targetGain), now, tau);
      } catch {
        this.lobbyBgmFilter.frequency.value = targetFreq;
        this.lobbyBgmGain.gain.value = targetGain;
      }
    }
    if (this.lobbyBgmFallbackEl) {
      try {
        this.lobbyBgmFallbackEl.volume = Math.max(0, Math.min(1, targetGain));
      } catch {
        // Ignore
      }
    }
  }

  private ensureLobbyBgmBus(ctx: AudioContext): { gain: GainNode; filter: BiquadFilterNode } {
    if (!this.lobbyBgmGain || !this.lobbyBgmFilter) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = this.lobbyBgmDucked ? 1000 : 16000;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.lobbyBgmFilter = filter;
      this.lobbyBgmGain = gain;
    }
    return { gain: this.lobbyBgmGain, filter: this.lobbyBgmFilter };
  }

  private preloadLobbyBgm(ctx?: AudioContext | null): Promise<AudioBuffer | null> {
    if (typeof window === 'undefined' || this.lobbyBgmFailed) return Promise.resolve(null);
    if (this.lobbyBgmBuffer) return Promise.resolve(this.lobbyBgmBuffer);
    if (!this.lobbyBgmRawPromise) {
      this.lobbyBgmRawPromise = fetch(LOBBY_BGM_URL)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
    }
    if (!ctx) return Promise.resolve(null);
    if (!this.lobbyBgmDecodePromise) {
      this.lobbyBgmDecodePromise = this.lobbyBgmRawPromise
        .then((arr) => (arr ? ctx.decodeAudioData(arr.slice(0)) : null))
        .then((decoded) => {
          if (decoded) {
            this.lobbyBgmBuffer = decoded;
          } else {
            this.lobbyBgmFailed = true;
          }
          return decoded;
        })
        .catch(() => {
          this.lobbyBgmFailed = true;
          return null;
        });
    }
    return this.lobbyBgmDecodePromise;
  }

  startLobbyBgm(): void {
    this.lobbyBgmWanted = true;
    if (!this.enabled || this.backgroundSuspended) return;
    if (!this.hasUserGesture()) {
      void this.preloadLobbyBgm(null);
      return;
    }
    if (this.lobbyBgmSrc || this.lobbyBgmFallbackEl) {
      this.applyLobbyBgmTarget(0.18);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    const session = ++this.lobbyBgmSessionId;
    const playDecoded = (buf: AudioBuffer) => {
      if (
        session !== this.lobbyBgmSessionId ||
        !this.lobbyBgmWanted ||
        !this.enabled ||
        this.backgroundSuspended ||
        this.lobbyBgmSrc
      ) {
        return;
      }
      try {
        const startPlayback = () => {
          if (
            session !== this.lobbyBgmSessionId ||
            !this.lobbyBgmWanted ||
            !this.enabled ||
            this.backgroundSuspended ||
            this.lobbyBgmSrc
          ) {
            return;
          }
          const { filter, gain } = this.ensureLobbyBgmBus(ctx);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          src.connect(filter);
          const now = ctx.currentTime;
          const target = Math.max(0.0001, this.getLobbyBgmTargetGain());
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(target, now + 0.65);
          filter.frequency.setValueAtTime(this.lobbyBgmDucked ? 1000 : 16000, now);
          src.start(now, 0);
          src.onended = () => {
            if (this.lobbyBgmSrc === src) {
              this.lobbyBgmSrc = null;
            }
          };
          this.lobbyBgmSrc = src;
        };

        if (ctx.state === 'suspended') {
          let settled = false;
          const fallbackTimer = window.setTimeout(() => {
            if (!settled && ctx.state !== 'running' && !this.lobbyBgmSrc) {
              settled = true;
              this.startLobbyBgmHtmlFallback(session);
            }
          }, 380);
          void ctx
            .resume()
            .then(() => {
              window.clearTimeout(fallbackTimer);
              if (!settled && ctx.state === 'running') {
                settled = true;
                startPlayback();
              } else if (!settled) {
                settled = true;
                this.startLobbyBgmHtmlFallback(session);
              }
            })
            .catch(() => {
              window.clearTimeout(fallbackTimer);
              if (!settled) {
                settled = true;
                this.startLobbyBgmHtmlFallback(session);
              }
            });
        } else {
          startPlayback();
        }
      } catch {
        this.startLobbyBgmHtmlFallback(session);
      }
    };

    if (this.lobbyBgmBuffer) {
      playDecoded(this.lobbyBgmBuffer);
      return;
    }

    if (this.lobbyBgmFailed) {
      const nowMs = Date.now();
      if (nowMs - this.lobbyBgmLastRetryMs > 6000) {
        this.lobbyBgmLastRetryMs = nowMs;
        this.lobbyBgmFailed = false;
        this.lobbyBgmRawPromise = null;
        this.lobbyBgmDecodePromise = null;
      } else {
        this.startLobbyBgmHtmlFallback(session);
        return;
      }
    }

    void this.preloadLobbyBgm(ctx).then((decoded) => {
      if (session !== this.lobbyBgmSessionId || !this.lobbyBgmWanted) return;
      if (decoded) {
        playDecoded(decoded);
      } else {
        this.startLobbyBgmHtmlFallback(session);
      }
    });
  }

  private startLobbyBgmHtmlFallback(session: number): void {
    if (
      typeof window === 'undefined' ||
      session !== this.lobbyBgmSessionId ||
      !this.lobbyBgmWanted ||
      !this.enabled ||
      this.backgroundSuspended ||
      this.lobbyBgmFallbackEl ||
      this.lobbyBgmSrc
    ) {
      return;
    }
    try {
      const el = new Audio(LOBBY_BGM_URL);
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.getLobbyBgmTargetGain();
      this.lobbyBgmFallbackEl = el;
      void el.play().catch(() => {
        if (this.lobbyBgmFallbackEl === el) {
          this.lobbyBgmFallbackEl = null;
        }
      });
    } catch {
      this.lobbyBgmFallbackEl = null;
    }
  }

  private stopLobbyBgmInternal(fadeSec = 0.2, clearWanted = true): void {
    if (clearWanted) this.lobbyBgmWanted = false;
    this.lobbyBgmSessionId++;

    if (this.lobbyBgmFallbackEl) {
      const el = this.lobbyBgmFallbackEl;
      this.lobbyBgmFallbackEl = null;
      try {
        el.pause();
        el.src = '';
      } catch {
        // Ignore
      }
    }

    if (this.lobbyBgmSrc) {
      const src = this.lobbyBgmSrc;
      const gain = this.lobbyBgmGain;
      this.lobbyBgmSrc = null;
      if (this.ctx && gain) {
        try {
          const now = this.ctx.currentTime;
          const safeFade = Math.max(0.03, fadeSec);
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + safeFade);
          src.stop(now + safeFade + 0.03);
        } catch {
          try {
            src.stop();
            src.disconnect();
          } catch {
            // Ignore already-stopped source
          }
        }
      } else {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore already-stopped source
        }
      }
    }
  }

  stopLobbyBgm(fadeSec = 0.2): void {
    this.stopLobbyBgmInternal(fadeSec, true);
  }

  /** Smoothly ducks and low-pass filters lobby background music while Shop/Vault/Profile modals are open. */
  setLobbyBgmDucked(ducked: boolean): void {
    this.lobbyBgmDucked = ducked;
    this.applyLobbyBgmTarget(0.14);
  }

  private playLobbyBusTone(freq: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const { filter } = this.ensureLobbyBgmBus(this.ctx);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(filter);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  tickLobbyBGM(elapsedTime: number, paused: boolean): void {
    if (!this.enabled || this.backgroundSuspended || paused) {
      return;
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.hasUserGesture()) {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.lobbyBgmSrc && !this.lobbyBgmFallbackEl) {
      this.startLobbyBgm();
    } else if (this.lobbyBgmGain || this.lobbyBgmFallbackEl) {
      // Keep volume smoothly synced with active emote state
      if (elapsedTime - this.bgmTimer > 0.25) {
        this.bgmTimer = elapsedTime;
        this.applyLobbyBgmTarget(0.15);
      }
      return;
    }
    // Gentle silent fallback only if the MP3 file genuinely failed to fetch/decode and HTMLAudio is unavailable
    if (this.lobbyBgmFailed && !this.lobbyBgmFallbackEl && !this.emoteActiveUrl && this.ctx?.state === 'running') {
      const duck = this.getDuckScale();
      if (elapsedTime - this.bgmTimer > 0.38) {
        this.bgmTimer = elapsedTime;
        const step = this.bgmIndex++;
        const bass = BGM_BASS[(step >> 1) % BGM_BASS.length];
        if (bass > 0 && step % 2 === 0) {
          this.playLobbyBusTone(bass, 0.28, 'sine', 0.012 * duck);
        }
      }
    }
  }
}

export const sfx = new SoundEngine();
