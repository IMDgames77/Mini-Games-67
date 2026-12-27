import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type WeaponEffectId, getCatalogOverride, parseHexColor } from './catalogOverrides';

export const WEAPON_PACK_URL = '/models/weapons/low-poly_weapon_asset_pack.glb';

export interface WeaponPackModelMeta {
  name: string;
  label: string;
  category: 'sniper' | 'ar' | 'smg' | 'lmg' | 'shotgun' | 'pistol' | 'ww2';
  targetLength: number;
  rotY?: number;
}

/** Curated weapons extracted cleanly from `low-poly_weapon_asset_pack.glb` */
export const WEAPON_PACK_MODELS: WeaponPackModelMeta[] = [
  { name: 'AK47', label: 'AK-47 كلاسيك', category: 'ar', targetLength: 0.78 },
  { name: 'ScarH', label: 'SCAR-H تكتيكي', category: 'ar', targetLength: 0.76 },
  { name: 'M16A4', label: 'M16A4 عسكري', category: 'ar', targetLength: 0.8 },
  { name: 'G36', label: 'G36 كوماندو', category: 'ar', targetLength: 0.74 },
  { name: 'XM8', label: 'XM8 مستقبلي', category: 'ar', targetLength: 0.74 },
  { name: 'AA12', label: 'AA-12 أوتو شوتغن', category: 'shotgun', targetLength: 0.76 },
  { name: 'L115_Awp', label: 'AWP قناص أسطوري', category: 'sniper', targetLength: 0.96 },
  { name: 'VSS_Sniper', label: 'VSS صامت', category: 'sniper', targetLength: 0.82 },
  { name: 'Barett', label: 'Barrett مضاد للدروع', category: 'sniper', targetLength: 1.02 },
  { name: 'M249', label: 'M249 رشاش ثقيل', category: 'lmg', targetLength: 0.86 },
  { name: 'M60', label: 'M60 مدفع آلي', category: 'lmg', targetLength: 0.88 },
  { name: 'Minigun', label: 'Minigun دوّار', category: 'lmg', targetLength: 0.9 },
  { name: 'Mp5K', label: 'MP5K رشاش خفيف', category: 'smg', targetLength: 0.54 },
  { name: 'P90', label: 'P90 تكتيكي', category: 'smg', targetLength: 0.56 },
  { name: 'Kriss_Vector', label: 'Kriss Vector', category: 'smg', targetLength: 0.56 },
  { name: 'Uzi', label: 'Uzi سريع', category: 'smg', targetLength: 0.48 },
  { name: 'FN2000', label: 'FN2000 فضائي', category: 'smg', targetLength: 0.68 },
  { name: 'Famas', label: 'FAMAS رشقة', category: 'smg', targetLength: 0.72 },
  { name: 'Spas_12', label: 'SPAS-12 شوتغن', category: 'shotgun', targetLength: 0.76 },
  { name: 'SawedOff', label: 'شوتغن مقطوع', category: 'shotgun', targetLength: 0.5 },
  { name: 'Deagle', label: 'Desert Eagle', category: 'pistol', targetLength: 0.4 },
  { name: 'Glock17', label: 'Glock 17', category: 'pistol', targetLength: 0.36 },
  { name: 'Revolver', label: 'ريفولفر كلاسيكي', category: 'pistol', targetLength: 0.42 },
  { name: 'Usp45_Silenced', label: 'USP-45 كاتم', category: 'pistol', targetLength: 0.44 },
  { name: 'Sten', label: 'Sten WW2', category: 'ww2', targetLength: 0.66 },
  { name: 'PPHS', label: 'PPSh WW2', category: 'ww2', targetLength: 0.72 },
  { name: 'M1Garand', label: 'M1 Garand', category: 'ww2', targetLength: 0.86 },
  { name: 'M1911', label: 'M1911 WW2', category: 'ww2', targetLength: 0.36 },
  { name: 'LugerP08', label: 'Luger P08', category: 'ww2', targetLength: 0.38 },
];

export interface WeaponEffectStyle {
  emissiveIntensity: number;
  metalnessBoost: number;
  roughness: number;
  clearcoat: number;
  auraColor: number | null;
  auraOpacity: number;
}

