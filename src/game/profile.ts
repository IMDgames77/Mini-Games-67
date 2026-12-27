import { clamp } from './rules';

export const PLAYER_UID_STORAGE_KEY = 'ba6_numeric_uid_v1';
export const ADVANCED_GRAPHICS_STORAGE_KEY = 'ba6_advanced_gfx_v1';

export type QualityStep = 'low' | 'medium' | 'high' | 'ultra';
export type ResolutionStep = 'low' | 'medium' | 'high' | 'native';
export type FpsCapStep = 30 | 60;

export interface AdvancedGraphicsConfig {
  quality: QualityStep;
  resolution: ResolutionStep;
  fpsCap: FpsCapStep;
  shadows: QualityStep;
  reflections: QualityStep;
  characters: QualityStep;
  environment: QualityStep;
  vfx: QualityStep;
}

export const DEFAULT_ADVANCED_GRAPHICS: AdvancedGraphicsConfig = {
  quality: 'medium',
  resolution: 'medium',
  fpsCap: 60,
  shadows: 'medium',
  reflections: 'medium',
  characters: 'high',
  environment: 'medium',
  vfx: 'medium',
};

export const GRAPHICS_PRESETS: Record<QualityStep, AdvancedGraphicsConfig> = {
  low: {
    quality: 'low',
    resolution: 'low',
    fpsCap: 30,
    shadows: 'low',
    reflections: 'low',
    characters: 'low',
    environment: 'low',
    vfx: 'low',
  },
  medium: {
    quality: 'medium',
    resolution: 'medium',
    fpsCap: 60,
    shadows: 'medium',
    reflections: 'medium',
    characters: 'high',
    environment: 'medium',
    vfx: 'medium',
  },
  high: {
    quality: 'high',
    resolution: 'high',
    fpsCap: 60,
    shadows: 'high',
    reflections: 'high',
    characters: 'high',
    environment: 'high',
    vfx: 'high',
  },
  ultra: {
    quality: 'ultra',
    resolution: 'native',
    fpsCap: 60,
    shadows: 'ultra',
    reflections: 'ultra',
    characters: 'ultra',
    environment: 'ultra',
    vfx: 'ultra',
  },
};

export interface GraphicsLoadEstimate {
  /** Normalized 0..1 load ratio */
  score01: number;
  /** Number of lit segments out of totalSegments */
  segments: number;
  totalSegments: number;
  level: 'low' | 'medium' | 'high' | 'extreme';
  label: string;
  warning: string | null;
}

function stepWeight(step: QualityStep): number {
  switch (step) {
    case 'low':
      return 0.16;
    case 'medium':
      return 0.42;
    case 'high':
      return 0.72;
    case 'ultra':
      return 1.0;
  }
}

function resWeight(step: ResolutionStep): number {
  switch (step) {
    case 'low':
      return 0.2;
    case 'medium':
      return 0.46;
    case 'high':
      return 0.76;
    case 'native':
      return 1.0;
  }
}

export function sanitizeAdvancedGraphics(
  raw?: Partial<AdvancedGraphicsConfig> | null
): AdvancedGraphicsConfig {
  const validQ = (v: unknown, fb: QualityStep): QualityStep =>
    v === 'low' || v === 'medium' || v === 'high' || v === 'ultra' ? v : fb;
  const validR = (v: unknown, fb: ResolutionStep): ResolutionStep =>
    v === 'low' || v === 'medium' || v === 'high' || v === 'native' ? v : fb;
  return {
    quality: validQ(raw?.quality, DEFAULT_ADVANCED_GRAPHICS.quality),
    resolution: validR(raw?.resolution, DEFAULT_ADVANCED_GRAPHICS.resolution),
    fpsCap: raw?.fpsCap === 30 ? 30 : 60,
    shadows: validQ(raw?.shadows, DEFAULT_ADVANCED_GRAPHICS.shadows),
    reflections: validQ(raw?.reflections, DEFAULT_ADVANCED_GRAPHICS.reflections),
    characters: validQ(raw?.characters, DEFAULT_ADVANCED_GRAPHICS.characters),
    environment: validQ(raw?.environment, DEFAULT_ADVANCED_GRAPHICS.environment),
    vfx: validQ(raw?.vfx, DEFAULT_ADVANCED_GRAPHICS.vfx),
  };
}

