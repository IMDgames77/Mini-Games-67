import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { isSafeAssetUrl } from './contentManifest';

export interface GlbBoneMap {
  root?: THREE.Object3D;
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  chest?: THREE.Object3D;
  neck?: THREE.Object3D;
  head?: THREE.Object3D;
  /** Anatomical RIGHT (-X) upper arm — matches BeanRig proxy `aL` at x = -0.222 */
  armNegX?: THREE.Object3D;
  /** Anatomical RIGHT (-X) forearm — matches BeanRig proxy `eL` */
  forearmNegX?: THREE.Object3D;
  /** Anatomical LEFT (+X) upper arm — matches BeanRig proxy `aR` at x = +0.222 */
  armPosX?: THREE.Object3D;
  /** Anatomical LEFT (+X) forearm — matches BeanRig proxy `eR` */
  forearmPosX?: THREE.Object3D;
  /** Anatomical RIGHT (-X) thigh — matches BeanRig proxy `lL` at x = -0.128 */
  thighNegX?: THREE.Object3D;
  /** Anatomical RIGHT (-X) shin — matches BeanRig proxy `kL` */
  shinNegX?: THREE.Object3D;
  /** Anatomical LEFT (+X) thigh — matches BeanRig proxy `lR` at x = +0.128 */
  thighPosX?: THREE.Object3D;
  /** Anatomical LEFT (+X) shin — matches BeanRig proxy `kR` */
  shinPosX?: THREE.Object3D;
}

export interface GlbRestCalibration {
  armNegXBase: THREE.Quaternion;
  armNegXBaseInv: THREE.Quaternion;
  armPosXBase: THREE.Quaternion;
  armPosXBaseInv: THREE.Quaternion;
  hipsRestPos: THREE.Vector3;
  baseScale: number;
  baseOffsetY: number;
}

export interface GlbTemplateEntry {
  url: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  boundsMinY: number;
  boundsMaxY: number;
  bodyHeight: number;
  hasStandBelowZero: boolean;
}

export const GLB_SKIN_URLS = {
  chibiRockstar: '/models/skins/chibi_rockstar.glb',
  soccerBoy: '/models/skins/soccer_boy_with_stand.glb',
  winterGirl: '/models/skins/winter_girl.glb',
  tacticalAgent: '/models/skins/tactical_agent_v2.glb',
  cyberRabbit: '/models/skins/cyber_rabbit.glb',
  footballer9: '/models/skins/footballer_9_chibi_v2.glb',
  shadowNinja: '/models/skins/shadow_ninja.glb',
} as const;

const _identityQ = new THREE.Quaternion();
const _tmpQ1 = new THREE.Quaternion();
const _tmpQ2 = new THREE.Quaternion();
const _tmpV1 = new THREE.Vector3();
const _downVec = new THREE.Vector3(0, -1, 0);

/**
 * Pure helper mapping any Mixamo (`mixamorig:*`) or generic humanoid bone name list
 * onto the canonical slots expected by the BeanRig animation/emote bridge.
 */
