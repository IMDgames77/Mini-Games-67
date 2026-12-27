import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { isSafeAssetUrl } from './contentManifest';
import { getCatalogOverride, resolveEffectiveHatOverride, type HatFitModeId } from './catalogOverrides';

export interface HatGlbPreset {
  url: string;
  fitMode: HatFitModeId;
  /** Target width relative to the character head diameter */
  widthFactor: number;
  /** Vertical offset relative to head center (in head radii, + = higher) */
  yOffsetInRadii: number;
  /** Forward Z offset relative to head center (in head radii, + = forward) */
  zOffsetInRadii: number;
  /** Optional yaw correction in radians so cap/brim/face points toward +Z */
  rotY?: number;
  /** Optional pitch correction in radians */
  rotX?: number;
  /** Optional roll correction in radians */
  rotZ?: number;
}

export const GLB_HAT_URLS = {
  baseballCap: '/models/hats/baseball_cap_01_package.glb',
  catCap: '/models/hats/cat_cap.glb',
  clownHat: '/models/hats/clown_hat.glb',
  fallGuysCrown: '/models/hats/fall_guys_crown.glb',
  classicHat: '/models/hats/hat.glb',
  hornCap: '/models/hats/horn_cap.glb',
  meguminHat: '/models/hats/megumins_hat.glb',
  robloxDoge: '/models/hats/roblox_doge_hat.glb',
} as const;

export const HAT_GLB_PRESETS: Record<string, HatGlbPreset> = {
  [GLB_HAT_URLS.baseballCap]: {
    url: GLB_HAT_URLS.baseballCap,
    fitMode: 'cap',
    widthFactor: 1.12,
    yOffsetInRadii: 0.48,
    zOffsetInRadii: 0.14,
    rotY: 0,
  },
  [GLB_HAT_URLS.catCap]: {
    url: GLB_HAT_URLS.catCap,
    fitMode: 'cap',
    widthFactor: 1.16,
    yOffsetInRadii: 0.46,
    zOffsetInRadii: 0.06,
    // Measured world geometry: brim faces -X, so +90 deg yaw aligns brim straight toward +Z
    rotY: Math.PI / 2,
  },
  [GLB_HAT_URLS.clownHat]: {
    url: GLB_HAT_URLS.clownHat,
    fitMode: 'cap',
    widthFactor: 1.2,
    yOffsetInRadii: 0.5,
    zOffsetInRadii: 0.0,
    rotY: Math.PI / 2,
  },
  [GLB_HAT_URLS.fallGuysCrown]: {
    url: GLB_HAT_URLS.fallGuysCrown,
    fitMode: 'crown',
    widthFactor: 0.88,
    yOffsetInRadii: 0.58,
    zOffsetInRadii: 0.0,
    rotY: 0,
  },
  [GLB_HAT_URLS.classicHat]: {
    url: GLB_HAT_URLS.classicHat,
    fitMode: 'cap',
    widthFactor: 1.14,
    yOffsetInRadii: 0.48,
    zOffsetInRadii: 0.02,
    rotY: 0,
  },
  [GLB_HAT_URLS.hornCap]: {
    url: GLB_HAT_URLS.hornCap,
    fitMode: 'cap',
    widthFactor: 1.15,
    yOffsetInRadii: 0.48,
    zOffsetInRadii: 0.04,
    rotY: 0,
  },
  [GLB_HAT_URLS.meguminHat]: {
    url: GLB_HAT_URLS.meguminHat,
    fitMode: 'wizard',
    widthFactor: 1.78,
    yOffsetInRadii: 0.56,
    zOffsetInRadii: 0.02,
    rotX: 0,
  },
  [GLB_HAT_URLS.robloxDoge]: {
    url: GLB_HAT_URLS.robloxDoge,
    fitMode: 'fullMask',
    // Natural chibi full-head mask proportion (procedural head is hidden beneath; GLB skins add 1.12x clearance)
    widthFactor: 1.18,
    yOffsetInRadii: -0.06,
    zOffsetInRadii: 0.02,
    rotY: 0,
  },
};

export interface HatFitTransform {
  scale: number;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  fitMode: HatFitModeId;
}

/**
 * Pure placement math fitting any normalized GLB hat or full-head mask cleanly onto a head sphere/bone.
 * Keeps `fullMask` centered directly around the head covering the face; keeps caps/crowns seated on the crown.
 */