export function computeGraphicsLoad(
  cfg: AdvancedGraphicsConfig,
  isLowEndDevice = false
): GraphicsLoadEstimate {
  const totalSegments = 20;
  const weighted =
    resWeight(cfg.resolution) * 0.24 +
    stepWeight(cfg.shadows) * 0.19 +
    stepWeight(cfg.reflections) * 0.14 +
    stepWeight(cfg.characters) * 0.13 +
    stepWeight(cfg.environment) * 0.11 +
    stepWeight(cfg.vfx) * 0.1 +
    (cfg.fpsCap === 60 ? 0.09 : 0.02);

  const score01 = clamp(weighted, 0.08, 1);
  const segments = Math.max(2, Math.round(score01 * totalSegments));

  let level: GraphicsLoadEstimate['level'] = 'low';
  let label = 'خفيف وسلس';
  let warning: string | null = null;

  if (score01 >= 0.82) {
    level = 'extreme';
    label = 'ضغط مرتفع جداً';
    warning = 'قد يسبب سخونة أو تقطيع على الهواتف المتوسطة والضعيفة.';
  } else if (score01 >= 0.62) {
    level = 'high';
    label = 'عالي';
    warning = isLowEndDevice ? 'ننصح بخفض الدقة أو الظلال لضمان ثبات الفريمات.' : null;
  } else if (score01 >= 0.36) {
    level = 'medium';
    label = 'متوازن';
    warning = isLowEndDevice && cfg.fpsCap === 60 ? 'لأداء أثبت على جهازك، يمكنك تفعيل 30 FPS.' : null;
  }

  return { score01, segments, totalSegments, level, label, warning };
}

export function resolvePixelRatioForConfig(
  cfg: AdvancedGraphicsConfig,
  devicePixelRatio: number,
  isMobile: boolean
): number {
  const rawDpr = Math.max(1, devicePixelRatio || 1);
  let target: number;
  switch (cfg.resolution) {
    case 'low':
      target = 1.0;
      break;
    case 'medium':
      target = Math.min(rawDpr, isMobile ? 1.2 : 1.35);
      break;
    case 'high':
      target = Math.min(rawDpr, isMobile ? 1.45 : 1.6);
      break;
    case 'native':
      target = Math.min(rawDpr, isMobile ? 1.5 : 1.75);
      break;
  }
  return clamp(Number(target.toFixed(2)), 1.0, isMobile ? 1.5 : 1.75);
}

export function detectLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency || 4;
  return (typeof mem === 'number' && mem <= 3) || cores <= 4;
}

export function loadAdvancedGraphics(): AdvancedGraphicsConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_ADVANCED_GRAPHICS };
  try {
    const raw = window.localStorage.getItem(ADVANCED_GRAPHICS_STORAGE_KEY);
    if (!raw) {
      return detectLowEndDevice() ? { ...GRAPHICS_PRESETS.low } : { ...DEFAULT_ADVANCED_GRAPHICS };
    }
    return sanitizeAdvancedGraphics(JSON.parse(raw) as Partial<AdvancedGraphicsConfig>);
  } catch {
    return { ...DEFAULT_ADVANCED_GRAPHICS };
  }
}

export function saveAdvancedGraphics(cfg: AdvancedGraphicsConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADVANCED_GRAPHICS_STORAGE_KEY, JSON.stringify(sanitizeAdvancedGraphics(cfg)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Deterministic 10-digit numeric UID derived from a string seed (e.g. Firebase UID or local device ID).
 * Always starts with a non-zero digit and stays stable across restarts.
 */
export function formatNumericUid(seed: string): string {
  const input = (seed || 'hero-arena-local').trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h2 << 5) + (h2 >> 2));
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const combined = ((h1 >>> 0) % 900_000_000) + 100_000_000;
  const check = (h2 >>> 0) % 10;
  return `${combined}${check}`;
}

export function getOrCreatePlayerNumericUid(firebaseUid?: string | null): string {
  if (firebaseUid && firebaseUid.length >= 4 && firebaseUid !== 'local_player') {
    return formatNumericUid(firebaseUid);
  }
  if (typeof window === 'undefined') return formatNumericUid('local_ssr');
  try {
    const existing = window.localStorage.getItem(PLAYER_UID_STORAGE_KEY);
    if (existing && /^\d{9,12}$/.test(existing)) return existing;
    const seed = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const uid = formatNumericUid(seed);
    window.localStorage.setItem(PLAYER_UID_STORAGE_KEY, uid);
    return uid;
  } catch {
    return formatNumericUid('local_fallback');
  }
}

export interface RankMeta {
  title: string;
  tierColor: string;
  bgColor: string;
  badgeIcon: string;
}

export function getRankMetaForLevel(level: number): RankMeta {
  if (level >= 40) {
    return { title: 'أسطوري', tierColor: '#ffd54f', bgColor: 'rgba(255,213,79,0.2)', badgeIcon: '👑' };
  }
  if (level >= 25) {
    return { title: 'بطل الساحة', tierColor: '#c084fc', bgColor: 'rgba(192,132,252,0.2)', badgeIcon: '💎' };
  }
  if (level >= 15) {
    return { title: 'ماسي', tierColor: '#38bdf8', bgColor: 'rgba(56,189,248,0.2)', badgeIcon: '💠' };
  }
  if (level >= 8) {
    return { title: 'ذهبي', tierColor: '#fbbf24', bgColor: 'rgba(251,191,36,0.2)', badgeIcon: '🥇' };
  }
  if (level >= 4) {
    return { title: 'فضي', tierColor: '#cbd5e1', bgColor: 'rgba(203,213,225,0.2)', badgeIcon: '🥈' };
  }
  return { title: 'برونزي', tierColor: '#fb923c', bgColor: 'rgba(251,146,60,0.2)', badgeIcon: '🥉' };
}