export function resolveGlbBoneSlot(boneName: string): keyof GlbBoneMap | null {
  const n = boneName.replace(/^mixamorig:?/i, '').toLowerCase();
  if (n === 'root') return 'root';
  if (n === 'hips' || n === 'pelvis') return 'hips';
  if (n === 'spine') return 'spine';
  if (n === 'spine2' || n === 'chest' || n === 'upperchest') return 'chest';
  if (n === 'spine1') return 'spine';
  if (n === 'neck') return 'neck';
  if (n === 'head') return 'head';

  // Arms: in BeanRig, `aL` is at -X (character's anatomical Right) and `aR` is at +X (anatomical Left)
  if (n === 'rightarm' || n === 'rightupperarm' || n === 'arm_r' || n === 'upperarm_r') return 'armNegX';
  if (n === 'rightforearm' || n === 'rightlowerarm' || n === 'forearm_r' || n === 'lowerarm_r') return 'forearmNegX';
  if (n === 'leftarm' || n === 'leftupperarm' || n === 'arm_l' || n === 'upperarm_l') return 'armPosX';
  if (n === 'leftforearm' || n === 'leftlowerarm' || n === 'forearm_l' || n === 'lowerarm_l') return 'forearmPosX';

  // Legs: `lL` is at -X (anatomical Right), `lR` is at +X (anatomical Left)
  if (n === 'rightupleg' || n === 'rightthigh' || n === 'thigh_r' || n === 'upleg_r') return 'thighNegX';
  if (n === 'rightleg' || n === 'rightlowerleg' || n === 'rightshin' || n === 'shin_r' || n === 'calf_r') return 'shinNegX';
  if (n === 'leftupleg' || n === 'leftthigh' || n === 'thigh_l' || n === 'upleg_l') return 'thighPosX';
  if (n === 'leftleg' || n === 'leftlowerleg' || n === 'leftshin' || n === 'shin_l' || n === 'calf_l') return 'shinPosX';

  return null;
}

/**
 * Pure helper deciding whether a triangle belongs to the unwanted baked stand in `soccer_boy_with_stand.glb`.
 * Strips any triangle touching a vertex below `yThreshold` OR predominantly weighted to the `Root` bone.
 */
export function shouldStripStandTriangle(
  ys: [number, number, number],
  rootWeights: [number, number, number],
  yThreshold = -0.002,
  weightThreshold = 0.5
): boolean {
  if (ys[0] < yThreshold || ys[1] < yThreshold || ys[2] < yThreshold) return true;
  if (
    rootWeights[0] > weightThreshold ||
    rootWeights[1] > weightThreshold ||
    rootWeights[2] > weightThreshold
  ) {
    return true;
  }
  return false;
}

/**
 * Strips the baked circular stand from a SkinnedMesh whose stand vertices sit below y=0 or bind to `Root`.
 * Mutates only the cloned template's index buffer and preserves all body vertices, UVs, normals, and textures untouched.
 */
function stripStandFromScene(root: THREE.Group): number {
  let removedTris = 0;
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (!skinned.isSkinnedMesh || !skinned.geometry) return;
    const geo = skinned.geometry;
    const posAttr = geo.getAttribute('position');
    const skinIdxAttr = geo.getAttribute('skinIndex');
    const skinWAttr = geo.getAttribute('skinWeight');
    if (!posAttr || !skinIdxAttr || !skinWAttr || !skinned.skeleton) return;

    const rootJointIdx = skinned.skeleton.bones.findIndex(
      (b) => (b.name || '').replace(/^mixamorig:?/i, '').toLowerCase() === 'root'
    );
    if (rootJointIdx < 0) return;

    const indexAttr = geo.getIndex();
    const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
    if (triCount <= 0) return;

    const getRootWeight = (vIdx: number): number => {
      let w = 0;
      for (let k = 0; k < 4; k++) {
        if (skinIdxAttr.getComponent(vIdx, k) === rootJointIdx) {
          w += skinWAttr.getComponent(vIdx, k);
        }
      }
      return w;
    };

    const kept: number[] = [];
    for (let t = 0; t < triCount; t++) {
      const a = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const b = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const c = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
      const strip = shouldStripStandTriangle(
        [posAttr.getY(a), posAttr.getY(b), posAttr.getY(c)],
        [getRootWeight(a), getRootWeight(b), getRootWeight(c)]
      );
      if (strip) {
        removedTris++;
      } else {
        kept.push(a, b, c);
      }
    }

    if (removedTris > 0 && kept.length > 0) {
      geo.setIndex(kept);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
    }
  });
  return removedTris;
}

