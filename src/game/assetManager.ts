import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  evaluateGlbAuditWarnings,
  isSafeAssetUrl,
  type GlbAuditSummary,
  type ManifestSocketId,
} from './contentManifest';
import { pushDevLog } from './devLog';

export interface LoadedGlbAsset {
  url: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  audit: GlbAuditSummary;
  lod?: THREE.LOD;
}

const DEFAULT_DRACO_PATH = '/assets/draco/';

export class GlbAssetManager {
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader | null = null;
  private activeObjectUrls = new Set<string>();
  private cache = new Map<string, { scene: THREE.Group; animations: THREE.AnimationClip[]; audit: GlbAuditSummary }>();
  private dracoConfigured = false;

  constructor(dracoDecoderPath?: string) {
    this.gltfLoader = new GLTFLoader();
    try {
      this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      pushDevLog('warn', 'AssetMgr', 'MeshoptDecoder غير متاح في هذه البيئة — سيتم التحميل بدونه.');
    }
    if (dracoDecoderPath) {
      this.configureDraco(dracoDecoderPath);
    }
  }

  configureDraco(decoderPath = DEFAULT_DRACO_PATH): void {
    if (this.dracoConfigured) return;
    try {
      const draco = new DRACOLoader();
      draco.setDecoderPath(decoderPath);
      this.gltfLoader.setDRACOLoader(draco);
      this.dracoLoader = draco;
      this.dracoConfigured = true;
    } catch (err) {
      pushDevLog('warn', 'AssetMgr', `تعذر تهيئة DRACOLoader: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async loadFromFile(file: File): Promise<LoadedGlbAsset> {
    const buffer = await file.arrayBuffer();
    const asset = await this.parseBuffer(buffer, file.name, buffer.byteLength);
    pushDevLog('info', 'GLTFLoader', `تم تحميل ${file.name} (${Math.round(buffer.byteLength / 1024)} KB, ${asset.audit.triangles} مثلث)`);
    return asset;
  }

  async loadFromUrl(url: string, options?: { useCache?: boolean; dracoPath?: string }): Promise<LoadedGlbAsset> {
    if (!isSafeAssetUrl(url)) {
      const msg = `تم رفض رابط GLB غير آمن: ${url}`;
      pushDevLog('error', 'GLTFLoader', msg);
      throw new Error(msg);
    }
    if (options?.dracoPath) {
      this.configureDraco(options.dracoPath);
    }
    if (options?.useCache && this.cache.has(url)) {
      const cached = this.cache.get(url)!;
      return {
        url,
        scene: cached.scene.clone(true),
        animations: cached.animations,
        audit: cached.audit,
      };
    }

    const res = await fetch(url);
    if (!res.ok) {
      const msg = `فشل تحميل GLB (${res.status}): ${url}`;
      pushDevLog('error', 'GLTFLoader', msg);
      throw new Error(msg);
    }
    const buf = await res.arrayBuffer();
    const loaded = await this.parseBuffer(buf, url, buf.byteLength);
    if (options?.useCache) {
      this.cache.set(url, {
        scene: loaded.scene.clone(true),
        animations: loaded.animations,
        audit: loaded.audit,
      });
    }
    return loaded;
  }

  async parseBuffer(buffer: ArrayBuffer, label: string, byteLength?: number): Promise<LoadedGlbAsset> {
    return new Promise<LoadedGlbAsset>((resolve, reject) => {
      this.gltfLoader.parse(
        buffer,
        '',
        (gltf: GLTF) => {
          const root = gltf.scene || new THREE.Group();
          normalizeAndGroundModel(root);
          const audit = auditGltfScene(root, gltf.animations ?? [], byteLength ?? buffer.byteLength);
          if (audit.warnings.length > 0) {
            audit.warnings.forEach((w) => pushDevLog('warn', 'GLB Audit', `${label}: ${w}`));
          }
          resolve({
            url: label,
            scene: root,
            animations: gltf.animations ?? [],
            audit,
          });
        },
        (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          pushDevLog('error', 'GLTFLoader', `فشل قراءة ${label}: ${msg}`);
          reject(new Error(msg));
        }
      );
    });
  }

  /**
   * Builds a simple 2-level LOD wrapper (full detail near, scaled/wire proxy far for low-end phones).
   */
  createLodWrapper(highDetail: THREE.Object3D, lowDetail?: THREE.Object3D): THREE.LOD {
    const lod = new THREE.LOD();
    lod.addLevel(highDetail, 0);
    if (lowDetail) {
      lod.addLevel(lowDetail, 16);
    } else {
      const box = new THREE.Box3().setFromObject(highDetail);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.4, size.x), Math.max(0.6, size.y), Math.max(0.4, size.z)),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 })
      );
      proxy.position.copy(center);
      lod.addLevel(proxy, 26);
    }
    return lod;
  }

  trackBlobUrl(url: string): string {
    this.activeObjectUrls.add(url);
    return url;
  }

  evictCache(url?: string): void {
    if (url) {
      const entry = this.cache.get(url);
      if (entry) {
        disposeObject3D(entry.scene);
        this.cache.delete(url);
      }
      return;
    }
    for (const entry of this.cache.values()) {
      disposeObject3D(entry.scene);
    }
    this.cache.clear();
  }

  dispose(): void {
    this.evictCache();
    this.activeObjectUrls.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // Ignore already revoked
      }
    });
    this.activeObjectUrls.clear();
    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
      this.dracoConfigured = false;
    }
  }
}

/**
 * Recursively disposes geometries, materials, and texture maps on non-shared objects
 * so skin swapping in Android WebView never leaks GPU or system RAM.
 */
export function disposeObject3D(root: THREE.Object3D | null | undefined): {
  geometries: number;
  materials: number;
  textures: number;
} {
  const counts = { geometries: 0, materials: 0, textures: 0 };
  if (!root) return counts;

  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTexs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & { skeleton?: THREE.Skeleton };
    if (mesh.geometry && !mesh.geometry.userData?.shared && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
      counts.geometries++;
    }
    if (mesh.skeleton) {
      try {
        mesh.skeleton.dispose();
      } catch {
        // Safe fallback across Three revisions
      }
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || mat.userData?.shared || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        const texFields: Array<THREE.Texture | null | undefined> = [
          std.map,
          std.normalMap,
          std.roughnessMap,
          std.metalnessMap,
          std.aoMap,
          std.emissiveMap,
          std.bumpMap,
          std.alphaMap,
        ];
        for (const tex of texFields) {
          if (tex && !tex.userData?.shared && !disposedTexs.has(tex)) {
            disposedTexs.add(tex);
            tex.dispose();
            counts.textures++;
          }
        }
        mat.dispose();
        counts.materials++;
      }
    }
  });

  if (root.parent) {
    root.parent.remove(root);
  }
  return counts;
}

export function normalizeAndGroundModel(root: THREE.Object3D, targetHeight = 2.1): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const height = Math.max(0.01, size.y);
  const scale = targetHeight / height;
  root.scale.multiplyScalar(scale);
  root.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(root);
  const center = scaledBox.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= scaledBox.min.y;
}

export function auditGltfScene(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
  bytes: number
): GlbAuditSummary {
  let triangles = 0;
  let meshes = 0;
  let bones = 0;
  let maxTextureDim = 0;
  let hasNormalMap = false;
  let hasOrmMap = false;
  const textureSet = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) bones++;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const geo = mesh.geometry;
    if (geo) {
      if (geo.index) triangles += geo.index.count / 3;
      else if (geo.attributes.position) triangles += geo.attributes.position.count / 3;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std) continue;
      if (std.normalMap) hasNormalMap = true;
      if (std.roughnessMap || std.metalnessMap || std.aoMap) hasOrmMap = true;
      const list = [
        std.map,
        std.normalMap,
        std.roughnessMap,
        std.metalnessMap,
        std.aoMap,
        std.emissiveMap,
      ];
      for (const tex of list) {
        if (!tex || textureSet.has(tex)) continue;
        textureSet.add(tex);
        const img = tex.image as { width?: number; height?: number } | undefined;
        if (img) {
          maxTextureDim = Math.max(maxTextureDim, img.width || 0, img.height || 0);
        }
      }
    }
  });

  const roundedTris = Math.round(triangles);
  const warnings = evaluateGlbAuditWarnings({
    bytes,
    triangles: roundedTris,
    maxTextureDim,
    hasNormalMap,
    hasOrmMap,
  });

  return {
    bytes,
    triangles: roundedTris,
    meshes,
    bones,
    textures: textureSet.size,
    maxTextureDim,
    hasNormalMap,
    hasOrmMap,
    clips: animations.map((c) => c.name || 'clip'),
    warnings,
  };
}

/**
 * Finds the best attachment bone/node matching back/head/hand sockets on either
 * standard Mixamo/Human GLB rigs or procedural BeanRig groups.
 */
export function findBoneSocket(root: THREE.Object3D, socket: ManifestSocketId): THREE.Object3D | null {
  if (socket === 'none') return null;
  const patterns: Record<Exclude<ManifestSocketId, 'none'>, RegExp> = {
    head: /(head|hat|helmet)/i,
    back: /(spine2|upperchest|chest|torso|back|spine)/i,
    hand: /(righthand|hand_r|r_hand|armr|weapon)/i,
  };
  const rx = patterns[socket];
  let matched: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (matched) return;
    if ((obj as THREE.Bone).isBone && rx.test(obj.name)) {
      matched = obj;
    }
  });
  if (matched) return matched;
  root.traverse((obj) => {
    if (matched) return;
    if (obj !== root && rx.test(obj.name)) {
      matched = obj;
    }
  });
  return matched;
}

/**
 * Procedural multi-part socket props for testing Bone/Socket attachment inside Dev Room.
 */
export function buildSocketAccessoryProp(socket: Exclude<ManifestSocketId, 'none'>): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `socket_prop_${socket}`;
  if (socket === 'back') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.56, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.6 })
    );
    const leftThruster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 })
    );
    leftThruster.position.set(-0.18, -0.06, -0.08);
    const rightThruster = leftThruster.clone();
    rightThruster.position.x = 0.18;
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const nozzleL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 10), glowMat);
    nozzleL.rotation.x = Math.PI;
    nozzleL.position.set(-0.18, -0.34, -0.08);
    const nozzleR = nozzleL.clone();
    nozzleR.position.x = 0.18;
    grp.add(body, leftThruster, rightThruster, nozzleL, nozzleR);
    grp.position.set(0, 0.96, -0.36);
  } else if (socket === 'head') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.045, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.92 })
    );
    band.rotation.x = Math.PI / 2;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.2,
        roughness: 0.15,
      })
    );
    gem.position.set(0, 0.1, 0.31);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.025, 8, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xfacc15,
        emissiveIntensity: 0.7,
        roughness: 0.25,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.36;
    grp.add(band, gem, halo);
    grp.position.set(0, 1.88, 0);
  } else {
    // Hand plasma blaster
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.22, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.4 })
    );
    const barrel = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.14, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.8 })
    );
    barrel.position.set(0, 0.12, 0.22);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.46, 10),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.6,
        roughness: 0.15,
      })
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.12, 0.24);
    grp.add(grip, barrel, core);
    grp.position.set(0.56, 0.92, 0.22);
  }
  grp.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return grp;
}

/**
 * Captures a clean PNG data URL thumbnail from the current WebGL renderer
 * immediately after rendering (preserving crisp sRGB output).
 */
export function captureRendererThumbnail(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera
): string | null {
  try {
    if (renderer.getContext().isContextLost()) return null;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/webp', 0.82);
  } catch {
    try {
      return renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }
}

export const sharedAssetManager = new GlbAssetManager();