export function computeHatHeadFit(params: {
  modelSize: { x: number; y: number; z: number };
  headRadius: number;
  headCenterY: number;
  headCenterZ: number;
  preset: HatGlbPreset;
  override?: {
    hatScale?: number;
    hatOffsetX?: number;
    hatOffsetY?: number;
    hatOffsetZ?: number;
    hatFitMode?: HatFitModeId;
  } | null;
}): HatFitTransform {
  const { modelSize, headRadius, headCenterY, headCenterZ, preset, override } = params;
  const fitMode = override?.hatFitMode ?? preset.fitMode;
  const headDiameter = Math.max(0.18, headRadius * 2);
  const rawMaxHoriz = Math.max(0.001, modelSize.x, modelSize.z);
  const rawMaxAny = Math.max(rawMaxHoriz, modelSize.y);

  let baseScale: number;
  let yOff: number;
  if (fitMode === 'fullMask') {
    // Full-head mask wraps completely around the head (covering forehead, cheeks, hair & nose)
    const refSpan = Math.max(0.001, Math.min(rawMaxHoriz, rawMaxAny));
    baseScale = (headDiameter * preset.widthFactor) / refSpan;
    yOff = headCenterY + headRadius * preset.yOffsetInRadii;
  } else {
    baseScale = (headDiameter * preset.widthFactor) / rawMaxHoriz;
    yOff = headCenterY + headRadius * preset.yOffsetInRadii;
  }

  const finalScale = baseScale * (override?.hatScale ?? 1);
  return {
    scale: finalScale,
    position: {
      x: override?.hatOffsetX ?? 0,
      y: yOff + (override?.hatOffsetY ?? 0),
      z: headCenterZ + headRadius * preset.zOffsetInRadii + (override?.hatOffsetZ ?? 0),
    },
    rotation: {
      x: preset.rotX ?? 0,
      y: preset.rotY ?? 0,
      z: preset.rotZ ?? 0,
    },
    fitMode,
  };
}

export interface HatTemplateEntry {
  url: string;
  scene: THREE.Group;
  size: THREE.Vector3;
  center: THREE.Vector3;
  minY: number;
}

const hatCache = new Map<string, HatTemplateEntry>();
const failedHatCache = new Set<string>();
const pendingHatLoads = new Map<string, Promise<HatTemplateEntry | null>>();
const hatReadyListeners = new Map<string, Set<(entry: HatTemplateEntry) => void>>();
const anyHatReadyListeners = new Set<(url: string) => void>();

export function subscribeAnyGlbHatReady(cb: (url: string) => void): () => void {
  anyHatReadyListeners.add(cb);
  return () => {
    anyHatReadyListeners.delete(cb);
  };
}

let sharedHatLoader: GLTFLoader | null = null;
function getLoader(): GLTFLoader {
  if (!sharedHatLoader) {
    sharedHatLoader = new GLTFLoader();
    try {
      sharedHatLoader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      // Optional decoder fallback
    }
  }
  return sharedHatLoader;
}

export function getCachedGlbHat(url: string | undefined | null): HatTemplateEntry | null {
  if (!url) return null;
  return hatCache.get(url) ?? null;
}

export function loadGlbHatTemplate(url: string): Promise<HatTemplateEntry | null> {
  if (!isSafeAssetUrl(url)) return Promise.resolve(null);
  const cached = hatCache.get(url);
  if (cached) return Promise.resolve(cached);
  if (failedHatCache.has(url)) return Promise.resolve(null);
  const inflight = pendingHatLoads.get(url);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        failedHatCache.add(url);
        return null;
      }
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        failedHatCache.add(url);
        return null;
      }
      const buf = await res.arrayBuffer();
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        getLoader().parse(buf, '', resolve, reject);
      });
      const root = gltf.scene || new THREE.Group();
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      if (!box.isEmpty()) {
        box.getSize(size);
        box.getCenter(center);
      } else {
        size.set(1, 1, 1);
      }

      // Normalize pivot to bottom-center (or center for fullMask later via anchor)
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m) m.userData.shared = true;
          });
          if (mesh.geometry) mesh.geometry.userData.shared = true;
        }
      });

      const entry: HatTemplateEntry = {
        url,
        scene: root,
        size,
        center,
        minY: box.isEmpty() ? 0 : box.min.y,
      };
      hatCache.set(url, entry);

      const listeners = hatReadyListeners.get(url);
      if (listeners) {
        hatReadyListeners.delete(url);
        listeners.forEach((cb) => {
          try {
            cb(entry);
          } catch {
            // Isolate listener errors
          }
        });
      }
      anyHatReadyListeners.forEach((cb) => {
        try {
          cb(url);
        } catch {
          // Isolate listener errors
        }
      });
      return entry;
    } catch {
      failedHatCache.add(url);
      return null;
    } finally {
      pendingHatLoads.delete(url);
    }
  })();

  pendingHatLoads.set(url, task);
  return task;
}