/** Measures the true bounding box of vertices bound predominantly to body bones (ignoring any stripped stand) */
function computeBodyBounds(scene: THREE.Group): { minY: number; maxY: number } {
  scene.updateMatrixWorld(true);
  let minY = Infinity;
  let maxY = -Infinity;
  const v = new THREE.Vector3();
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const posAttr = mesh.geometry.getAttribute('position');
    if (!posAttr) return;
    const idxAttr = mesh.geometry.getIndex();
    const count = idxAttr ? idxAttr.count : posAttr.count;
    const step = count > 18000 ? 3 : 1;
    for (let i = 0; i < count; i += step) {
      const vi = idxAttr ? idxAttr.getX(i) : i;
      v.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
  });
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return computeTemplateBounds(scene);
  return { minY, maxY };
}

/**
 * Pure quaternion helper converting a BeanRig arm pose quaternion (authored for `-Y` hanging rest)
 * into a GLB T-pose/A-pose upper-arm bone quaternion.
 */
export function computeRetargetedArmQuat(
  proxyQuat: THREE.Quaternion,
  restToDownBase: THREE.Quaternion,
  out: THREE.Quaternion
): THREE.Quaternion {
  return out.copy(proxyQuat).multiply(restToDownBase);
}

/**
 * Pure quaternion helper converting a BeanRig elbow pose quaternion into a GLB child forearm bone
 * quaternion relative to the rotated parent upper arm frame.
 */
export function computeRetargetedForearmQuat(
  proxyQuat: THREE.Quaternion,
  restToDownBase: THREE.Quaternion,
  restToDownBaseInv: THREE.Quaternion,
  out: THREE.Quaternion
): THREE.Quaternion {
  return out.copy(restToDownBaseInv).multiply(proxyQuat).multiply(restToDownBase);
}

function collectBoneMap(root: THREE.Object3D): GlbBoneMap {
  const map: GlbBoneMap = {};
  const hasSpine2 = { value: false };
  root.traverse((obj) => {
    const raw = obj.name || '';
    const cleaned = raw.replace(/^mixamorig:?/i, '').toLowerCase();
    if (cleaned === 'spine2' || cleaned === 'chest' || cleaned === 'upperchest') {
      hasSpine2.value = true;
    }
    const slot = resolveGlbBoneSlot(raw);
    if (!slot) return;
    if (slot === 'spine' && cleaned === 'spine1' && map.spine) {
      // If Spine exists, promote Spine1 into chest only when Spine2/Chest is absent
      if (!hasSpine2.value && !map.chest) map.chest = obj;
      return;
    }
    if (!map[slot]) {
      map[slot] = obj;
    }
  });
  return map;
}

function computeArmRestToDown(armBone: THREE.Object3D | undefined, fallbackDirX: -1 | 1): THREE.Quaternion {
  if (armBone && armBone.children.length > 0) {
    const childPos = armBone.children[0].position;
    if (childPos.lengthSq() > 1e-6) {
      _tmpV1.copy(childPos).normalize();
      return new THREE.Quaternion().setFromUnitVectors(_tmpV1, _downVec);
    }
  }
  _tmpV1.set(fallbackDirX, 0, 0);
  return new THREE.Quaternion().setFromUnitVectors(_tmpV1, _downVec);
}

function computeTemplateBounds(scene: THREE.Group): { minY: number; maxY: number } {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  if (box.isEmpty()) return { minY: 0, maxY: 1.4 };
  return { minY: box.min.y, maxY: box.max.y };
}

// ---------- Cached template loader & reactive hydration subscribers ----------

const templateCache = new Map<string, GlbTemplateEntry>();
const failedCache = new Set<string>();
const pendingLoads = new Map<string, Promise<GlbTemplateEntry | null>>();
const readyListeners = new Map<string, Set<(entry: GlbTemplateEntry) => void>>();
const anySkinReadyListeners = new Set<(url: string) => void>();

export function subscribeAnyGlbSkinReady(cb: (url: string) => void): () => void {
  anySkinReadyListeners.add(cb);
  return () => {
    anySkinReadyListeners.delete(cb);
  };
}

