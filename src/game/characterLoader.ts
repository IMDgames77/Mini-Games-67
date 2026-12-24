import * as THREE from 'three';
import {
  buildSocketAccessoryProp,
  disposeObject3D,
  findBoneSocket,
  GlbAssetManager,
} from './assetManager';
import { type ManifestSocketId } from './contentManifest';
import { buildBean } from './meshes';
import { type SkinItem } from './rules';

export type GlbSocketSlot = Exclude<ManifestSocketId, 'none'>;
export type CharacterAnimState = 'Idle' | 'Run' | 'Jump' | 'Knocked' | 'Emote';

export interface LoadedCharacterHandle {
  root: THREE.Group;
  isGlb: boolean;
  sourceUrl: string | null;
  clips: string[];
  crossFadeTo: (state: CharacterAnimState, fadeSec?: number) => void;
  attachToSocket: (slot: GlbSocketSlot, obj: THREE.Object3D | null) => void;
  attachSampleAccessory: (slot: GlbSocketSlot) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

const sharedAssetMgr = new GlbAssetManager();
const missingGlbCache = new Set<string>();
const inFlightChecks = new Map<string, Promise<boolean>>();

const ANIM_KEYWORDS: Record<CharacterAnimState, readonly string[]> = {
  Idle: ['idle', 'stand', 'breath'],
  Run: ['run', 'sprint', 'jog', 'walk'],
  Jump: ['jump', 'air', 'leap'],
  Knocked: ['knock', 'fall', 'down', 'crawl', 'hurt'],
  Emote: ['emote', 'dance', 'celebrat', 'win', 'victory'],
};

async function probeGlbExists(url: string): Promise<boolean> {
  if (missingGlbCache.has(url)) return false;
  const existing = inFlightChecks.get(url);
  if (existing) return existing;

  const task = (async () => {
    try {
      // Lightweight HEAD check avoids noisy loader parse errors when offline or before GLB packs are dropped in public/models/
      const res = await fetch(url, { method: 'HEAD' });
      const ct = res.headers.get('content-type') || '';
      const ok = res.ok && !ct.includes('text/html');
      if (!ok) missingGlbCache.add(url);
      return ok;
    } catch {
      missingGlbCache.add(url);
      return false;
    } finally {
      inFlightChecks.delete(url);
    }
  })();

  inFlightChecks.set(url, task);
  return task;
}

function findMatchingClip(
  clips: THREE.AnimationClip[],
  state: CharacterAnimState
): THREE.AnimationClip | null {
  const keys = ANIM_KEYWORDS[state];
  const exact = clips.find((c) => c.name.toLowerCase() === state.toLowerCase());
  if (exact) return exact;
  return clips.find((c) => keys.some((k) => c.name.toLowerCase().includes(k))) ?? null;
}

/**
 * Unified character loader that prefers local `.glb` assets (when placed in `public/models/skins/`)
 * with full AnimationMixer CrossFade & bone sockets, and falls back seamlessly to procedural `buildBean`
 * so 100% offline play never breaks.
 */
export async function loadSkinCharacter(
  skin: SkinItem,
  hatIdx: number,
  skinIdx: number,
  opts?: { guardMaskShape?: 'circle' | 'triangle' | 'square'; preferProcedural?: boolean }
): Promise<LoadedCharacterHandle> {
  const container = new THREE.Group();
  container.name = `HeroCharacter_${skin.tp}_${skinIdx}`;

  let activeMixer: THREE.AnimationMixer | null = null;
  let activeAction: THREE.AnimationAction | null = null;
  let glbRoot: THREE.Object3D | null = null;
  let clipList: THREE.AnimationClip[] = [];
  const attachedProps = new Map<GlbSocketSlot, THREE.Object3D>();
  let isGlb = false;
  let sourceUrl: string | null = null;

  const glbUrl = !opts?.preferProcedural && skin.glbPath ? skin.glbPath : null;
  if (glbUrl) {
    const exists = await probeGlbExists(glbUrl);
    if (exists) {
      try {
        const loaded = await sharedAssetMgr.loadFromUrl(glbUrl);
        glbRoot = loaded.scene;
        clipList = loaded.animations;
        activeMixer = clipList.length > 0 ? new THREE.AnimationMixer(glbRoot) : null;
        container.add(glbRoot);
        isGlb = true;
        sourceUrl = glbUrl;
      } catch {
        missingGlbCache.add(glbUrl);
      }
    }
  }

  let proceduralBean: THREE.Group | null = null;
  if (!glbRoot) {
    proceduralBean = buildBean(skin, hatIdx, skinIdx, { guardMaskShape: opts?.guardMaskShape });
    container.add(proceduralBean);
  }

  const crossFadeTo = (state: CharacterAnimState, fadeSec = 0.22) => {
    if (!activeMixer || clipList.length === 0) return;
    const clip = findMatchingClip(clipList, state);
    if (!clip) return;
    const nextAction = activeMixer.clipAction(clip);
    if (activeAction === nextAction) return;
    nextAction.reset().setEffectiveWeight(1).fadeIn(fadeSec).play();
    if (activeAction) {
      activeAction.fadeOut(fadeSec);
    }
    activeAction = nextAction;
  };

  if (isGlb) {
    crossFadeTo('Idle', 0.05);
  }

  const attachToSocket = (slot: GlbSocketSlot, obj: THREE.Object3D | null) => {
    const prev = attachedProps.get(slot);
    if (prev) {
      prev.parent?.remove(prev);
      disposeObject3D(prev);
      attachedProps.delete(slot);
    }
    if (!obj) return;
    const targetRoot = glbRoot ?? proceduralBean ?? container;
    const socket = findBoneSocket(targetRoot, slot);
    if (socket) {
      socket.add(obj);
    } else {
      container.add(obj);
    }
    attachedProps.set(slot, obj);
  };

  const attachSampleAccessory = (slot: GlbSocketSlot) => {
    attachToSocket(slot, buildSocketAccessoryProp(slot));
  };

  const update = (dt: number) => {
    if (activeMixer) {
      activeMixer.update(Math.min(0.05, Math.max(0, dt)));
    }
  };

  const dispose = () => {
    if (activeMixer) {
      activeMixer.stopAllAction();
      if (glbRoot) activeMixer.uncacheRoot(glbRoot);
      activeMixer = null;
    }
    attachedProps.forEach((prop) => {
      prop.parent?.remove(prop);
      disposeObject3D(prop);
    });
    attachedProps.clear();
    if (glbRoot) {
      disposeObject3D(glbRoot);
      glbRoot = null;
    }
    if (proceduralBean) {
      disposeObject3D(proceduralBean);
      proceduralBean = null;
    }
    container.parent?.remove(container);
  };

  return {
    root: container,
    isGlb,
    sourceUrl,
    clips: clipList.map((c) => c.name || 'clip'),
    crossFadeTo,
    attachToSocket,
    attachSampleAccessory,
    update,
    dispose,
  };
}

export function clearCharacterLoaderCache(): void {
  missingGlbCache.clear();
  inFlightChecks.clear();
}