/** Pure helper mapping weapon visual effect id -> PBR & aura accent parameters */
export function getWeaponEffectStyle(
  effect: WeaponEffectId,
  accentColor: number
): WeaponEffectStyle {
  switch (effect) {
    case 'neon':
      return { emissiveIntensity: 1.05, metalnessBoost: 0.55, roughness: 0.16, clearcoat: 1.0, auraColor: accentColor, auraOpacity: 0.55 };
    case 'fire':
      return { emissiveIntensity: 0.95, metalnessBoost: 0.45, roughness: 0.24, clearcoat: 0.75, auraColor: 0xff5722, auraOpacity: 0.5 };
    case 'ice':
      return { emissiveIntensity: 0.82, metalnessBoost: 0.72, roughness: 0.1, clearcoat: 1.0, auraColor: 0x38bdf8, auraOpacity: 0.5 };
    case 'gold':
      return { emissiveIntensity: 0.42, metalnessBoost: 0.96, roughness: 0.14, clearcoat: 0.95, auraColor: 0xffd54f, auraOpacity: 0.38 };
    case 'glow':
      return { emissiveIntensity: 0.62, metalnessBoost: 0.62, roughness: 0.2, clearcoat: 0.8, auraColor: accentColor, auraOpacity: 0.3 };
    default:
      return { emissiveIntensity: 0.12, metalnessBoost: 0.35, roughness: 0.36, clearcoat: 0.3, auraColor: null, auraOpacity: 0 };
  }
}

export interface WeaponPackCache {
  models: Map<string, THREE.Group>;
}

let cachedPack: WeaponPackCache | null = null;
let failedPack = false;
let pendingPack: Promise<WeaponPackCache | null> | null = null;
const readyListeners = new Set<(pack: WeaponPackCache) => void>();

let sharedWeaponLoader: GLTFLoader | null = null;
function getLoader(): GLTFLoader {
  if (!sharedWeaponLoader) {
    sharedWeaponLoader = new GLTFLoader();
    try {
      sharedWeaponLoader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      // Optional decoder fallback
    }
  }
  return sharedWeaponLoader;
}

export function getCachedWeaponPack(): WeaponPackCache | null {
  return cachedPack;
}

export function loadWeaponPack(): Promise<WeaponPackCache | null> {
  if (cachedPack) return Promise.resolve(cachedPack);
  if (failedPack) return Promise.resolve(null);
  if (pendingPack) return pendingPack;

  pendingPack = (async () => {
    try {
      const res = await fetch(WEAPON_PACK_URL);
      if (!res.ok) {
        failedPack = true;
        return null;
      }
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        failedPack = true;
        return null;
      }
      const buf = await res.arrayBuffer();
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        getLoader().parse(buf, '', resolve, reject);
      });

      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const models = new Map<string, THREE.Group>();
      const wanted = new Set(WEAPON_PACK_MODELS.map((m) => m.name));

      root.traverse((obj) => {
        if (!wanted.has(obj.name)) return;
        const clone = obj.clone(true);
        // Reset world transform offset so each weapon is extracted at local origin cleanly
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.scale.set(1, 1, 1);

        // Preserve original vertex/geometry sharing, tag geometries shared so disposal is safe
        clone.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.geometry) {
            mesh.geometry.userData.shared = true;
          }
        });

        const wrap = new THREE.Group();
        wrap.name = `WeaponTemplate_${obj.name}`;
        wrap.add(clone);
        models.set(obj.name, wrap);
      });

      cachedPack = { models };
      readyListeners.forEach((cb) => {
        try {
          cb(cachedPack!);
        } catch {
          // Keep other subscribers running
        }
      });
      readyListeners.clear();
      return cachedPack;
    } catch {
      failedPack = true;
      return null;
    } finally {
      pendingPack = null;
    }
  })();

  return pendingPack;
}

export function onWeaponPackReady(cb: (pack: WeaponPackCache) => void): () => void {
  if (cachedPack) {
    cb(cachedPack);
    return () => {};
  }
  readyListeners.add(cb);
  void loadWeaponPack();
  return () => {
    readyListeners.delete(cb);
  };
}

/**
 * Extracts one weapon from the shared low-poly weapon pack, normalizes its barrel axis to `-Z`
 * (matching BuildGun convention in Clash Squad / Vault / Lobby), and applies custom PBR color tint + effect ring.
 */