export function onGlbHatReady(url: string, cb: (entry: HatTemplateEntry) => void): () => void {
  const cached = hatCache.get(url);
  if (cached) {
    cb(cached);
    return () => {};
  }
  let set = hatReadyListeners.get(url);
  if (!set) {
    set = new Set();
    hatReadyListeners.set(url, set);
  }
  set.add(cb);
  void loadGlbHatTemplate(url);
  return () => {
    set?.delete(cb);
  };
}

let hatsPreloaded = false;
export function preloadBuiltInGlbHats(): Promise<void> {
  if (hatsPreloaded) return Promise.resolve();
  hatsPreloaded = true;
  return Promise.all(Object.values(GLB_HAT_URLS).map((u) => loadGlbHatTemplate(u))).then(() => undefined);
}

/**
 * Instantiates a clean cloned GLB hat/mask fitted precisely to a head anchor
 * (works identically on procedural BeanRig heads AND GLB skeleton `Head` bones).
 */
export function instantiateGlbHat(
  entry: HatTemplateEntry,
  hatUrl: string,
  hatIdx: number,
  headMetric: { radius: number; centerY: number; centerZ: number; parentScale?: number },
  skinIdx?: number
): THREE.Group {
  const preset: HatGlbPreset = HAT_GLB_PRESETS[hatUrl] ?? {
    url: hatUrl,
    fitMode: 'cap',
    widthFactor: 1.15,
    yOffsetInRadii: 0.72,
    zOffsetInRadii: 0,
  };
  const override = getCatalogOverride('hat', hatIdx);
  const effective = resolveEffectiveHatOverride(hatIdx, skinIdx);

  // Clone model & orient into local pivot first so rotation happens around hat's own center
  const modelClone = entry.scene.clone(true);
  modelClone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m) m.userData.shared = true;
      });
      if (mesh.geometry) mesh.geometry.userData.shared = true;
    }
  });

  // Shift clone so its geometry center sits at (0, 0, 0) for fullMask or bottom-center for hats
  const isMask = (override?.hatFitMode ?? preset.fitMode) === 'fullMask';
  const pivotInner = new THREE.Group();
  modelClone.position.set(
    -entry.center.x,
    isMask ? -entry.center.y : -entry.minY,
    -entry.center.z
  );
  pivotInner.add(modelClone);
  pivotInner.rotation.set(
    (preset.rotX ?? 0) + effective.hatRotX,
    (preset.rotY ?? 0) + effective.hatRotY,
    (preset.rotZ ?? 0) + effective.hatRotZ
  );

  // Recompute rotated bounds so scaling matches actual world-aligned width
  pivotInner.updateMatrixWorld(true);
  const rotatedBox = new THREE.Box3().setFromObject(pivotInner);
  const rotSize = new THREE.Vector3(1, 1, 1);
  if (!rotatedBox.isEmpty()) {
    rotatedBox.getSize(rotSize);
    // For non-mask hats, seat bottom of rotated hat exactly on y=0 inside pivotInner
    if (!isMask) {
      pivotInner.position.y -= rotatedBox.min.y;
    }
  }

  const fit = computeHatHeadFit({
    modelSize: { x: rotSize.x, y: rotSize.y, z: rotSize.z },
    headRadius: headMetric.radius,
    headCenterY: headMetric.centerY,
    headCenterZ: headMetric.centerZ,
    preset,
    override: effective,
  });

  const holder = new THREE.Group();
  holder.name = `GlbHat_${hatIdx}`;
  holder.userData.isGlbHat = true;
  holder.userData.fitMode = fit.fitMode;
  holder.userData.skinIdx = skinIdx;
  holder.add(pivotInner);

  const invParent = 1 / Math.max(0.05, headMetric.parentScale ?? 1);
  holder.scale.setScalar(fit.scale * invParent);
  holder.position.set(
    fit.position.x * invParent,
    fit.position.y * invParent,
    fit.position.z * invParent
  );

  return holder;
}