let sharedLoader: GLTFLoader | null = null;
function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    try {
      sharedLoader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      // MeshoptDecoder optional fallback
    }
  }
  return sharedLoader;
}

export function getCachedGlbSkin(url: string | undefined | null): GlbTemplateEntry | null {
  if (!url) return null;
  return templateCache.get(url) ?? null;
}

export function loadGlbSkinTemplate(url: string): Promise<GlbTemplateEntry | null> {
  if (!isSafeAssetUrl(url)) return Promise.resolve(null);
  const cached = templateCache.get(url);
  if (cached) return Promise.resolve(cached);
  if (failedCache.has(url)) return Promise.resolve(null);
  const inflight = pendingLoads.get(url);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        failedCache.add(url);
        return null;
      }
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        failedCache.add(url);
        return null;
      }
      const buf = await res.arrayBuffer();
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        getLoader().parse(buf, '', resolve, reject);
      });
      const scene = gltf.scene || new THREE.Group();
      // Remove baked stand from `soccer_boy_with_stand.glb` cleanly while leaving every body triangle untouched
      if (url.toLowerCase().includes('soccer_boy_with_stand')) {
        stripStandFromScene(scene);
      }
      const bounds = computeBodyBounds(scene);
      const hasStandBelowZero = false;
      const bodyHeight = Math.max(0.4, bounds.maxY - bounds.minY);
      const entry: GlbTemplateEntry = {
        url,
        scene,
        animations: gltf.animations ?? [],
        boundsMinY: bounds.minY,
        boundsMaxY: bounds.maxY,
        bodyHeight,
        hasStandBelowZero,
      };
      templateCache.set(url, entry);

      // Notify any waiting callers (Lobby, Shop, Vault, Modes)
      const listeners = readyListeners.get(url);
      if (listeners) {
        readyListeners.delete(url);
        listeners.forEach((cb) => {
          try {
            cb(entry);
          } catch {
            // Keep other listeners running
          }
        });
      }
      anySkinReadyListeners.forEach((cb) => {
        try {
          cb(url);
        } catch {
          // Keep other listeners running
        }
      });
      return entry;
    } catch {
      failedCache.add(url);
      return null;
    } finally {
      pendingLoads.delete(url);
    }
  })();

  pendingLoads.set(url, task);
  return task;
}

export function onGlbSkinReady(url: string, cb: (entry: GlbTemplateEntry) => void): () => void {
  const cached = templateCache.get(url);
  if (cached) {
    cb(cached);
    return () => {};
  }
  let set = readyListeners.get(url);
  if (!set) {
    set = new Set();
    readyListeners.set(url, set);
  }
  set.add(cb);
  void loadGlbSkinTemplate(url);
  return () => {
    set?.delete(cb);
  };
}

let preloadedAll = false;
export function preloadBuiltInGlbSkins(): Promise<void> {
  if (preloadedAll) return Promise.resolve();
  preloadedAll = true;
  return Promise.all([
    loadGlbSkinTemplate(GLB_SKIN_URLS.chibiRockstar),
    loadGlbSkinTemplate(GLB_SKIN_URLS.soccerBoy),
    loadGlbSkinTemplate(GLB_SKIN_URLS.winterGirl),
    loadGlbSkinTemplate(GLB_SKIN_URLS.tacticalAgent),
    loadGlbSkinTemplate(GLB_SKIN_URLS.cyberRabbit),
    loadGlbSkinTemplate(GLB_SKIN_URLS.footballer9),
    loadGlbSkinTemplate(GLB_SKIN_URLS.shadowNinja),
  ]).then(() => undefined);
}

export interface GlbHeadMetric {
  radius: number;
  centerY: number;
  centerZ: number;
  parentScale: number;
  headNode: THREE.Object3D;
}