export function instantiateGlbWeapon(params: {
  pack: WeaponPackCache;
  modelName: string;
  wpIdx: number;
  baseColor: number;
  emissiveColor?: number;
  effect?: WeaponEffectId;
}): THREE.Group | null {
  const { pack, modelName, wpIdx, baseColor, emissiveColor, effect } = params;
  const ov = getCatalogOverride('wp', wpIdx);
  const resolvedName = ov?.weaponModelName || modelName;
  const template = pack.models.get(resolvedName) ?? pack.models.get(modelName);
  if (!template) return null;

  const meta =
    WEAPON_PACK_MODELS.find((m) => m.name === resolvedName) ??
    WEAPON_PACK_MODELS.find((m) => m.name === modelName);
  const targetLen = meta?.targetLength ?? 0.72;

  const colorHex = parseHexColor(ov?.weaponColorHex, baseColor);
  const emissiveHex = parseHexColor(ov?.weaponEmissiveHex, emissiveColor ?? colorHex);
  const resolvedEffect: WeaponEffectId = ov?.weaponEffect ?? effect ?? (emissiveColor ? 'glow' : 'none');
  const style = getWeaponEffectStyle(resolvedEffect, emissiveHex);

  const tintColor = new THREE.Color(colorHex);
  const emColor = new THREE.Color(emissiveHex);

  const clone = template.clone(true);
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matName = (origMat?.name || '').toLowerCase();
    const isGlass = matName.includes('glass');
    const isAccent = !matName.includes('black') && !matName.includes('darkgray') && !isGlass;

    if (isGlass) {
      mesh.material = new THREE.MeshPhysicalMaterial({
        color: 0x67e8f9,
        emissive: emColor,
        emissiveIntensity: 0.45,
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.72,
      });
    } else if (isAccent || resolvedEffect === 'gold' || resolvedEffect === 'ice' || resolvedEffect === 'fire') {
      const tinted = origMat && 'color' in origMat && origMat.color instanceof THREE.Color
        ? origMat.color.clone().lerp(tintColor, resolvedEffect === 'gold' ? 0.88 : 0.72)
        : tintColor.clone();
      mesh.material = new THREE.MeshPhysicalMaterial({
        color: tinted,
        metalness: style.metalnessBoost,
        roughness: style.roughness,
        clearcoat: style.clearcoat,
        emissive: emColor,
        emissiveIntensity: style.emissiveIntensity,
      });
    } else {
      const darkBase = origMat && 'color' in origMat && origMat.color instanceof THREE.Color
        ? origMat.color.clone()
        : new THREE.Color(0x262b35);
      mesh.material = new THREE.MeshStandardMaterial({
        color: darkBase,
        metalness: 0.72,
        roughness: 0.34,
        emissive: style.auraColor ? emColor : new THREE.Color(0x000000),
        emissiveIntensity: style.auraColor ? style.emissiveIntensity * 0.25 : 0,
      });
    }
  });

  // Measure bounds and rotate longest horizontal axis onto -Z (barrel forward)
  const pivot = new THREE.Group();
  pivot.add(clone);
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  clone.position.set(-center.x, -center.y, -center.z);
  const orient = new THREE.Group();
  orient.add(pivot);
  // If weapon is wider along X than Z, rotate -90 deg so barrel muzzle aligns forward along -Z
  if (size.x > size.z * 1.15) {
    orient.rotation.y = -Math.PI / 2;
  }
  if (meta?.rotY) {
    orient.rotation.y += meta.rotY;
  }

  const maxSpan = Math.max(0.001, size.x, size.y, size.z);
  const scale = targetLen / maxSpan;

  const wrapper = new THREE.Group();
  wrapper.name = `GlbWeapon_${resolvedName}`;
  wrapper.userData.isGlbWeapon = true;
  wrapper.userData.weaponModelName = resolvedName;
  wrapper.userData.weaponEffect = resolvedEffect;
  orient.scale.setScalar(scale);
  wrapper.add(orient);

  // Subtle lightweight effect accent strip along the top rail (mobile-safe, fits all 29 weapons cleanly)
  if (style.auraColor != null && style.auraOpacity > 0) {
    const glowMat = new THREE.MeshBasicMaterial({
      color: style.auraColor,
      transparent: true,
      opacity: style.auraOpacity * 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const railStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.009, targetLen * 0.38),
      glowMat
    );
    railStrip.position.set(0, 0.068, 0);
    wrapper.add(railStrip);
  }

  return wrapper;
}
