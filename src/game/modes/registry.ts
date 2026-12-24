import { type GameMode } from '../rules';
import { type ModeBuilderContext, type ModeController } from './types';

export type ModeBuilder = (ctx: ModeBuilderContext) => ModeController;

export interface ModeRuntimeConfig {
  id: GameMode;
  skyTop: number;
  skyHorizon: number;
  shadowExtent: number;
  fogNear: number;
  hemIntensity: number;
  dirIntensity: number;
  rimIntensity: number;
  loadingStage: string;
  loadBuilder: () => Promise<ModeBuilder>;
}

const builderCache = new Map<GameMode, ModeBuilder>();
const inFlightLoads = new Map<GameMode, Promise<ModeBuilder>>();

export const MODE_REGISTRY: Record<GameMode, ModeRuntimeConfig> = {
  LOBBY: {
    id: 'LOBBY',
    skyTop: 0x1b7be8,
    skyHorizon: 0x9ce2ff,
    shadowExtent: 32,
    fogNear: 125,
    hemIntensity: 0.68,
    dirIntensity: 1.52,
    rimIntensity: 0.44,
    loadingStage: 'تجهيز الساحة الرئيسية والإضاءة...',
    loadBuilder: async () => {
      const mod = await import('./lobby');
      return mod.buildLobbyMode;
    },
  },
  HEADBALL: {
    id: 'HEADBALL',
    skyTop: 0x061b52,
    skyHorizon: 0x164a9e,
    shadowExtent: 38,
    fogNear: 75,
    hemIntensity: 0.44,
    dirIntensity: 1.42,
    rimIntensity: 0.56,
    loadingStage: 'تجهيز الملعب والكرة والجمهور...',
    loadBuilder: async () => {
      const mod = await import('./soccer');
      return mod.buildSoccerMode;
    },
  },
  LONEWOLF: {
    id: 'LONEWOLF',
    skyTop: 0x0d47a1,
    skyHorizon: 0xf5b041,
    shadowExtent: 62,
    fogNear: 105,
    hemIntensity: 0.44,
    dirIntensity: 1.38,
    rimIntensity: 0.44,
    loadingStage: 'تجهيز خريطة المعسكر الصحراوي والذكاء الاصطناعي...',
    loadBuilder: async () => {
      const mod = await import('./loneWolf');
      return mod.buildLoneWolfMode;
    },
  },
  RACING: {
    id: 'RACING',
    skyTop: 0x050b24,
    skyHorizon: 0x162c63,
    shadowExtent: 95,
    fogNear: 150,
    hemIntensity: 0.46,
    dirIntensity: 1.24,
    rimIntensity: 0.58,
    loadingStage: 'تجهيز المضمار والمركبات...',
    loadBuilder: async () => {
      const mod = await import('./kartRace');
      return (ctx) => mod.buildKartRaceMode(ctx, mod.getNextTrackIndex());
    },
  },
  DEVROOM: {
    id: 'DEVROOM',
    skyTop: 0x0f172a,
    skyHorizon: 0x1e293b,
    shadowExtent: 28,
    fogNear: 55,
    hemIntensity: 0.72,
    dirIntensity: 1.5,
    rimIntensity: 0.65,
    loadingStage: 'تجهيز غرفة المطور ومنصة المعاينة...',
    loadBuilder: async () => {
      const mod = await import('./devRoom');
      return mod.buildDevRoomMode;
    },
  },
};

export function getCachedModeBuilder(mode: GameMode): ModeBuilder | null {
  return builderCache.get(mode) ?? null;
}

export async function loadModeBuilder(mode: GameMode): Promise<ModeBuilder> {
  const cached = builderCache.get(mode);
  if (cached) return cached;

  const existing = inFlightLoads.get(mode);
  if (existing) return existing;

  const promise = MODE_REGISTRY[mode]
    .loadBuilder()
    .then((builder) => {
      builderCache.set(mode, builder);
      inFlightLoads.delete(mode);
      return builder;
    })
    .catch((err) => {
      inFlightLoads.delete(mode);
      throw err;
    });

  inFlightLoads.set(mode, promise);
  return promise;
}

export function preloadGameMode(mode: GameMode): void {
  if (builderCache.has(mode) || inFlightLoads.has(mode)) return;
  void loadModeBuilder(mode).catch(() => {});
}