export interface GlbRigInstance {
  wrapper: THREE.Group;
  bones: GlbBoneMap;
  calibration: GlbRestCalibration;
  headMetric: GlbHeadMetric;
  syncFromProxies: (proxies: {
    root: THREE.Group;
    torso: THREE.Group;
    aL: THREE.Group;
    aR: THREE.Group;
    eL: THREE.Group;
    eR: THREE.Group;
    lL: THREE.Group;
    lR: THREE.Group;
    kL: THREE.Group;
    kR: THREE.Group;
    head: THREE.Group;
  }) => void;
  resetPose: () => void;
}

/**
 * Instantiates a pure, unmodified clone of a cached GLB skin with exact scale grounding
 * and zero-GC bone retargeting driven directly by BeanRig proxies (so ALL animations & emotes work).
 */
export function instantiateGlbRig(
  entry: GlbTemplateEntry,
  targetHeight = 1.6
): GlbRigInstance {
  const cloned = SkeletonUtils.clone(entry.scene) as THREE.Group;

  // Preserve original materials & textures untouched; only enable crisp shadows & prevent frustum pop
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m) {
          m.userData.shared = true;
        }
      });
      if (mesh.geometry) {
        mesh.geometry.userData.shared = true;
      }
    }
  });

  const baseScale = targetHeight / Math.max(0.2, entry.bodyHeight);
  // Sit the model flush on y = 0 (lifting the baked stand if minY < 0 so nothing sinks underground)
  const baseOffsetY = -entry.boundsMinY * baseScale;

  const modelPivot = new THREE.Group();
  modelPivot.name = 'GlbSkinPivot';
  cloned.scale.setScalar(baseScale);
  cloned.position.set(0, baseOffsetY, 0);
  modelPivot.add(cloned);

  const wrapper = new THREE.Group();
  wrapper.name = 'GlbSkinWrapper';
  wrapper.add(modelPivot);

  const bones = collectBoneMap(cloned);
  const armNegXBase = computeArmRestToDown(bones.armNegX, -1);
  const armPosXBase = computeArmRestToDown(bones.armPosX, 1);
  const calibration: GlbRestCalibration = {
    armNegXBase,
    armNegXBaseInv: armNegXBase.clone().invert(),
    armPosXBase,
    armPosXBaseInv: armPosXBase.clone().invert(),
    hipsRestPos: bones.hips ? bones.hips.position.clone() : new THREE.Vector3(),
    baseScale,
    baseOffsetY,
  };

  // Start in a clean relaxed hanging pose instead of raw T-pose before first tick
  const resetPose = () => {
    if (bones.armNegX) bones.armNegX.quaternion.copy(calibration.armNegXBase);
    if (bones.armPosX) bones.armPosX.quaternion.copy(calibration.armPosXBase);
    if (bones.forearmNegX) bones.forearmNegX.quaternion.copy(_identityQ);
    if (bones.forearmPosX) bones.forearmPosX.quaternion.copy(_identityQ);
    if (bones.thighNegX) bones.thighNegX.quaternion.copy(_identityQ);
    if (bones.thighPosX) bones.thighPosX.quaternion.copy(_identityQ);
    if (bones.shinNegX) bones.shinNegX.quaternion.copy(_identityQ);
    if (bones.shinPosX) bones.shinPosX.quaternion.copy(_identityQ);
    if (bones.spine) bones.spine.quaternion.copy(_identityQ);
    if (bones.chest) bones.chest.quaternion.copy(_identityQ);
    if (bones.head) bones.head.quaternion.copy(_identityQ);
    if (bones.hips) bones.hips.position.copy(calibration.hipsRestPos);
    modelPivot.position.set(0, 0, 0);
    modelPivot.rotation.set(0, 0, 0);
  };
  resetPose();

  const syncFromProxies: GlbRigInstance['syncFromProxies'] = (proxies) => {
    // Root motion (jumps, backflips, bounce, crawls)
    modelPivot.position.copy(proxies.root.position);
    modelPivot.rotation.copy(proxies.root.rotation);

    // Torso split smoothly across Spine & Chest/Spine2
    _tmpQ1.copy(proxies.torso.quaternion);
    if (bones.spine && bones.chest) {
      bones.spine.quaternion.copy(_identityQ).slerp(_tmpQ1, 0.55);
      bones.chest.quaternion.copy(_identityQ).slerp(_tmpQ1, 0.45);
    } else if (bones.spine) {
      bones.spine.quaternion.copy(_tmpQ1);
    } else if (bones.chest) {
      bones.chest.quaternion.copy(_tmpQ1);
    }

    // Head look / nod / dance tilt
    if (bones.head) {
      bones.head.quaternion.copy(_identityQ).slerp(proxies.head.quaternion, 0.92);
    }

    // Upper arms (`aL` = -X anatomical Right, `aR` = +X anatomical Left)
    if (bones.armNegX) {
      computeRetargetedArmQuat(proxies.aL.quaternion, calibration.armNegXBase, _tmpQ2);
      bones.armNegX.quaternion.copy(_tmpQ2);
    }
    if (bones.armPosX) {
      computeRetargetedArmQuat(proxies.aR.quaternion, calibration.armPosXBase, _tmpQ2);
      bones.armPosX.quaternion.copy(_tmpQ2);
    }

    // Forearms / Elbows conjugated into arm local frame
    if (bones.forearmNegX) {
      computeRetargetedForearmQuat(
        proxies.eL.quaternion,
        calibration.armNegXBase,
        calibration.armNegXBaseInv,
        _tmpQ2
      );
      bones.forearmNegX.quaternion.copy(_tmpQ2);
    }
    if (bones.forearmPosX) {
      computeRetargetedForearmQuat(
        proxies.eR.quaternion,
        calibration.armPosXBase,
        calibration.armPosXBaseInv,
        _tmpQ2
      );
      bones.forearmPosX.quaternion.copy(_tmpQ2);
    }

    // Legs (rest pose is already straight down `-Y`, facing `+Z`)
    if (bones.thighNegX) bones.thighNegX.quaternion.copy(proxies.lL.quaternion);
    if (bones.thighPosX) bones.thighPosX.quaternion.copy(proxies.lR.quaternion);
    if (bones.shinNegX) bones.shinNegX.quaternion.copy(proxies.kL.quaternion);
    if (bones.shinPosX) bones.shinPosX.quaternion.copy(proxies.kR.quaternion);
  };

  // Measure head-bone local radius/center respecting chibi vs stylized-humanoid head proportions
  const headNode = bones.head ?? cloned;
  wrapper.updateMatrixWorld(true);
  const headWorldPos = new THREE.Vector3();
  headNode.getWorldPosition(headWorldPos);
  const headTopWorldY = targetHeight;
  const spanAboveNeck = Math.max(0.28, Math.min(0.68, headTopWorldY - headWorldPos.y));
  const urlLower = (entry.url || '').toLowerCase();
  const widthRatio = urlLower.includes('chibi_rockstar')
    ? 0.56
    : urlLower.includes('soccer_boy')
      ? 0.52
      : urlLower.includes('winter_girl')
        ? 0.41
        : urlLower.includes('tactical_agent')
          ? 0.44
          : 0.48;
  const estHeadRadius = spanAboveNeck * widthRatio;
  const headWorldScale = new THREE.Vector3();
  headNode.getWorldScale(headWorldScale);
  const headMetric: GlbHeadMetric = {
    radius: estHeadRadius,
    centerY: spanAboveNeck * (urlLower.includes('soccer_boy') ? 0.48 : 0.46),
    centerZ: 0.0,
    parentScale: Math.max(0.1, headWorldScale.y),
    headNode,
  };

  return {
    wrapper,
    bones,
    calibration,
    headMetric,
    syncFromProxies,
    resetPose,
  };
}
