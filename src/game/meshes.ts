import * as THREE from 'three';
import { AS, MAPD } from './data/rawAssets';
import {
  createBrushedMetalBumpTexture,
  createContactShadowTexture,
  createPlayer456ChestTexture,
  getToonGradient,
} from './textures';
import {
  clamp,
  HATS,
  type GuardMaskShape,
  type SkinItem,
  type WeaponSkinItem,
} from './rules';
import {
  getCachedGlbSkin,
  instantiateGlbRig,
  onGlbSkinReady,
  type GlbTemplateEntry,
} from './glbRigAdapter';
import {
  getCachedGlbHat,
  instantiateGlbHat,
  onGlbHatReady,
  type HatTemplateEntry,
} from './glbHatAdapter';
import {
  getCachedWeaponPack,
  instantiateGlbWeapon,
  onWeaponPackReady,
  type WeaponPackCache,
} from './glbWeaponAdapter';
import { getCatalogOverride } from './catalogOverrides';

function b64u(q: string): Uint8Array {
  const b = atob(q);
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}

interface HeroPalette {
  skin: THREE.Color;
  shirt: THREE.Color;
  pants: THREE.Color;
  shoe: THREE.Color;
  hair: THREE.Color;
  accent: THREE.Color;
}

function heroPalette(sk: Pick<SkinItem, 'c' | 'tp'>, skinIdx?: number): HeroPalette {
  const c = new THREE.Color(sk.c);
  const dk = c.clone().multiplyScalar(0.55);
  const tp = sk.tp;
  let skin = new THREE.Color(0xf5c396);
  let shirt = c.clone();
  let pants = dk.clone();
  let shoe = new THREE.Color(0xf8fafc);
  let hair = new THREE.Color(0x3b2314);
  let accent = new THREE.Color(0xffd54f);

  if (tp === 'b') {
    if (skinIdx === 1 || sk.c === 0x0284c7) {
      shirt = new THREE.Color(0x1d8cf8);
      pants = new THREE.Color(0x1e293b);
      shoe = new THREE.Color(0x38bdf8);
      hair = new THREE.Color(0x172554);
      accent = new THREE.Color(0x60a5fa);
    } else if (skinIdx === 2 || sk.c === 0x16a34a) {
      shirt = new THREE.Color(0x43a047);
      pants = new THREE.Color(0x1b5e20);
      shoe = new THREE.Color(0x2e7d32);
      hair = new THREE.Color(0x2e7d32);
      accent = new THREE.Color(0xa5d6a7);
    } else if (skinIdx === 5 || sk.c === 0xffd740) {
      skin = new THREE.Color(0xffd54f);
      shirt = new THREE.Color(0xffc107);
      pants = new THREE.Color(0xe6a100);
      shoe = new THREE.Color(0xffd54f);
      hair = new THREE.Color(0xffb300);
      accent = new THREE.Color(0xfff59d);
    } else {
      shirt = new THREE.Color(0xe53935);
      pants = new THREE.Color(0x181c24);
      shoe = new THREE.Color(0xd32f2f);
      hair = new THREE.Color(0x4a2511);
      accent = new THREE.Color(0xff8a80);
    }
  } else if (tp === 'p456') {
    shirt = new THREE.Color(0x0f766e);
    pants = new THREE.Color(0x0d5c56);
    shoe = new THREE.Color(0xffffff);
    hair = new THREE.Color(0x161922);
    accent = new THREE.Color(0xf8fafc);
  } else if (tp === 'guard') {
    skin = new THREE.Color(0x141821);
    shirt = new THREE.Color(0xdc143c);
    pants = new THREE.Color(0xb91c1c);
    shoe = new THREE.Color(0x11151d);
    hair = new THREE.Color(0x11151d);
    accent = new THREE.Color(0x181b24);
  } else if (tp === 'ninja') {
    skin = new THREE.Color(0xf3c6a2);
    shirt = new THREE.Color(0x1e222b);
    pants = new THREE.Color(0x151921);
    shoe = new THREE.Color(0x12151c);
    hair = new THREE.Color(0x181c24);
    accent = new THREE.Color(0x2b313e);
  } else if (tp === 'panda') {
    skin = new THREE.Color(0xffffff);
    shirt = new THREE.Color(0xff7043);
    pants = new THREE.Color(0x1c1e24);
    shoe = new THREE.Color(0x1c1e24);
    hair = new THREE.Color(0xffffff);
  } else if (tp === 'robot') {
    skin = c.clone();
    shirt = c.clone();
    pants = new THREE.Color(0x455a64);
    shoe = new THREE.Color(0x263238);
    hair = c.clone();
    accent = new THREE.Color(0x00e5ff);
  } else if (tp === 'capy') {
    skin = new THREE.Color(0xb88655);
    shirt = new THREE.Color(0x1e88e5);
    pants = new THREE.Color(0x1e3a8a);
    shoe = new THREE.Color(0x4e342e);
    hair = new THREE.Color(0x7a4e2d);
  } else if (tp === 'dragon' || tp === 'banana') {
    skin = c.clone();
    shirt = c.clone();
    pants = c.clone();
    shoe = tp === 'banana' ? new THREE.Color(0xd32f2f) : dk.clone();
    hair = dk.clone();
  } else if (tp === 'pirate') {
    skin = new THREE.Color(0xf2d1b3);
    shirt = new THREE.Color(0xb71c1c);
    pants = new THREE.Color(0x1e293b);
    shoe = new THREE.Color(0x3e2723);
    hair = new THREE.Color(0x1e293b);
  } else if (tp === 'valkyrie') {
    skin = new THREE.Color(0xa5f3fc);
    shirt = new THREE.Color(0x06b6d4);
    pants = new THREE.Color(0x0e7490);
    shoe = new THREE.Color(0xcffafe);
    hair = new THREE.Color(0xe0f7fa);
  } else if (tp === 'samurai') {
    skin = new THREE.Color(0xf3cfb6);
    shirt = new THREE.Color(0xe11d48);
    pants = new THREE.Color(0x1f2430);
    shoe = new THREE.Color(0x14171f);
    hair = new THREE.Color(0x111318);
  } else if (tp === 'astronaut') {
    skin = new THREE.Color(0xf6d5b8);
    shirt = new THREE.Color(0xf8fafc);
    pants = new THREE.Color(0xcbd5e1);
    shoe = new THREE.Color(0x334155);
    hair = new THREE.Color(0x3b2618);
    accent = new THREE.Color(0x00e5ff);
  } else if (tp === 'wizard') {
    skin = new THREE.Color(0xebd4c2);
    shirt = new THREE.Color(0x5b21b6);
    pants = new THREE.Color(0x2e1065);
    shoe = new THREE.Color(0x1e1b4b);
    hair = new THREE.Color(0xe2e8f0);
    accent = new THREE.Color(0xc084fc);
  } else if (tp === 'racer') {
    skin = new THREE.Color(0xf4c7a1);
    shirt = new THREE.Color(0x0284c7);
    pants = new THREE.Color(0x0f172a);
    shoe = new THREE.Color(0xf97316);
    hair = new THREE.Color(0x1e293b);
    accent = new THREE.Color(0xf97316);
  } else if (tp === 'commando') {
    skin = new THREE.Color(0xe6be9a);
    shirt = new THREE.Color(0x7c6244);
    pants = new THREE.Color(0x4a3f2f);
    shoe = new THREE.Color(0x2d241c);
    hair = new THREE.Color(0x2b1d12);
  } else if (tp === 'ghost') {
    skin = new THREE.Color(0x1e293b);
    shirt = new THREE.Color(0x0f172a);
    pants = new THREE.Color(0x1e293b);
    shoe = new THREE.Color(0x0284c7);
    hair = new THREE.Color(0x94a3b8);
    accent = new THREE.Color(0x38bdf8);
  } else if (tp === 'pharaoh') {
    skin = new THREE.Color(0xdca974);
    shirt = new THREE.Color(0xd97706);
    pants = new THREE.Color(0xfef3c7);
    shoe = new THREE.Color(0xb45309);
    hair = new THREE.Color(0x111827);
    accent = new THREE.Color(0xfbbf24);
  } else if (tp === 'cyber') {
    skin = new THREE.Color(0x0f172a);
    shirt = new THREE.Color(0x0891b2);
    pants = new THREE.Color(0x164e63);
    shoe = new THREE.Color(0x22d3ee);
    hair = new THREE.Color(0x06b6d4);
    accent = new THREE.Color(0x00e5ff);
  } else if (tp === 'mecha') {
    skin = new THREE.Color(0xcbd5e1);
    shirt = new THREE.Color(0x4f46e5);
    pants = new THREE.Color(0x312e81);
    shoe = new THREE.Color(0x1e1b4b);
    hair = new THREE.Color(0xe2e8f0);
    accent = new THREE.Color(0x818cf8);
  } else if (tp === 'panther') {
    skin = new THREE.Color(0x13111c);
    shirt = new THREE.Color(0x2e1065);
    pants = new THREE.Color(0x1a1033);
    shoe = new THREE.Color(0xa855f7);
    hair = new THREE.Color(0x09090b);
    accent = new THREE.Color(0xc084fc);
  } else if (tp === 'starGirl') {
    skin = new THREE.Color(0xfad5ba);
    shirt = new THREE.Color(0x9ca3af);
    pants = new THREE.Color(0x3b6ea5);
    shoe = new THREE.Color(0xdc2626);
    hair = new THREE.Color(0xdcb06d);
    accent = new THREE.Color(0x7d8590);
  } else if (tp === 'rockstar') {
    skin = new THREE.Color(0xf7d0b6);
    shirt = new THREE.Color(0x17181d);
    pants = new THREE.Color(0x262930);
    shoe = new THREE.Color(0x181a20);
    hair = new THREE.Color(0x14151a);
    accent = new THREE.Color(0xd946ef);
  } else if (tp === 'yamalStar') {
    skin = new THREE.Color(0xc88a5d);
    shirt = new THREE.Color(0x0b3d91);
    pants = new THREE.Color(0x0b2559);
    shoe = new THREE.Color(0xec4899);
    hair = new THREE.Color(0x141110);
    accent = new THREE.Color(0xfbbf24);
  } else if (tp === 'blueRockstar') {
    skin = new THREE.Color(0xf7d4bc);
    shirt = new THREE.Color(0x38bdf8);
    pants = new THREE.Color(0x7cb9e8);
    shoe = new THREE.Color(0xd1d5db);
    hair = new THREE.Color(0x161820);
    accent = new THREE.Color(0xe0f2fe);
  }

  return { skin, shirt, pants, shoe, hair, accent };
}

let outlineMaterial: THREE.ShaderMaterial | null = null;
function getOutlineMat(): THREE.ShaderMaterial {
  if (!outlineMaterial) {
    outlineMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader:
        'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*0.0085,1.0);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(0.08,0.11,0.18,1.0);}',
    });
    outlineMaterial.userData.shared = true;
  }
  return outlineMaterial;
}

let sharedShadowPlaneGeo: THREE.PlaneGeometry | null = null;
function getShadowPlaneGeo(): THREE.PlaneGeometry {
  if (!sharedShadowPlaneGeo) {
    sharedShadowPlaneGeo = new THREE.PlaneGeometry(1.42, 1.42);
    sharedShadowPlaneGeo.userData.shared = true;
  }
  return sharedShadowPlaneGeo;
}

let sharedShadowPlaneMat: THREE.MeshBasicMaterial | null = null;
function getShadowPlaneMat(): THREE.MeshBasicMaterial {
  if (!sharedShadowPlaneMat) {
    sharedShadowPlaneMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    sharedShadowPlaneMat.userData.shared = true;
  }
  return sharedShadowPlaneMat;
}

export function buildCrown(): THREE.Group {
  const g = new THREE.Group();
  const gd = new THREE.MeshPhysicalMaterial({
    color: 0xffd028,
    metalness: 0.94,
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.55,
    emissive: 0x4d3000,
    emissiveIntensity: 0.22,
  });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.82 });
  const cols = [0xff1744, 0x00e5ff, 0x4ade80, 0xffd54f, 0xb388ff];
  const add = (geo: THREE.BufferGeometry, mt: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geo, mt);
    o.position.set(x, y, z);
    o.castShadow = true;
    g.add(o);
    return o;
  };
  add(new THREE.CylinderGeometry(0.4, 0.36, 0.24, 20), gd, 0, 0.12, 0);
  const rim = add(new THREE.TorusGeometry(0.36, 0.055, 8, 22), velvet, 0, 0.02, 0);
  rim.rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const q = (i / 5) * Math.PI * 2;
    const x = Math.sin(q) * 0.34;
    const z = Math.cos(q) * 0.34;
    add(new THREE.ConeGeometry(0.105, 0.42, 8), gd, x, 0.42, z);
    add(
      new THREE.SphereGeometry(0.072, 12, 10),
      new THREE.MeshStandardMaterial({
        color: cols[i],
        metalness: 0.25,
        roughness: 0.12,
        emissive: cols[i],
        emissiveIntensity: 0.72,
      }),
      x,
      0.66,
      z
    );
  }
  return g;
}

export function buildPirateHat(): THREE.Group {
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: 0x311b47, roughness: 0.55 });
  const trimM = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.84, roughness: 0.18 });
  const featherM = new THREE.MeshStandardMaterial({ color: 0xff1744, roughness: 0.45 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.16, 8), bodyM);
  brim.scale.set(1.15, 1, 0.85);
  brim.position.y = 0.08;
  g.add(brim);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.34, 12), bodyM);
  top.position.y = 0.28;
  g.add(top);
  const goldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.04, 8, 22), trimM);
  goldTrim.rotation.x = Math.PI / 2;
  goldTrim.scale.set(1.1, 0.82, 1);
  goldTrim.position.y = 0.16;
  g.add(goldTrim);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.14, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  badge.position.set(0, 0.28, 0.52);
  g.add(badge);
  const featherPivot = new THREE.Group();
  featherPivot.position.set(0.48, 0.36, -0.05);
  const feather = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.52, 8), featherM);
  feather.position.set(0.12, 0.22, 0);
  feather.rotation.z = -0.58;
  featherPivot.add(feather);
  g.userData.springNode = featherPivot;
  g.add(featherPivot);
  return g;
}

export function buildValkyrieHelm(): THREE.Group {
  const g = new THREE.Group();
  const iceM = new THREE.MeshPhysicalMaterial({
    color: 0x4dd0e1,
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1,
    emissive: 0x00838f,
    emissiveIntensity: 0.4,
  });
  const crestM = new THREE.MeshStandardMaterial({ color: 0xe0f7fa, emissive: 0x00e5ff, emissiveIntensity: 0.48 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.24, 18), iceM);
  band.position.y = 0.12;
  g.add(band);
  const wingWrap = new THREE.Group();
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.54, 8), crestM);
  hornL.position.set(-0.56, 0.35, -0.05);
  hornL.rotation.z = 0.72;
  const hornR = hornL.clone();
  hornR.position.x = 0.56;
  hornR.rotation.z = -0.72;
  wingWrap.add(hornL, hornR);
  g.userData.springNode = wingWrap;
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 6), crestM);
  spike.position.set(0, 0.44, 0.18);
  g.add(wingWrap, spike);
  return g;
}

export function buildSpaceHelmet(): THREE.Group {
  const g = new THREE.Group();
  const shellM = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, clearcoat: 0.9 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.55, roughness: 0.25 });
  const visorM = new THREE.MeshPhysicalMaterial({
    color: 0xffb300,
    metalness: 0.92,
    roughness: 0.08,
    clearcoat: 1,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.3,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 16), shellM);
  dome.position.y = 0.06;
  g.add(dome);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.64, 18, 14, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.24, Math.PI * 0.46), visorM);
  visor.position.set(0, 0.08, 0.12);
  g.add(visor);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 8, 20), rimM);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.32;
  g.add(collar);
  const antPivot = new THREE.Group();
  antPivot.position.set(0.58, 0.25, -0.05);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.38, 6), rimM);
  ant.position.y = 0.18;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  tip.position.y = 0.38;
  antPivot.add(ant, tip);
  g.userData.springNode = antPivot;
  g.add(antPivot);
  return g;
}

export function buildSamuraiKabuto(): THREE.Group {
  const g = new THREE.Group();
  const armorM = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, metalness: 0.62, roughness: 0.26, clearcoat: 0.7 });
  const goldM = new THREE.MeshPhysicalMaterial({ color: 0xffd54f, metalness: 0.9, roughness: 0.16 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), armorM);
  bowl.position.y = 0.08;
  g.add(bowl);
  const neckGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.74, 0.28, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), darkM);
  neckGuard.material.side = THREE.DoubleSide;
  neckGuard.position.set(0, -0.02, -0.04);
  g.add(neckGuard);
  const crestWrap = new THREE.Group();
  const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.05), goldM);
  hornL.position.set(-0.22, 0.42, 0.46);
  hornL.rotation.z = 0.48;
  const hornR = hornL.clone();
  hornR.position.x = 0.22;
  hornR.rotation.z = -0.48;
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldM);
  jewel.position.set(0, 0.22, 0.54);
  crestWrap.add(hornL, hornR, jewel);
  g.userData.springNode = crestWrap;
  g.add(crestWrap);
  return g;
}

export interface BeanRig {
  root?: THREE.Group;
  torso?: THREE.Group;
  aL: THREE.Group;
  aR: THREE.Group;
  eL?: THREE.Group;
  eR?: THREE.Group;
  lL: THREE.Group;
  lR: THREE.Group;
  kL?: THREE.Group;
  kR?: THREE.Group;
  head: THREE.Group;
  br: THREE.Mesh[];
  mS?: THREE.Mesh;
  mO?: THREE.Mesh;
  tl?: THREE.Group[];
  spr?: THREE.Object3D[];
  halo?: THREE.Object3D[];
  emoteBall?: THREE.Mesh;
  isGlb?: boolean;
  syncGlbRig?: () => void;
}

let sharedEmoteBallGeo: THREE.SphereGeometry | null = null;
let sharedEmoteBallMat: THREE.MeshStandardMaterial | null = null;
function getEmoteBallAssets(): { geo: THREE.SphereGeometry; mat: THREE.MeshStandardMaterial } {
  if (!sharedEmoteBallGeo) {
    sharedEmoteBallGeo = new THREE.SphereGeometry(0.18, 20, 16);
    sharedEmoteBallGeo.userData.shared = true;
  }
  if (!sharedEmoteBallMat) {
    let map: THREE.CanvasTexture | undefined;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, 256, 128);
        g.fillStyle = '#111827';
        const pts: Array<[number, number, number]> = [
          [40, 34, 15], [128, 28, 16], [216, 36, 15],
          [84, 72, 16], [172, 72, 16],
          [40, 102, 14], [128, 108, 15], [216, 100, 14],
        ];
        pts.forEach(([px, py, r]) => {
          g.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
            const vx = px + Math.cos(a) * r;
            const vy = py + Math.sin(a) * r;
            if (k === 0) g.moveTo(vx, vy);
            else g.lineTo(vx, vy);
          }
          g.closePath();
          g.fill();
        });
        map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace;
      }
    }
    sharedEmoteBallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map,
      roughness: 0.35,
      metalness: 0.08,
    });
    sharedEmoteBallMat.userData.shared = true;
  }
  return { geo: sharedEmoteBallGeo, mat: sharedEmoteBallMat };
}

const SHARED_BEAN_SPHERES: Record<number, THREE.SphereGeometry> = {};
function getSharedBeanSphere(r: number): THREE.SphereGeometry {
  if (!SHARED_BEAN_SPHERES[r]) {
    const geo = new THREE.SphereGeometry(r, 26, 20);
    geo.userData.shared = true;
    SHARED_BEAN_SPHERES[r] = geo;
  }
  return SHARED_BEAN_SPHERES[r];
}

let sharedTorsoGeo: THREE.LatheGeometry | null = null;
let sharedLimbCapsuleGeo: THREE.CapsuleGeometry | null = null;
let sharedLegGeo: THREE.CapsuleGeometry | null = null;
let sharedWhMat: THREE.MeshBasicMaterial | null = null;
let sharedBkMat: THREE.MeshBasicMaterial | null = null;
let sharedSoleMat: THREE.MeshStandardMaterial | null = null;
let sharedBeltMat: THREE.MeshStandardMaterial | null = null;
let sharedBuckleMat: THREE.MeshPhysicalMaterial | null = null;
let sharedBrowGeo: THREE.CapsuleGeometry | null = null;

function getSharedTorsoGeo(): THREE.LatheGeometry {
  if (!sharedTorsoGeo) {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.22, 0.02),
      new THREE.Vector2(0.245, 0.1),
      new THREE.Vector2(0.23, 0.24),
      new THREE.Vector2(0.255, 0.39),
      new THREE.Vector2(0.215, 0.47),
      new THREE.Vector2(0.115, 0.495),
      new THREE.Vector2(0.0, 0.5),
    ];
    sharedTorsoGeo = new THREE.LatheGeometry(pts, 24);
    sharedTorsoGeo.scale(1.0, 1.0, 0.78);
    sharedTorsoGeo.userData.shared = true;
  }
  return sharedTorsoGeo;
}

function getSharedLimbCapsuleGeo(): THREE.CapsuleGeometry {
  if (!sharedLimbCapsuleGeo) {
    sharedLimbCapsuleGeo = new THREE.CapsuleGeometry(0.068, 0.088, 8, 16);
    sharedLimbCapsuleGeo.userData.shared = true;
  }
  return sharedLimbCapsuleGeo;
}

function getSharedLegGeo(): THREE.CapsuleGeometry {
  if (!sharedLegGeo) {
    sharedLegGeo = new THREE.CapsuleGeometry(0.088, 0.095, 8, 16);
    sharedLegGeo.userData.shared = true;
  }
  return sharedLegGeo;
}

let sharedForearmGeo: THREE.CapsuleGeometry | null = null;
let sharedShinGeo: THREE.CapsuleGeometry | null = null;
function getSharedForearmGeo(): THREE.CapsuleGeometry {
  if (!sharedForearmGeo) {
    sharedForearmGeo = new THREE.CapsuleGeometry(0.06, 0.088, 8, 14);
    sharedForearmGeo.userData.shared = true;
  }
  return sharedForearmGeo;
}
function getSharedShinGeo(): THREE.CapsuleGeometry {
  if (!sharedShinGeo) {
    sharedShinGeo = new THREE.CapsuleGeometry(0.078, 0.085, 8, 14);
    sharedShinGeo.userData.shared = true;
  }
  return sharedShinGeo;
}

function getSharedBeanMats() {
  if (!sharedWhMat) {
    sharedWhMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    sharedWhMat.userData.shared = true;
  }
  if (!sharedBkMat) {
    sharedBkMat = new THREE.MeshBasicMaterial({ color: 0x14161c });
    sharedBkMat.userData.shared = true;
  }
  if (!sharedSoleMat) {
    sharedSoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.46 });
    sharedSoleMat.userData.shared = true;
  }
  if (!sharedBeltMat) {
    sharedBeltMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.62 });
    sharedBeltMat.userData.shared = true;
  }
  if (!sharedBuckleMat) {
    sharedBuckleMat = new THREE.MeshPhysicalMaterial({ color: 0xffd54f, metalness: 0.9, roughness: 0.18 });
    sharedBuckleMat.userData.shared = true;
  }
  if (!sharedBrowGeo) {
    sharedBrowGeo = new THREE.CapsuleGeometry(0.018, 0.088, 4, 8);
    sharedBrowGeo.userData.shared = true;
  }
  return {
    wh: sharedWhMat,
    bk: sharedBkMat,
    soleMat: sharedSoleMat,
    beltMat: sharedBeltMat,
    buckleMat: sharedBuckleMat,
    browGeo: sharedBrowGeo,
  };
}

export function buildBean(
  skinInput: SkinItem | number,
  hat: number,
  skinIdx?: number,
  opts?: { guardMaskShape?: GuardMaskShape }
): THREE.Group {
  const sk: Pick<SkinItem, 'c' | 'tp'> =
    typeof skinInput === 'object' ? skinInput : { c: skinInput, tp: 'b' };
  const resolvedVariant =
    typeof skinIdx === 'number'
      ? skinIdx
      : sk.c === 0x0284c7
        ? 1
        : sk.c === 0x16a34a
          ? 2
          : sk.c === 0xffd740
            ? 5
            : 0;

  const g = new THREE.Group();
  const root = new THREE.Group();
  g.add(root);

  const u = g.userData as BeanRig;
  u.root = root;

  const hydrateWithGlb = (entry: GlbTemplateEntry) => {
    // Clear any procedural fallback meshes so the GLB skin renders pure and unmodified with zero extra parts
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
    const inst = instantiateGlbRig(entry, 1.6);
    g.add(inst.wrapper);

    // Subtle ground contact shadow matching scene aesthetic without touching the model
    const sh = new THREE.Mesh(getShadowPlaneGeo(), getShadowPlaneMat());
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.008;
    g.add(sh);

    // Invisible proxy nodes driven by all existing game animations & emotes
    const pRoot = new THREE.Group();
    const pTorso = new THREE.Group();
    const pAL = new THREE.Group();
    const pAR = new THREE.Group();
    const pEL = new THREE.Group();
    const pER = new THREE.Group();
    const pLL = new THREE.Group();
    const pLR = new THREE.Group();
    const pKL = new THREE.Group();
    const pKR = new THREE.Group();
    const pHead = new THREE.Group();

    const proxies = {
      root: pRoot,
      torso: pTorso,
      aL: pAL,
      aR: pAR,
      eL: pEL,
      eR: pER,
      lL: pLL,
      lR: pLR,
      kL: pKL,
      kR: pKR,
      head: pHead,
    };

    u.root = pRoot;
    u.torso = pTorso;
    u.aL = pAL;
    u.aR = pAR;
    u.eL = pEL;
    u.eR = pER;
    u.lL = pLL;
    u.lR = pLR;
    u.kL = pKL;
    u.kR = pKR;
    u.head = pHead;
    u.br = [];
    u.mS = undefined;
    u.mO = undefined;
    u.tl = undefined;
    u.spr = undefined;
    u.halo = undefined;
    u.emoteBall = undefined;
    u.isGlb = true;
    u.syncGlbRig = () => inst.syncFromProxies(proxies);

    // Attach equipped Hat/Mask (GLB or procedural) cleanly to the GLB Head bone — zero clipping or head distortion
    const mountHatOnGlbHead = () => {
      if (hat <= 0) return;
      const headNode = inst.headMetric.headNode;
      // Clear any previous hat attached by an async swap
      for (let i = headNode.children.length - 1; i >= 0; i--) {
        if (headNode.children[i].userData?.isGlbHat || headNode.children[i].userData?.isProcHatOnGlb) {
          headNode.remove(headNode.children[i]);
        }
      }
      const hatItem = HATS[hat];
      const hatOv = getCatalogOverride('hat', hat);
      const hatGlbPath = hatOv?.customGlbUrl || hatItem?.glbPath;
      if (hatGlbPath) {
        const applyHat = (hEntry: HatTemplateEntry) => {
          for (let i = headNode.children.length - 1; i >= 0; i--) {
            if (headNode.children[i].userData?.isGlbHat) headNode.remove(headNode.children[i]);
          }
          const hObj = instantiateGlbHat(hEntry, hatGlbPath, hat, inst.headMetric, resolvedVariant);
          // On GLB skins we cannot hide individual hair meshes without touching the body SkinnedMesh,
          // so give fullMask hats a slight clean extra clearance to prevent hair/face poke-through.
          if (hObj.userData.fitMode === 'fullMask') {
            hObj.scale.multiplyScalar(1.12);
          }
          headNode.add(hObj);
        };
        const cachedH = getCachedGlbHat(hatGlbPath);
        if (cachedH) applyHat(cachedH);
        else onGlbHatReady(hatGlbPath, applyHat);
      } else {
        // Attach procedural hats 1..8 cleanly scaled to GLB head dimensions
        let procHat: THREE.Group | null = null;
        let yRatio = 0.68;
        let extraScale = 1.0;
        if (hat === 1) { procHat = buildCrown(); yRatio = 0.86; extraScale = 0.96; }
        else if (hat === 5) { procHat = buildPirateHat(); yRatio = 0.78; extraScale = 0.98; }
        else if (hat === 6) { procHat = buildValkyrieHelm(); yRatio = 0.72; extraScale = 1.02; }
        else if (hat === 7) { procHat = buildSpaceHelmet(); yRatio = 0.04; extraScale = 1.12; }
        else if (hat === 8) { procHat = buildSamuraiKabuto(); yRatio = 0.44; extraScale = 1.04; }
        if (procHat) {
          const invP = 1 / Math.max(0.05, inst.headMetric.parentScale);
          const sc = (inst.headMetric.radius / 0.365) * 0.68 * extraScale * invP;
          procHat.scale.setScalar(sc);
          procHat.position.set(0, (inst.headMetric.centerY + inst.headMetric.radius * yRatio) * invP, 0);
          procHat.userData.isProcHatOnGlb = true;
          headNode.add(procHat);
        }
      }
    };
    mountHatOnGlbHead();

    // Relaxed natural idle arms immediately (never T-pose)
    pAL.rotation.set(0, 0, -0.14);
    pAR.rotation.set(0, 0, 0.14);
    pEL.rotation.set(-0.18, 0, 0);
    pER.rotation.set(-0.18, 0, 0);
    inst.syncFromProxies(proxies);
  };

  const skinOv = typeof skinIdx === 'number' ? getCatalogOverride('sk', skinIdx) : null;
  const glbPath = skinOv?.customGlbUrl || (typeof skinInput === 'object' ? skinInput.glbPath : undefined);
  if (glbPath) {
    const cachedGlb = getCachedGlbSkin(glbPath);
    if (cachedGlb) {
      hydrateWithGlb(cachedGlb);
      return g;
    }
    // Kick off async load and swap in-place seamlessly the moment the GLB template is ready
    onGlbSkinReady(glbPath, (entry) => {
      hydrateWithGlb(entry);
    });
  }

  const pal = heroPalette(sk, resolvedVariant);
  const gm3 = getToonGradient();
  const isGoldHero = sk.c === 0xffd740;
  const isCyberMetal = sk.tp === 'robot' || sk.tp === 'cyber' || sk.tp === 'mecha' || sk.tp === 'valkyrie';

  const makeMat = (col: THREE.Color | number, rough = 0.52, metal = 0.06) => {
    if (isGoldHero) {
      return new THREE.MeshPhysicalMaterial({
        color: col,
        metalness: 0.9,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        emissive: 0x5c3a00,
        emissiveIntensity: 0.24,
        envMapIntensity: 1.45,
      });
    }
    if (isCyberMetal) {
      return new THREE.MeshPhysicalMaterial({
        color: col,
        metalness: metal + 0.35,
        roughness: Math.max(0.14, rough - 0.24),
        clearcoat: 0.85,
        envMapIntensity: 1.15,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: col,
      roughness: rough,
      metalness: metal,
      envMapIntensity: 0.14,
    });
  };

  // Unified matte-satin PBR response across all standard heroes so center hero matches teammates
  const m = makeMat(sk.c, 0.58, 0.04);
  const skinMat = isGoldHero
    ? makeMat(pal.skin, 0.14, 0.9)
    : new THREE.MeshStandardMaterial({
        color: pal.skin,
        roughness: 0.68,
        metalness: 0.02,
        envMapIntensity: 0.1,
      });
  const shirtMat = makeMat(pal.shirt, 0.58, 0.04);
  const pantsMat = makeMat(pal.pants, 0.62, 0.04);
  const handMat =
    sk.tp === 'ninja' || sk.tp === 'guard' || sk.tp === 'racer' || sk.tp === 'commando' || sk.tp === 'ghost' || sk.tp === 'cyber' || sk.tp === 'panther'
      ? new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.64, envMapIntensity: 0.1 })
      : skinMat;

  const shared = getSharedBeanMats();
  const wh = shared.wh;
  const bk = shared.bk;
  const beltMat = shared.beltMat;
  const buckleMat = shared.buckleMat;

  const add = (
    geo: THREE.BufferGeometry,
    mt: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent?: THREE.Object3D
  ): THREE.Mesh => {
    const o = new THREE.Mesh(geo, mt);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    (parent || root).add(o);
    return o;
  };
  const pv = (x: number, y: number, z: number, parent?: THREE.Object3D): THREE.Group => {
    const q = new THREE.Group();
    q.position.set(x, y, z);
    (parent || root).add(q);
    return q;
  };
  const sp = (r: number) => getSharedBeanSphere(r);

  // 1) Articulated Waist/Spine Pivot (`torsoPivot` at y = 0.46) wrapping torso offset
  const torsoPivot = pv(0, 0.46, 0);
  u.torso = torsoPivot;
  const torso = pv(0, -0.46, 0, torsoPivot);
  const bodyMesh = add(getSharedTorsoGeo(), shirtMat, 0, 0.4, 0, torso);
  bodyMesh.add(new THREE.Mesh(bodyMesh.geometry, getOutlineMat()));

  // Pelvis / Shorts hem bridging hip sockets cleanly
  const hipCap = add(new THREE.SphereGeometry(0.225, 22, 16), pantsMat, 0, 0.43, 0, torso);
  hipCap.scale.set(1.04, 0.62, 0.8);

  // Sculpted neck
  add(new THREE.CylinderGeometry(0.09, 0.115, 0.13, 16), skinMat, 0, 0.915, 0, torso);

  // Collar / Crossover Kimono / Hoodie Collar
  const collarMat = new THREE.MeshStandardMaterial({
    color: sk.tp === 'ninja' ? 0x262b35 : sk.tp === 'guard' ? 0x181b22 : sk.tp === 'p456' ? 0xffffff : pal.accent,
    roughness: 0.55,
  });
  const collar = add(new THREE.TorusGeometry(0.118, 0.025, 10, 22), collarMat, 0, 0.875, 0.01, torso);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.06, 0.88, 1);

  if (sk.tp === 'ninja' || sk.tp === 'samurai') {
    [-1, 1].forEach((s) => {
      const lapel = add(
        new THREE.BoxGeometry(0.055, 0.28, 0.03),
        new THREE.MeshStandardMaterial({ color: sk.tp === 'ninja' ? 0x272c38 : 0x991b1b, roughness: 0.6 }),
        s * 0.045,
        0.74,
        0.18,
        torso
      );
      lapel.rotation.z = -s * 0.42;
    });
  }

  // Waist belt (hidden on seamless full-body animal/fruit skins)
  if (sk.tp !== 'banana' && sk.tp !== 'panda' && sk.tp !== 'pirate' && !isGoldHero) {
    const belt = add(new THREE.TorusGeometry(0.236, 0.026, 10, 24), beltMat, 0, 0.495, 0, torso);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.04, 0.78, 1);
    if (sk.tp === 'ninja') {
      const knot = add(sp(0.046), beltMat, 0.04, 0.495, 0.195, torso);
      [-1, 1].forEach((s) => {
        const sashTail = add(new THREE.BoxGeometry(0.042, 0.15, 0.018), beltMat, 0.04 + s * 0.03, 0.42, 0.198, torso);
        sashTail.rotation.z = s * 0.25;
      });
      void knot;
    } else {
      add(new THREE.BoxGeometry(0.088, 0.056, 0.026), buckleMat, 0, 0.495, 0.19, torso);
    }
  }

  // 2) Articulated L/R Arms with Shoulder + Elbow (`eL`/`eR`) + Rounded Hands & Thumbs
  const buildArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const armPv = pv(side * 0.222, 0.812, 0, torso);
    add(sp(0.072), shirtMat, 0, -0.01, 0, armPv);
    const upperSleeve = add(getSharedLimbCapsuleGeo(), shirtMat, 0, -0.085, 0, armPv);
    upperSleeve.add(new THREE.Mesh(upperSleeve.geometry, getOutlineMat()));

    // Articulated Elbow Pivot
    const elbowPv = pv(0, -0.155, 0, armPv);
    add(sp(0.062), shirtMat, 0, 0, 0, elbowPv);
    const forearm = add(getSharedForearmGeo(), shirtMat, 0, -0.062, 0, elbowPv);
    forearm.add(new THREE.Mesh(forearm.geometry, getOutlineMat()));

    const cuffMat = new THREE.MeshStandardMaterial({
      color: sk.tp === 'guard' ? 0x181b22 : sk.tp === 'ninja' ? 0x2b313e : pal.accent,
      roughness: 0.4,
      metalness: isGoldHero || sk.tp === 'pharaoh' ? 0.65 : 0.12,
    });
    const cuff = add(new THREE.TorusGeometry(0.062, 0.015, 8, 16), cuffMat, 0, -0.098, 0, elbowPv);
    cuff.rotation.x = Math.PI / 2;
    const hand = add(sp(0.072), handMat, 0, -0.155, 0.012, elbowPv);
    hand.scale.set(0.95, 1.05, 0.95);
    const thumb = add(sp(0.032), handMat, -side * 0.052, -0.146, 0.045, elbowPv);
    thumb.scale.set(0.9, 1.1, 0.9);
    return { shoulder: armPv, elbow: elbowPv };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  u.aL = leftArm.shoulder;
  u.aR = rightArm.shoulder;
  u.eL = leftArm.elbow;
  u.eR = rightArm.elbow;

  // 3) Articulated L/R Legs with Hip + Knee (`kL`/`kR`) + White-Soled Sport Sneakers (feet touch y = 0)
  const upperShoeMat = new THREE.MeshStandardMaterial({
    color: sk.tp === 'banana' ? 0xd32f2f : pal.shoe,
    roughness: isGoldHero ? 0.16 : 0.38,
    metalness: isGoldHero ? 0.88 : 0.12,
  });
  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const legPv = pv(side * 0.128, 0.43, 0);
    const thigh = add(getSharedLegGeo(), pantsMat, 0, -0.098, 0, legPv);
    thigh.add(new THREE.Mesh(thigh.geometry, getOutlineMat()));

    // Articulated Knee Pivot
    const kneePv = pv(0, -0.19, 0, legPv);
    add(sp(0.082), pantsMat, 0, 0, 0, kneePv);
    const shin = add(getSharedShinGeo(), pantsMat, 0, -0.068, 0, kneePv);
    shin.add(new THREE.Mesh(shin.geometry, getOutlineMat()));
    const pantCuff = add(new THREE.TorusGeometry(0.086, 0.018, 8, 18), pantsMat, 0, -0.105, 0.005, kneePv);
    pantCuff.rotation.x = Math.PI / 2;

    // Sport sneaker (bottom sits at local y = -0.24 => world y = 0.43 - 0.19 - 0.24 = 0)
    const shoeBody = add(sp(0.112), upperShoeMat, 0, -0.165, 0.055, kneePv);
    shoeBody.scale.set(0.96, 0.72, 1.42);
    const sole = add(new THREE.CylinderGeometry(0.115, 0.122, 0.038, 22), shared.soleMat, 0, -0.221, 0.056, kneePv);
    sole.scale.set(0.98, 1, 1.46);
    sole.castShadow = false;
    const collarRing = add(new THREE.TorusGeometry(0.086, 0.017, 8, 16), shared.soleMat, 0, -0.125, 0.018, kneePv);
    collarRing.rotation.x = Math.PI / 2;
    [0.082, 0.132].forEach((lz) => {
      add(new THREE.BoxGeometry(0.088, 0.014, 0.02), shared.soleMat, 0, -0.132, lz, kneePv);
    });
    return { hip: legPv, knee: kneePv };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  u.lL = leftLeg.hip;
  u.lR = rightLeg.hip;
  u.kL = leftLeg.knee;
  u.kR = rightLeg.knee;

  // 4) Sculpted Stylized Chibi Head (`hd` attached to torso so spine/waist leans move head cleanly!)
  const hd = pv(0, 1.24, 0, torso);
  u.head = hd;
  u.br = [];
  u.spr = [];
  u.halo = [];

  const headMat = sk.tp === 'ninja'
    ? new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.72 })
    : sk.tp === 'guard'
      ? new THREE.MeshStandardMaterial({ color: 0xdc143c, roughness: 0.56 })
      : isGoldHero
        ? makeMat(pal.skin, 0.12, 0.92)
        : skinMat;

  const headSphere = add(sp(0.365), headMat, 0, 0, 0, hd);
  headSphere.scale.set(1.06, 0.98, 0.99);
  headSphere.add(new THREE.Mesh(headSphere.geometry, getOutlineMat()));

  const needsEars =
    sk.tp === 'b' ||
    sk.tp === 'p456' ||
    sk.tp === 'pirate' ||
    sk.tp === 'samurai' ||
    sk.tp === 'wizard' ||
    sk.tp === 'racer' ||
    sk.tp === 'commando' ||
    sk.tp === 'pharaoh' ||
    sk.tp === 'starGirl' ||
    sk.tp === 'rockstar' ||
    sk.tp === 'yamalStar' ||
    sk.tp === 'blueRockstar';
  if (needsEars && !isGoldHero) {
    [-1, 1].forEach((s) => {
      const ear = add(sp(0.072), skinMat, s * 0.382, -0.02, -0.01, hd);
      ear.scale.set(0.46, 0.95, 0.75);
    });
  }

  // Helper to attach friendly Pixar eyes on face z ≈ 0.348 with subtle eyelid crease & arched brows
  const addExpressiveEyes = (eyeY = 0.015, eyeZ = 0.346, irisColor?: number, angryBrows = false) => {
    const irisMat = irisColor ? new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.2 }) : null;
    const warmLidMat = new THREE.MeshStandardMaterial({
      color: isGoldHero ? pal.skin : 0xd99b70,
      roughness: 0.65,
    });
    [-1, 1].forEach((s) => {
      // Soft glossy eye white scleral rim + dark pupil for lively readability
      const sclera = add(sp(0.056), wh, s * 0.126, eyeY, eyeZ - 0.008, hd);
      sclera.scale.set(0.92, 1.18, 0.34);

      const eye = add(sp(0.048), bk, s * 0.126, eyeY, eyeZ + 0.004, hd);
      eye.scale.set(0.84, 1.2, 0.38);

      if (irisMat) {
        const iris = add(sp(0.029), irisMat, s * 0.126, eyeY - 0.005, eyeZ + 0.015, hd);
        iris.scale.set(0.95, 1.12, 0.35);
        add(sp(0.017), bk, s * 0.126, eyeY - 0.004, eyeZ + 0.021, hd);
      }

      // Twin crisp specular catchlights
      add(sp(0.019), wh, s * 0.126 + 0.014, eyeY + 0.027, eyeZ + 0.025, hd);
      add(sp(0.009), wh, s * 0.126 - 0.012, eyeY - 0.014, eyeZ + 0.025, hd);

      // Subtle upper eyelid arc
      const lid = add(new THREE.TorusGeometry(0.05, 0.008, 6, 12, Math.PI), warmLidMat, s * 0.126, eyeY + 0.02, eyeZ + 0.008, hd);
      lid.scale.set(0.95, 0.9, 0.6);

      // Clean sculpted brow clearly separated above lid
      const b = add(shared.browGeo, bk, s * 0.126, eyeY + 0.112, eyeZ + 0.008, hd);
      b.scale.set(0.92, 1.0, 0.72);
      b.rotation.z = Math.PI / 2 + (angryBrows ? s * 0.2 : -s * 0.06);
      b.rotation.x = -0.18;
      b.userData.s = s;
      b.userData.baseY = eyeY + 0.112;
      b.userData.angry = angryBrows ? 1 : 0;
      u.br.push(b);
    });
  };

  // Subtle cute sculpted nose dot/bump aligned cleanly between eyes and mouth
  const addCuteNose = (noseY = -0.045, noseZ = 0.362) => {
    const noseMat = isGoldHero
      ? headMat
      : new THREE.MeshStandardMaterial({ color: 0xe6a67e, roughness: 0.64, metalness: 0.0 });
    const nose = add(sp(0.032), noseMat, 0, noseY, noseZ, hd);
    nose.scale.set(1.12, 0.82, 0.78);
  };

  // 5) Signature Skin Sculpts (all aligned cleanly to headR = 0.365 & torso y = 0.40..0.90)
  if (sk.tp === 'ninja') {
    // Layered ninja cowl folds + smooth skin eye-window + expressive eyes + fluttering ribbons + katana
    const maskCloth = new THREE.MeshStandardMaterial({ color: 0x161a23, roughness: 0.78 });
    const wrapBand = add(
      new THREE.TorusGeometry(0.358, 0.064, 14, 28),
      maskCloth,
      0,
      0.14,
      0,
      hd
    );
    wrapBand.rotation.x = Math.PI / 2 + 0.05;
    wrapBand.scale.set(1.06, 0.99, 1);

    const upperFold = add(new THREE.TorusGeometry(0.315, 0.042, 10, 24), maskCloth, 0, 0.22, -0.01, hd);
    upperFold.rotation.x = Math.PI / 2 + 0.08;
    upperFold.scale.set(1.04, 0.98, 1);

    const eyeWindow = add(
      new THREE.CylinderGeometry(0.37, 0.37, 0.145, 24, 1, true, -0.72, 1.44),
      new THREE.MeshStandardMaterial({ color: 0xf4c7a3, roughness: 0.58 }),
      0,
      0.036,
      0.012,
      hd
    );
    eyeWindow.castShadow = false;

    // Rounded cheek/nose mask bridge so eye-window looks softly contoured rather than boxed
    const faceMask = add(
      new THREE.SphereGeometry(0.374, 24, 16, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
      maskCloth,
      0,
      -0.014,
      0.012,
      hd
    );
    faceMask.scale.set(1.05, 0.98, 0.99);
    const noseBridge = add(sp(0.065), maskCloth, 0, -0.035, 0.345, hd);
    noseBridge.scale.set(1.8, 0.55, 0.6);

    addExpressiveEyes(0.044, 0.365, undefined, true);

    // Side-back headband knot + twin fluttering ribbons
    add(sp(0.058), maskCloth, -0.34, 0.135, -0.14, hd);
    u.tl = [-0.04, 0.05].map((offY, idx) => {
      const q = pv(-0.35, 0.135 + offY, -0.16, hd);
      const rib = add(new THREE.BoxGeometry(0.032, 0.075, 0.28), maskCloth, -0.05, 0, -0.13, q);
      rib.rotation.y = idx === 0 ? -0.45 : -0.25;
      rib.rotation.z = idx === 0 ? 0.3 : -0.2;
      return q;
    });

    // Diagonal back Katana
    const kat = new THREE.Group();
    kat.position.set(0, 0.72, -0.18);
    kat.rotation.z = -0.58;
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), bk, 0, 0, 0, kat);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), buckleMat, 0, 0.42, 0, kat);
    add(new THREE.BoxGeometry(0.12, 0.022, 0.05), buckleMat, 0, 0.35, 0, kat);
    torso.add(kat);
  } else if (sk.tp === 'guard') {
    const maskShape: GuardMaskShape = opts?.guardMaskShape ?? 'triangle';
    const maskMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e131b,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.58,
    });
    const facePlate = add(sp(0.355), maskMat, 0, 0.0, 0.03, hd);
    facePlate.scale.set(1.01, 0.97, 0.96);

    const hoodMat = new THREE.MeshStandardMaterial({ color: 0xdc143c, roughness: 0.56 });
    const hoodRim = add(new THREE.TorusGeometry(0.36, 0.052, 10, 26), hoodMat, 0, 0.02, 0.02, hd);
    hoodRim.scale.set(1.04, 0.98, 1);

    const emblemGeo =
      maskShape === 'circle'
        ? new THREE.RingGeometry(0.105, 0.15, 28)
        : maskShape === 'square'
          ? new THREE.RingGeometry(0.125, 0.17, 4)
          : new THREE.RingGeometry(0.12, 0.165, 3);
    const emblemMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xff4081,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });
    const emblemMesh = add(emblemGeo, emblemMat, 0, 0.02, 0.376, hd);
    if (maskShape === 'triangle') emblemMesh.rotation.z = Math.PI / 2;
    else if (maskShape === 'square') emblemMesh.rotation.z = Math.PI / 4;

    add(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), wh, 0, 0.68, 0.195, torso);
    add(new THREE.BoxGeometry(0.065, 0.075, 0.036), beltMat, 0.13, 0.5, 0.18, torso);
    add(new THREE.BoxGeometry(0.065, 0.075, 0.036), beltMat, -0.13, 0.5, 0.18, torso);
  } else if (sk.tp === 'banana') {
    const visorGlass = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.78,
      roughness: 0.08,
      clearcoat: 1,
      side: THREE.DoubleSide,
    });
    const curvedShades = add(
      new THREE.CylinderGeometry(0.375, 0.375, 0.12, 24, 1, true, -0.82, 1.64),
      visorGlass,
      0,
      0.04,
      0.01,
      hd
    );
    curvedShades.castShadow = false;
    const gleam = add(new THREE.CylinderGeometry(0.38, 0.38, 0.022, 16, 1, true, -0.62, 0.45), wh, 0, 0.07, 0.012, hd);
    gleam.castShadow = false;

    const grin = add(new THREE.TorusGeometry(0.075, 0.015, 8, 16, Math.PI), bk, 0, -0.11, 0.35, hd);
    grin.rotation.z = Math.PI;

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.78 });
    const stem = add(new THREE.CylinderGeometry(0.048, 0.095, 0.24, 12), stemMat, 0, 0.43, -0.02, hd);
    stem.rotation.x = -0.18;
    const peelMat = new THREE.MeshPhysicalMaterial({ color: 0xfde047, roughness: 0.32, clearcoat: 0.5 });
    for (let pi = 0; pi < 4; pi++) {
      const ang = (pi / 4) * Math.PI * 2 + Math.PI * 0.25;
      const flap = add(new THREE.ConeGeometry(0.075, 0.2, 6), peelMat, Math.sin(ang) * 0.16, 0.82, Math.cos(ang) * 0.13, torso);
      flap.rotation.z = -Math.sin(ang) * 1.15;
      flap.rotation.x = Math.cos(ang) * 1.15;
    }
  } else if (sk.tp === 'capy') {
    const furDark = new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 0.85 });
    const furMid = new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.88 });
    const sn = add(sp(0.21), furDark, 0, -0.04, 0.29, hd);
    sn.scale.set(1.12, 0.86, 1.08);
    [-1, 1].forEach((s) => {
      add(sp(0.03), bk, s * 0.065, 0.01, 0.495, hd);
      const ear = add(sp(0.095), furMid, s * 0.31, 0.26, -0.02, hd);
      ear.scale.set(0.68, 1.0, 0.52);
      add(sp(0.05), furDark, s * 0.31, 0.25, 0.02, hd);
      add(new THREE.BoxGeometry(0.11, 0.03, 0.04), bk, s * 0.14, 0.1, 0.34, hd);
      const b = add(shared.browGeo, bk, s * 0.14, 0.16, 0.34, hd);
      b.rotation.z = Math.PI / 2;
      b.userData.s = s;
      u.br.push(b);
    });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.5 });
    add(new THREE.BoxGeometry(0.07, 0.05, 0.04), tieMat, 0, 0.84, 0.13, torso);
    add(new THREE.ConeGeometry(0.052, 0.22, 4), tieMat, 0, 0.71, 0.18, torso).rotation.z = Math.PI;
  } else if (sk.tp === 'dragon') {
    const gd = new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: 0xff6d00,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const wingM = new THREE.MeshStandardMaterial({
      color: 0xffab00,
      emissive: 0xff3d00,
      emissiveIntensity: 0.3,
      roughness: 0.35,
    });
    [-1, 1].forEach((s) => {
      add(new THREE.ConeGeometry(0.08, 0.32, 8), gd, s * 0.18, 0.34, 0, hd).rotation.z = -s * 0.3;
      add(sp(0.065), new THREE.MeshBasicMaterial({ color: 0xffea00 }), s * 0.13, 0.04, 0.34, hd);
      const wg = add(new THREE.ConeGeometry(0.3, 0.72, 3), wingM, s * 0.34, 0.78, -0.24, torso);
      wg.rotation.z = -s * 1.1;
      u.spr!.push(wg);
    });
    add(new THREE.BoxGeometry(0.075, 0.38, 0.18), gd, 0, 0.7, -0.2, torso);
    add(new THREE.BoxGeometry(0.22, 0.26, 0.04), new THREE.MeshStandardMaterial({ color: 0xffcc80, roughness: 0.65 }), 0, 0.66, 0.18, torso);
    const tail = add(new THREE.ConeGeometry(0.14, 0.68, 8), m, 0, 0.42, -0.3, torso);
    tail.rotation.x = -1.9;
    const flame = add(sp(0.11), new THREE.MeshBasicMaterial({ color: 0xffea00 }), 0, 0.38, -0.62, torso);
    u.spr!.push(tail, flame);
  } else if (sk.tp === 'panda') {
    [-1, 1].forEach((s) => {
      const pEar = add(sp(0.135), bk, s * 0.27, 0.32, 0, hd);
      u.spr!.push(pEar);
      add(sp(0.105), bk, s * 0.13, 0.04, 0.31, hd).scale.set(1, 1.3, 0.6);
      add(sp(0.036), wh, s * 0.13 + 0.01, 0.055, 0.355, hd);
      add(sp(0.015), wh, s * 0.13 - 0.014, 0.025, 0.358, hd);
    });
    add(sp(0.052), bk, 0, -0.05, 0.365, hd);
    add(new THREE.BoxGeometry(0.24, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0xe64a19 }), 0, 0.62, 0.18, torso);
  } else if (sk.tp === 'robot') {
    const metalDark = new THREE.MeshStandardMaterial({ color: 0x102027, metalness: 0.85, roughness: 0.18 });
    add(new THREE.BoxGeometry(0.54, 0.19, 0.14), metalDark, 0, 0.03, 0.32, hd);
    [-1, 1].forEach((s) => {
      add(sp(0.046), new THREE.MeshBasicMaterial({ color: 0x00e5ff }), s * 0.12, 0.03, 0.385, hd);
      add(new THREE.BoxGeometry(0.14, 0.09, 0.16), metalDark, s * 0.26, 0.82, 0, torso);
    });
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 6), bk, 0, 0.45, 0, hd);
    const ant = add(sp(0.062), new THREE.MeshBasicMaterial({ color: 0xff1744 }), 0, 0.6, 0, hd);
    u.spr!.push(ant);
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14), new THREE.MeshBasicMaterial({ color: 0x00e5ff }), 0, 0.7, 0.185, torso).rotation.x = Math.PI / 2;
  } else if (sk.tp === 'pirate') {
    addExpressiveEyes(0.02, 0.335, 0x3b2314, true);
    add(new THREE.BoxGeometry(0.14, 0.1, 0.045), bk, -0.125, 0.02, 0.355, hd);
    add(new THREE.BoxGeometry(0.26, 0.05, 0.045), new THREE.MeshStandardMaterial({ color: 0x3e2723 }), 0, -0.09, 0.35, hd);
    [-1, 1].forEach((s) => {
      add(new THREE.BoxGeometry(0.04, 0.24, 0.03), buckleMat, s * 0.08, 0.7, 0.185, torso);
    });
    [0.6, 0.7, 0.8].forEach((by) => {
      add(sp(0.022), buckleMat, 0, by, 0.19, torso);
    });
    const sashBelt = add(new THREE.TorusGeometry(0.24, 0.024, 8, 20), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.55 }), 0, 0.495, 0, torso);
    sashBelt.rotation.x = Math.PI / 2;
    sashBelt.scale.set(1.04, 0.78, 1);
    if (hat === 0) {
      const ph = buildPirateHat();
      ph.scale.setScalar(0.62);
      ph.position.y = 0.27;
      if (ph.userData.springNode) u.spr!.push(ph.userData.springNode as THREE.Object3D);
      hd.add(ph);
    }
  } else if (sk.tp === 'valkyrie') {
    [-1, 1].forEach((s) => {
      add(sp(0.068), new THREE.MeshBasicMaterial({ color: 0xe0f7fa }), s * 0.125, 0.03, 0.34, hd).scale.set(0.9, 1.3, 0.35);
      const wing = add(new THREE.ConeGeometry(0.16, 0.56, 4), new THREE.MeshBasicMaterial({ color: 0xb2ebf2 }), s * 0.3, 0.74, -0.18, torso);
      wing.rotation.z = -s * 0.85;
      u.spr!.push(wing);
    });
    add(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({ color: 0xe0f7fa }), 0, 0.7, 0.19, torso);
    if (hat === 0) {
      const vh = buildValkyrieHelm();
      vh.scale.setScalar(0.64);
      vh.position.y = 0.25;
      if (vh.userData.springNode) u.spr!.push(vh.userData.springNode as THREE.Object3D);
      hd.add(vh);
    }
  } else if (sk.tp === 'samurai') {
    const neonM = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    addExpressiveEyes(0.03, 0.335, 0xf43f5e, true);
    [-1, 1].forEach((s) => {
      const pauldron = add(new THREE.BoxGeometry(0.15, 0.11, 0.18), new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.45, roughness: 0.3 }), s * 0.26, 0.83, 0, torso);
      pauldron.rotation.z = -s * 0.25;
    });
    const mask = add(new THREE.BoxGeometry(0.42, 0.15, 0.11), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.3 }), 0, -0.12, 0.32, hd);
    mask.rotation.x = -0.15;
    const sword = new THREE.Group();
    sword.position.set(0, 0.72, -0.18);
    sword.rotation.z = 0.65;
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.85, 8), neonM, 0, 0.05, 0, sword);
    add(new THREE.BoxGeometry(0.15, 0.028, 0.07), buckleMat, 0, -0.26, 0, sword);
    torso.add(sword);
    if (hat === 0) {
      const kb = buildSamuraiKabuto();
      kb.scale.setScalar(0.64);
      kb.position.y = 0.16;
      if (kb.userData.springNode) u.spr!.push(kb.userData.springNode as THREE.Object3D);
      hd.add(kb);
    }
  } else if (sk.tp === 'astronaut') {
    addExpressiveEyes(0.02, 0.335, 0x38bdf8, false);
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const pack = add(new THREE.BoxGeometry(0.3, 0.32, 0.15), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.35 }), 0, 0.69, -0.2, torso);
    [-1, 1].forEach((s) => {
      add(new THREE.CylinderGeometry(0.05, 0.06, 0.25, 10), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65 }), s * 0.09, -0.02, -0.02, pack);
      add(sp(0.04), cyanGlow, s * 0.09, -0.15, -0.02, pack);
    });
    add(new THREE.BoxGeometry(0.13, 0.09, 0.035), cyanGlow, 0, 0.7, 0.185, torso);
    if (hat === 0) {
      const shM = buildSpaceHelmet();
      shM.scale.setScalar(0.63);
      shM.position.y = 0.02;
      if (shM.userData.springNode) u.spr!.push(shM.userData.springNode as THREE.Object3D);
      hd.add(shM);
    }
  } else if (sk.tp === 'wizard') {
    const runeM = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    [-1, 1].forEach((s) => {
      add(sp(0.06), runeM, s * 0.125, 0.03, 0.34, hd).scale.set(0.9, 1.3, 0.35);
      const b = add(shared.browGeo, wh, s * 0.125, 0.145, 0.34, hd);
      b.rotation.z = Math.PI / 2;
      b.userData.s = s;
      u.br.push(b);
    });
    const beard = add(new THREE.ConeGeometry(0.16, 0.34, 8), wh, 0, -0.22, 0.3, hd);
    beard.rotation.x = Math.PI;
    const cape = add(new THREE.ConeGeometry(0.26, 0.48, 6), new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.72 }), 0, 0.56, -0.18, torso);
    u.spr!.push(cape);
    add(new THREE.OctahedronGeometry(0.075, 0), runeM, 0, 0.7, 0.19, torso);
    if (hat === 0) {
      const brim = add(new THREE.CylinderGeometry(0.49, 0.52, 0.048, 18), new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.6 }), 0, 0.28, 0, hd);
      const cone = add(new THREE.ConeGeometry(0.29, 0.54, 14), new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.55 }), 0, 0.54, -0.04, hd);
      cone.rotation.x = -0.18;
      u.spr!.push(cone);
      add(new THREE.TorusGeometry(0.3, 0.03, 6, 18), runeM, 0, 0.31, 0, brim).rotation.x = Math.PI / 2;
    }
  } else if (sk.tp === 'racer') {
    const shellM = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, metalness: 0.45, roughness: 0.16, clearcoat: 1 });
    const visorM = new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      metalness: 0.88,
      roughness: 0.08,
      clearcoat: 1,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    if (hat === 0) {
      add(new THREE.SphereGeometry(0.4, 22, 16), shellM, 0, 0.02, 0, hd);
      const stripe = add(
        new THREE.TorusGeometry(0.405, 0.022, 8, 22, Math.PI * 0.85),
        wh,
        0,
        0.02,
        0,
        hd
      );
      stripe.rotation.y = Math.PI / 2;
      stripe.rotation.z = Math.PI * 0.075;
      [-1, 1].forEach((s) => {
        const fin = add(
          new THREE.ConeGeometry(0.065, 0.22, 4),
          new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 }),
          s * 0.13,
          0.32,
          -0.28,
          hd
        );
        fin.rotation.x = -1.05;
        fin.rotation.z = -s * 0.25;
      });
    }
    const curvedVisor = add(
      new THREE.CylinderGeometry(0.41, 0.398, 0.15, 24, 1, true, -0.84, 1.68),
      visorM,
      0,
      0.06,
      0.01,
      hd
    );
    curvedVisor.castShadow = false;
    [-1, 1].forEach((s) => {
      add(new THREE.BoxGeometry(0.036, 0.28, 0.03), wh, s * 0.085, 0.69, 0.182, torso);
    });
    add(new THREE.BoxGeometry(0.044, 0.28, 0.03), new THREE.MeshStandardMaterial({ color: 0xf97316 }), 0, 0.69, 0.185, torso);
  } else if (sk.tp === 'commando') {
    const vestM = new THREE.MeshStandardMaterial({ color: 0x3b352a, roughness: 0.78 });
    const goggleM = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.12, clearcoat: 0.9, side: THREE.DoubleSide });
    addExpressiveEyes(0.02, 0.335, 0x3f2e18, true);
    [-1, 1].forEach((s) => {
      add(new THREE.CylinderGeometry(0.038, 0.038, 0.13, 8), vestM, s * 0.1, 0.62, 0.18, torso);
    });
    const rig = add(new THREE.CylinderGeometry(0.245, 0.25, 0.23, 16), vestM, 0, 0.69, 0, torso);
    rig.scale.set(1.02, 1, 0.8);
    const strap = add(new THREE.CylinderGeometry(0.382, 0.382, 0.09, 18, 1, true), vestM, 0, 0.18, 0, hd);
    strap.castShadow = false;
    add(new THREE.CylinderGeometry(0.392, 0.392, 0.09, 18, 1, true, -0.68, 1.36), goggleM, 0, 0.18, 0.015, hd);
    if (hat === 0) {
      const helmet = add(new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), new THREE.MeshStandardMaterial({ color: 0x6b5b43, roughness: 0.72 }), 0, 0.07, -0.01, hd);
      helmet.rotation.x = -0.1;
      const nvgMount = add(new THREE.BoxGeometry(0.1, 0.07, 0.06), vestM, 0, 0.28, 0.37, hd);
      nvgMount.rotation.x = 0.2;
    }
  } else if (sk.tp === 'ghost') {
    const hoodM = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 });
    const cyanM = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const skullMaskM = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48, side: THREE.DoubleSide });
    const skullMask = add(new THREE.CylinderGeometry(0.34, 0.3, 0.22, 16, 1, true, -0.78, 1.56), skullMaskM, 0, -0.07, 0.04, hd);
    skullMask.castShadow = false;
    [-1, 1].forEach((s) => {
      add(sp(0.06), bk, s * 0.125, 0.04, 0.34, hd).scale.set(1.15, 0.9, 0.38);
      add(sp(0.036), cyanM, s * 0.125, 0.04, 0.365, hd).scale.set(1.2, 0.65, 0.4);
      const strap = add(new THREE.BoxGeometry(0.044, 0.3, 0.04), cyanM, s * 0.11, 0.68, 0.175, torso);
      strap.rotation.z = s * 0.12;
    });
    const cloak = add(new THREE.ConeGeometry(0.28, 0.5, 10), hoodM, 0, 0.58, -0.16, torso);
    u.spr!.push(cloak);
    if (hat === 0) {
      add(new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hoodM, 0, 0.06, -0.02, hd);
      const hoodRim = add(new THREE.TorusGeometry(0.385, 0.034, 8, 22), hoodM, 0, 0.04, 0.02, hd);
      hoodRim.rotation.x = 0.22;
    }
  } else if (sk.tp === 'pharaoh') {
    const goldM = new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, metalness: 0.92, roughness: 0.14, clearcoat: 0.95 });
    const lapisM = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.45, roughness: 0.3 });
    addExpressiveEyes(0.02, 0.335, 0xfbbf24, false);
    const usekh = add(new THREE.TorusGeometry(0.19, 0.048, 8, 22), goldM, 0, 0.85, 0.01, torso);
    usekh.rotation.x = Math.PI / 2;
    add(new THREE.OctahedronGeometry(0.08, 0), lapisM, 0, 0.69, 0.19, torso);
    if (hat === 0) {
      const nemesCap = add(new THREE.SphereGeometry(0.41, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), lapisM, 0, 0.07, -0.01, hd);
      nemesCap.rotation.x = -0.14;
      const crownRim = add(new THREE.TorusGeometry(0.39, 0.032, 8, 22), goldM, 0, 0.15, 0.0, hd);
      crownRim.rotation.x = Math.PI / 2 - 0.15;
      [-1, 1].forEach((s) => {
        const lappet = add(new THREE.CylinderGeometry(0.08, 0.05, 0.44, 10), lapisM, s * 0.35, -0.04, 0.05, hd);
        lappet.rotation.z = s * 0.2;
        add(new THREE.TorusGeometry(0.062, 0.015, 6, 14), goldM, s * 0.37, -0.14, 0.05, hd).rotation.x = Math.PI / 2;
      });
      const cobra = add(new THREE.ConeGeometry(0.068, 0.27, 10), goldM, 0, 0.33, 0.34, hd);
      cobra.rotation.x = 0.24;
      u.spr!.push(cobra);
    }
  } else if (sk.tp === 'cyber') {
    const neonM = new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide });
    const darkArmor = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.18, clearcoat: 0.85 });
    const curvedVisor = add(new THREE.CylinderGeometry(0.378, 0.378, 0.13, 22, 1, true, -0.84, 1.68), neonM, 0, 0.03, 0.01, hd);
    curvedVisor.castShadow = false;
    const chestPlate = add(new THREE.CylinderGeometry(0.245, 0.22, 0.25, 16), darkArmor, 0, 0.7, 0, torso);
    chestPlate.scale.set(1.04, 1, 0.82);
    add(new THREE.OctahedronGeometry(0.08, 0), neonM, 0, 0.7, 0.195, torso);
    [-1, 1].forEach((s) => {
      const shPad = add(new THREE.SphereGeometry(0.115, 12, 10), darkArmor, s * 0.26, 0.84, 0, torso);
      shPad.scale.set(1.2, 0.85, 1.15);
      const fin = add(new THREE.ConeGeometry(0.11, 0.5, 4), neonM, s * 0.22, 0.82, -0.2, torso);
      fin.rotation.z = -s * 0.45;
      u.spr!.push(fin);
    });
  } else if (sk.tp === 'mecha') {
    const tiM = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.2, clearcoat: 0.92 });
    const coreM = new THREE.MeshBasicMaterial({ color: 0x818cf8, side: THREE.DoubleSide });
    const visorArc = add(new THREE.CylinderGeometry(0.378, 0.378, 0.14, 20, 1, true, -0.78, 1.56), coreM, 0, 0.03, 0.01, hd);
    visorArc.castShadow = false;
    const armorBody = add(new THREE.CylinderGeometry(0.25, 0.23, 0.26, 16), tiM, 0, 0.7, 0, torso);
    armorBody.scale.set(1.04, 1, 0.82);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14), coreM, 0, 0.7, 0.195, torso).rotation.x = Math.PI / 2;
    [-1, 1].forEach((s) => {
      const shPad = add(new THREE.SphereGeometry(0.115, 12, 10), tiM, s * 0.26, 0.84, 0, torso);
      shPad.scale.set(1.15, 0.88, 1.1);
      const wing = add(new THREE.ConeGeometry(0.12, 0.52, 4), coreM, s * 0.22, 0.78, -0.22, torso);
      wing.rotation.z = -s * 0.55;
      u.spr!.push(wing);
      if (hat === 0) {
        const vFin = add(new THREE.ConeGeometry(0.045, 0.32, 4), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85 }), s * 0.13, 0.35, 0.28, hd);
        vFin.rotation.z = -s * 0.65;
      }
    });
  } else if (sk.tp === 'panther') {
    const vioM = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    [-1, 1].forEach((s) => {
      add(sp(0.06), bk, s * 0.125, 0.03, 0.33, hd).scale.set(0.9, 1.4, 0.35);
      add(sp(0.025), vioM, s * 0.125 + 0.01, 0.04, 0.36, hd).scale.set(1.25, 0.7, 0.5);
      const catEar = add(new THREE.ConeGeometry(0.095, 0.22, 4), bk, s * 0.22, 0.35, 0.02, hd);
      catEar.rotation.z = -s * 0.25;
      u.spr!.push(catEar);
      add(new THREE.BoxGeometry(0.026, 0.24, 0.026), vioM, s * 0.1, 0.69, 0.185, torso);
    });
    const tail = add(new THREE.CylinderGeometry(0.028, 0.016, 0.68, 8), bk, 0, 0.42, -0.24, torso);
    tail.rotation.x = -1.75;
    u.spr!.push(tail);
  } else if (sk.tp === 'starGirl') {
    // Festive Star Skin (نجمة الساحة): wavy layered blonde hair, warm big brown anime eyes, gray tie-front top, blue jeans, red/white sneakers
    const makeAnimeEyeTex = (irisHex: string, irisDarkHex: string, rimHex: string) => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, 256, 256);
      // Soft sclera oval
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(128, 134, 88, 92, 0, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = '#3b2416';
      g.stroke();
      // Rich iris gradient
      const ig = g.createRadialGradient(128, 122, 16, 128, 138, 72);
      ig.addColorStop(0, irisHex);
      ig.addColorStop(0.68, irisDarkHex);
      ig.addColorStop(1, rimHex);
      g.fillStyle = ig;
      g.beginPath();
      g.ellipse(128, 138, 62, 68, 0, 0, Math.PI * 2);
      g.fill();
      // Pupil
      g.fillStyle = '#1b0f09';
      g.beginPath();
      g.ellipse(128, 136, 30, 34, 0, 0, Math.PI * 2);
      g.fill();
      // Glossy anime catchlights
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(98, 102, 22, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(154, 164, 10, 0, Math.PI * 2);
      g.fill();
      // Curved upper eyelash
      g.strokeStyle = '#24140b';
      g.lineWidth = 22;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(128, 152, 92, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const brownEyeMat = new THREE.MeshBasicMaterial({
      map: makeAnimeEyeTex('#9b5c2c', '#5b3015', '#2a1207'),
      transparent: true,
      alphaTest: 0.14,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x8e5d2f, roughness: 0.72 });
    [-1, 1].forEach((s) => {
      const eyePlane = add(new THREE.PlaneGeometry(0.15, 0.155), brownEyeMat, s * 0.128, 0.015, 0.348, hd);
      eyePlane.rotation.y = s * 0.31;
      eyePlane.castShadow = false;

      const b = add(shared.browGeo, browMat, s * 0.126, 0.122, 0.352, hd);
      b.scale.set(0.95, 0.85, 0.65);
      b.rotation.z = Math.PI / 2 - s * 0.1;
      b.userData.s = s;
      b.userData.baseY = 0.122;
      u.br.push(b);

      // Warm rosy cheek blush tucked flush to cheek
      const blush = add(sp(0.044), new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.3, depthWrite: false }), s * 0.21, -0.056, 0.316, hd);
      blush.scale.set(1.18, 0.56, 0.22);
    });
    addCuteNose(-0.046, 0.366);
    u.mS = add(new THREE.TorusGeometry(0.056, 0.011, 10, 22, Math.PI), new THREE.MeshBasicMaterial({ color: 0xc24155, side: THREE.FrontSide }), 0, -0.106, 0.356, hd);
    u.mS.scale.set(1.0, 0.9, 0.3);
    u.mS.rotation.z = Math.PI;
    u.mO = add(sp(0.032), new THREE.MeshBasicMaterial({ color: 0x991b33, side: THREE.FrontSide }), 0, -0.124, 0.358, hd);
    u.mO.scale.set(0.95, 1.05, 0.26);
    u.mO.visible = false;

    // Ribbed gray tie-front sweater bow & denim waistband/seam accents
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.7 });
    const knot = add(sp(0.032), tieMat, 0, 0.805, 0.195, torso);
    knot.scale.set(1.2, 0.85, 0.65);
    [-1, 1].forEach((s) => {
      const loop = add(new THREE.TorusGeometry(0.032, 0.009, 6, 12), tieMat, s * 0.036, 0.805, 0.198, torso);
      loop.rotation.z = s * 0.35;
      const tailRibbon = add(new THREE.BoxGeometry(0.016, 0.095, 0.01), tieMat, s * 0.022, 0.75, 0.2, torso);
      tailRibbon.rotation.z = s * 0.18;
    });
    const jeanBand = add(new THREE.TorusGeometry(0.236, 0.022, 8, 24), new THREE.MeshStandardMaterial({ color: 0x2c5282, roughness: 0.65 }), 0, 0.495, 0, torso);
    jeanBand.rotation.x = Math.PI / 2;
    jeanBand.scale.set(1.04, 0.78, 1);

    // Blonde wavy layered hair (feathered side-parted strands — zero flat helmet edge)
    if (hat === 0) {
      const hairBlonde = new THREE.MeshStandardMaterial({ color: 0xdfb46e, roughness: 0.56, metalness: 0.06 });
      const hairShade = new THREE.MeshStandardMaterial({ color: 0xb78240, roughness: 0.66, metalness: 0.04 });
      const hairHighlight = new THREE.MeshStandardMaterial({ color: 0xf4d593, roughness: 0.48, metalness: 0.08 });
      const crown = add(new THREE.SphereGeometry(0.402, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.48), hairBlonde, 0, 0.072, -0.024, hd);
      crown.scale.set(1.05, 0.96, 1.02);
      // Long wavy back mane attached softly to head
      const backMane = add(new THREE.CapsuleGeometry(0.31, 0.34, 8, 18), hairBlonde, 0, -0.15, -0.185, hd);
      backMane.scale.set(1.16, 1.02, 0.6);
      const waveLow = add(new THREE.SphereGeometry(0.33, 20, 14), hairShade, 0, -0.34, -0.21, hd);
      waveLow.scale.set(1.22, 0.66, 0.56);
      // Feathered layered bangs breaking up the hairline seam
      [-1, 1].forEach((s) => {
        const bangMain = add(new THREE.CapsuleGeometry(0.072, 0.19, 6, 12), hairBlonde, s * 0.135, 0.175, 0.315, hd);
        bangMain.scale.set(1.08, 0.82, 0.42);
        bangMain.rotation.set(-0.24, s * 0.32, -s * 0.54);
        const bangHi = add(new THREE.CapsuleGeometry(0.048, 0.16, 6, 10), hairHighlight, s * 0.095, 0.215, 0.328, hd);
        bangHi.scale.set(0.92, 0.8, 0.36);
        bangHi.rotation.set(-0.28, s * 0.18, -s * 0.38);
        const wisp = add(new THREE.CapsuleGeometry(0.056, 0.18, 6, 10), hairShade, s * 0.258, 0.11, 0.248, hd);
        wisp.scale.set(0.88, 0.95, 0.44);
        wisp.rotation.set(-0.12, s * 0.56, -s * 0.22);
        const sideCurl = add(new THREE.CapsuleGeometry(0.088, 0.38, 6, 12), hairBlonde, s * 0.348, -0.06, -0.02, hd);
        sideCurl.scale.set(0.82, 1.0, 0.92);
        sideCurl.rotation.z = s * 0.12;
        const flareTip = add(new THREE.SphereGeometry(0.11, 14, 10), hairShade, s * 0.385, -0.29, -0.04, hd);
        flareTip.scale.set(1.06, 0.78, 0.9);
      });
      const centerPart = add(new THREE.CapsuleGeometry(0.046, 0.12, 6, 10), hairHighlight, 0.015, 0.185, 0.34, hd);
      centerPart.scale.set(0.9, 0.82, 0.32);
      centerPart.rotation.set(-0.32, 0.0, 0.26);
    }
  } else if (sk.tp === 'rockstar') {
    // Rockstar Kid Skin (فتى الروكستار): spiky messy black hair, magenta-purple sharp anime eyes, black zip hoodie + graphic tee, charcoal jeans
    const makeRockEyeTex = () => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(128, 138, 86, 78, 0, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = '#180c24';
      g.stroke();
      const ig = g.createRadialGradient(128, 128, 14, 128, 142, 68);
      ig.addColorStop(0, '#f472b6');
      ig.addColorStop(0.58, '#a855f7');
      ig.addColorStop(1, '#3b0764');
      g.fillStyle = ig;
      g.beginPath();
      g.ellipse(128, 142, 58, 60, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#11061c';
      g.beginPath();
      g.ellipse(128, 142, 26, 28, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(98, 108, 20, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(152, 166, 9, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#0f0a14';
      g.lineWidth = 24;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(40, 96);
      g.quadraticCurveTo(128, 52, 218, 98);
      g.stroke();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const rockEyeMat = new THREE.MeshBasicMaterial({
      map: makeRockEyeTex(),
      transparent: true,
      alphaTest: 0.14,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
    const hairBk = new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.48, metalness: 0.12 });
    [-1, 1].forEach((s) => {
      const eyePlane = add(new THREE.PlaneGeometry(0.148, 0.145), rockEyeMat, s * 0.128, 0.015, 0.348, hd);
      eyePlane.rotation.y = s * 0.31;
      eyePlane.castShadow = false;
      const b = add(shared.browGeo, hairBk, s * 0.126, 0.116, 0.352, hd);
      b.scale.set(0.96, 0.84, 0.65);
      b.rotation.z = Math.PI / 2 + s * 0.14;
      b.userData.s = s;
      b.userData.baseY = 0.116;
      u.br.push(b);
    });
    addCuteNose(-0.048, 0.365);
    u.mS = add(new THREE.TorusGeometry(0.054, 0.01, 10, 20, Math.PI), bk, 0, -0.108, 0.356, hd);
    u.mS.scale.set(1.0, 0.88, 0.28);
    u.mS.rotation.z = Math.PI + 0.08;
    u.mO = add(sp(0.03), bk, 0, -0.124, 0.358, hd);
    u.mO.scale.set(0.95, 1.05, 0.26);
    u.mO.visible = false;

    // White/silver graphic inner tee + black zip-up hoodie lapels + crimson/silver zipper accent
    const innerTeeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.68 });
    const innerTee = add(new THREE.BoxGeometry(0.142, 0.31, 0.022), innerTeeMat, 0, 0.695, 0.184, torso);
    innerTee.castShadow = false;
    const emblem = add(new THREE.OctahedronGeometry(0.048, 0), new THREE.MeshStandardMaterial({ color: 0xd946ef, roughness: 0.38, metalness: 0.25 }), 0, 0.72, 0.197, torso);
    emblem.scale.set(1.0, 1.15, 0.24);
    [-1, 1].forEach((s) => {
      const zipTrim = add(new THREE.BoxGeometry(0.016, 0.325, 0.018), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.24 }), s * 0.076, 0.695, 0.188, torso);
      zipTrim.castShadow = false;
    });
    // Matte layered dark anime hair with clean forehead-framing bangs (no glossy helmet glare or dome bumps)
    if (hat === 0) {
      const hairBaseMat = new THREE.MeshStandardMaterial({ color: 0x1c2130, roughness: 0.84, metalness: 0.03 });
      const hairHi = new THREE.MeshStandardMaterial({ color: 0x33405c, roughness: 0.76, metalness: 0.05 });
      const cap = add(new THREE.SphereGeometry(0.394, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.48), hairBaseMat, 0, 0.088, -0.028, hd);
      cap.scale.set(1.05, 0.92, 1.04);
      const backVolume = add(new THREE.CapsuleGeometry(0.27, 0.22, 8, 16), hairBaseMat, 0, -0.08, -0.195, hd);
      backVolume.scale.set(1.16, 0.95, 0.62);

      const sweptLocks: Array<[number, number, number, number, number, number, number, number, number, boolean]> = [
        // Side-back feathered locks neatly framing head
        [-0.285, 0.14, 0.02, 0.068, 0.24, -0.16, -0.35, 0.42, 0.45, false],
        [0.285, 0.14, 0.02, 0.068, 0.24, -0.16, 0.35, -0.42, 0.45, false],
        [-0.20, 0.22, -0.22, 0.078, 0.26, 0.85, 0.2, 0.32, 0.54, false],
        [0.20, 0.22, -0.22, 0.078, 0.26, 0.85, -0.2, -0.32, 0.54, true],
        // Clean sweeping forehead bangs above eyebrows
        [-0.17, 0.175, 0.305, 0.054, 0.16, -0.14, -0.28, 0.48, 0.36, false],
        [-0.03, 0.185, 0.328, 0.052, 0.17, -0.18, 0.05, 0.24, 0.34, true],
        [0.14, 0.175, 0.308, 0.054, 0.16, -0.14, 0.28, -0.48, 0.36, false],
        [-0.295, 0.065, 0.205, 0.048, 0.18, -0.06, -0.46, 0.22, 0.4, false],
        [0.295, 0.065, 0.205, 0.048, 0.18, -0.06, 0.46, -0.22, 0.4, false],
      ];
      sweptLocks.forEach(([sx, sy, sz, sr, sl, rx, ry, rz, scZ, hi]) => {
        const lock = add(new THREE.CapsuleGeometry(sr, sl, 6, 12), hi ? hairHi : hairBaseMat, sx, sy, sz, hd);
        lock.scale.set(1.02, 0.9, scZ);
        lock.rotation.set(rx, ry, rz);
      });
    }
  } else if (sk.tp === 'yamalStar') {
    // «موهبة الملعب» (Yamal-inspired): sculpted curly afro-fade hair, warm brown skin, neat mustache + smile,
    // split blue/garnet jersey with golden crest wave emblem & striped back #19, navy shorts, pink/gold cleats
    const hairCurl = new THREE.MeshStandardMaterial({ color: 0x161211, roughness: 0.78, metalness: 0.04 });
    const hairFade = new THREE.MeshStandardMaterial({ color: 0x2a211c, roughness: 0.88 });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x181210, roughness: 0.7 });
    const makeYamalEyeTex = () => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(128, 136, 86, 76, 0, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = '#241711';
      g.stroke();
      const ig = g.createRadialGradient(128, 132, 12, 128, 140, 62);
      ig.addColorStop(0, '#8d5524');
      ig.addColorStop(0.55, '#4b2a12');
      ig.addColorStop(1, '#241106');
      g.fillStyle = ig;
      g.beginPath();
      g.ellipse(128, 140, 56, 58, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0e0704';
      g.beginPath();
      g.ellipse(128, 140, 24, 26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(98, 108, 19, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(154, 162, 9, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#140c08';
      g.lineWidth = 22;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(42, 96);
      g.quadraticCurveTo(128, 56, 214, 98);
      g.stroke();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const yEyeMat = new THREE.MeshBasicMaterial({
      map: makeYamalEyeTex(),
      transparent: true,
      alphaTest: 0.14,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
    [-1, 1].forEach((s) => {
      const ep = add(new THREE.PlaneGeometry(0.148, 0.142), yEyeMat, s * 0.128, 0.016, 0.348, hd);
      ep.rotation.y = s * 0.31;
      ep.castShadow = false;
      const b = add(shared.browGeo, browMat, s * 0.128, 0.116, 0.352, hd);
      b.scale.set(1.12, 1.0, 0.72);
      b.rotation.z = Math.PI / 2 - s * 0.08;
      b.userData.s = s;
      b.userData.baseY = 0.116;
      u.br.push(b);
      // Warm mustache winglet tucked flush above mouth
      const mst = add(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8), browMat, s * 0.04, -0.08, 0.358, hd);
      mst.rotation.z = Math.PI / 2 - s * 0.22;
      mst.castShadow = false;
    });
    addCuteNose(-0.042, 0.366);
    u.mS = add(new THREE.TorusGeometry(0.052, 0.01, 10, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.FrontSide }), 0, -0.11, 0.358, hd);
    u.mS.scale.set(0.95, 0.85, 0.24);
    u.mS.rotation.z = Math.PI;
    u.mO = add(sp(0.03), new THREE.MeshBasicMaterial({ color: 0x181210, side: THREE.FrontSide }), 0, -0.124, 0.358, hd);
    u.mO.scale.set(0.95, 1.0, 0.24);
    u.mO.visible = false;

    // Split blue/garnet jersey CanvasTexture with golden wave emblem & back stripes + #19
    const makeJerseyTex = () => {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 512;
      const g = cv.getContext('2d')!;
      // Base blue
      g.fillStyle = '#0b3d91';
      g.fillRect(0, 0, 512, 512);
      // Front half (center-ish split): blue & garnet
      g.fillStyle = '#a50044';
      g.fillRect(256, 0, 256, 512);
      // Crisp dark navy side accent
      g.fillStyle = '#061f4d';
      g.fillRect(0, 420, 512, 92);
      // Golden chest trim + wave sponsor emblem (front center ~ x=256)
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(155, 225);
      g.bezierCurveTo(210, 195, 300, 255, 357, 225);
      g.stroke();
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(312, 148, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(188, 152);
      g.lineTo(222, 138);
      g.lineTo(198, 168);
      g.closePath();
      g.fill();
      // Subtle jersey weave vertical lines
      g.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = 0; x < 512; x += 24) g.fillRect(x, 0, 4, 512);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const makeBack19Tex = () => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const g = cv.getContext('2d')!;
      g.fillStyle = '#0b3d91';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#a50044';
      for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 16, 0, 32, 256);
      g.font = 'bold 138px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 10;
      g.strokeStyle = '#081b44';
      g.strokeText('19', 128, 140);
      g.fillStyle = '#fde047';
      g.fillText('19', 128, 140);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const jerseyTex = makeJerseyTex();
    bodyMesh.material = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.52, metalness: 0.08 });
    // Front wave emblem badge & back #19 jersey plate
    const backPlate = add(
      new THREE.PlaneGeometry(0.32, 0.34),
      new THREE.MeshBasicMaterial({ map: makeBack19Tex(), side: THREE.DoubleSide }),
      0,
      0.7,
      -0.215,
      torso
    );
    backPlate.rotation.y = Math.PI;
    backPlate.castShadow = false;
    // Garnet left sleeve overlay tint
    const garnetSleeve = new THREE.MeshStandardMaterial({ color: 0xa50044, roughness: 0.52 });
    const leftShoulderCap = add(sp(0.086), garnetSleeve, -0.222, 0.806, 0, torso);
    leftShoulderCap.scale.set(1.02, 1.0, 1.02);
    // Gold collar stripe & cleat stripe accents
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.32, metalness: 0.5 });
    const crestDot = add(new THREE.OctahedronGeometry(0.04, 0), goldMat, 0.095, 0.77, 0.195, torso);
    crestDot.scale.set(1.0, 1.15, 0.34);

    // Sculpted tight curly afro-fade hair (overlapping coils on top + darker tapered fade sides/nape)
    if (hat === 0) {
      const fadeCap = add(
        new THREE.SphereGeometry(0.388, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairFade,
        0,
        0.045,
        -0.018,
        hd
      );
      fadeCap.scale.set(1.05, 0.96, 1.04);
      // Tapered back fade
      const nape = add(new THREE.CylinderGeometry(0.31, 0.25, 0.24, 20), hairFade, 0, -0.02, -0.14, hd);
      nape.scale.set(1.06, 0.95, 0.84);
      // Tight overlapping afro curls clustered on crown & front hairline
      const curlPts: Array<[number, number, number, number]> = [
        [0.0, 0.42, 0.0, 0.12],
        [-0.14, 0.40, 0.03, 0.105],
        [0.14, 0.40, 0.03, 0.105],
        [-0.24, 0.34, 0.0, 0.095],
        [0.24, 0.34, 0.0, 0.095],
        [0.0, 0.38, 0.16, 0.105],
        [-0.13, 0.34, 0.18, 0.096],
        [0.13, 0.34, 0.18, 0.096],
        [-0.23, 0.27, 0.17, 0.085],
        [0.23, 0.27, 0.17, 0.085],
        [0.0, 0.28, 0.28, 0.088],
        [-0.12, 0.25, 0.27, 0.084],
        [0.12, 0.25, 0.27, 0.084],
        [0.0, 0.38, -0.15, 0.108],
        [-0.14, 0.34, -0.17, 0.098],
        [0.14, 0.34, -0.17, 0.098],
        [-0.25, 0.26, -0.14, 0.088],
        [0.25, 0.26, -0.14, 0.088],
        [0.0, 0.27, -0.27, 0.094],
        [-0.15, 0.22, -0.25, 0.084],
        [0.15, 0.22, -0.25, 0.084],
        [-0.31, 0.22, 0.04, 0.08],
        [0.31, 0.22, 0.04, 0.08],
        [-0.29, 0.19, -0.09, 0.075],
        [0.29, 0.19, -0.09, 0.075],
        // Clean hairline accent coils
        [-0.06, 0.22, 0.32, 0.062],
        [0.06, 0.22, 0.32, 0.062],
        [-0.18, 0.19, 0.27, 0.06],
        [0.18, 0.19, 0.27, 0.06],
      ];
      curlPts.forEach(([cx, cy, cz, cr]) => {
        const curl = add(sp(cr), hairCurl, cx, cy, cz, hd);
        curl.scale.set(1.06, 0.88, 1.04);
      });
    }
  } else if (sk.tp === 'blueRockstar') {
    // «روكستار الأزرق» (Blue Rockstar): layered messy dark anime hair (smooth capsules), cool smirk,
    // sky-blue ROCKSTAR zip-up graphic hoodie + white tee + wired white earbuds & chest cables,
    // distressed light-blue denim cargo jeans with silver waist chain & chunky sneakers
    const hairBk = new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.48, metalness: 0.12 });
    const hairHi = new THREE.MeshStandardMaterial({ color: 0x2e364c, roughness: 0.38, metalness: 0.16 });
    const makeCoolEyeTex = () => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(128, 140, 86, 68, 0, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = '#111827';
      g.stroke();
      const ig = g.createRadialGradient(128, 132, 12, 128, 144, 62);
      ig.addColorStop(0, '#38bdf8');
      ig.addColorStop(0.45, '#1e3a8a');
      ig.addColorStop(1, '#090e1a');
      g.fillStyle = ig;
      g.beginPath();
      g.ellipse(128, 142, 54, 54, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#07090e';
      g.beginPath();
      g.ellipse(128, 142, 24, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(98, 114, 18, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(154, 162, 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#0f172a';
      g.lineWidth = 26;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(36, 98);
      g.quadraticCurveTo(128, 66, 220, 102);
      g.stroke();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const brEyeMat = new THREE.MeshBasicMaterial({
      map: makeCoolEyeTex(),
      transparent: true,
      alphaTest: 0.14,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
    [-1, 1].forEach((s) => {
      const ep = add(new THREE.PlaneGeometry(0.148, 0.14), brEyeMat, s * 0.128, 0.015, 0.348, hd);
      ep.rotation.y = s * 0.31;
      ep.castShadow = false;
      const b = add(shared.browGeo, hairBk, s * 0.128, 0.112, 0.352, hd);
      b.scale.set(1.0, 0.84, 0.65);
      b.rotation.z = Math.PI / 2 + s * 0.13;
      b.userData.s = s;
      b.userData.baseY = 0.112;
      u.br.push(b);
    });
    addCuteNose(-0.045, 0.366);
    u.mS = add(new THREE.TorusGeometry(0.052, 0.01, 10, 20, Math.PI), bk, 0.01, -0.106, 0.356, hd);
    u.mS.scale.set(0.95, 0.85, 0.26);
    u.mS.rotation.z = Math.PI + 0.16;
    u.mO = add(sp(0.03), bk, 0, -0.122, 0.358, hd);
    u.mO.scale.set(0.95, 1.0, 0.24);
    u.mO.visible = false;

    // Sky-blue zip hoodie graphic texture + ROCKSTAR back print + inner white graphic tee
    const makeRockHoodieTex = () => {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 512;
      const g = cv.getContext('2d')!;
      const bg = g.createLinearGradient(0, 0, 0, 512);
      bg.addColorStop(0, '#56ccf2');
      bg.addColorStop(1, '#2f80ed');
      g.fillStyle = bg;
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = 0; i < 6; i++) g.fillRect(0, i * 90 + 30, 512, 4);
      g.fillStyle = '#0f172a';
      g.globalAlpha = 0.12;
      g.fillRect(0, 440, 512, 72);
      g.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const makeRockBackTex = () => {
      const cv = document.createElement('canvas');
      cv.width = 384;
      cv.height = 256;
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, 384, 256);
      g.fillStyle = 'rgba(255,255,255,0.92)';
      g.font = '900 62px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.strokeStyle = '#0c4a6e';
      g.lineWidth = 8;
      g.strokeText('ROCKSTAR', 192, 118);
      g.fillText('ROCKSTAR', 192, 118);
      g.font = '700 28px Arial, sans-serif';
      g.fillStyle = '#e0f2fe';
      g.fillText('★  ARENA  ★', 192, 174);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    bodyMesh.material = new THREE.MeshStandardMaterial({ map: makeRockHoodieTex(), roughness: 0.58 });
    const whiteTeeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 });
    const innerTee = add(new THREE.BoxGeometry(0.14, 0.30, 0.022), whiteTeeMat, 0, 0.70, 0.184, torso);
    innerTee.castShadow = false;
    const teePrint = add(
      new THREE.OctahedronGeometry(0.042, 0),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.36 }),
      0,
      0.72,
      0.198,
      torso
    );
    teePrint.scale.set(1.0, 1.15, 0.22);
    [-1, 1].forEach((s) => {
      const zipTrim = add(new THREE.BoxGeometry(0.015, 0.32, 0.018), silverMat, s * 0.075, 0.70, 0.188, torso);
      zipTrim.castShadow = false;
      // White wired earbuds & snug stems parented directly to head so turning never snaps the wire!
      const bud = add(new THREE.CapsuleGeometry(0.018, 0.03, 4, 8), whiteTeeMat, s * 0.39, -0.026, 0.028, hd);
      bud.rotation.set(0.28, 0, s * 0.18);
      const earCableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.38, -0.03, 0.03),
        new THREE.Vector3(s * 0.33, -0.17, 0.1),
        new THREE.Vector3(s * 0.19, -0.28, 0.16),
      ]);
      const earCableMesh = add(new THREE.TubeGeometry(earCableCurve, 12, 0.008, 6, false), whiteTeeMat, 0, 0, 0, hd);
      earCableMesh.castShadow = false;
      const chestCableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.15, 0.9, 0.13),
        new THREE.Vector3(s * 0.13, 0.72, 0.2),
        new THREE.Vector3(s * 0.09, 0.56, 0.19),
      ]);
      const cableMesh = add(new THREE.TubeGeometry(chestCableCurve, 12, 0.008, 6, false), whiteTeeMat, 0, 0, 0, torso);
      cableMesh.castShadow = false;
      // Cargo denim pocket flaps on thighs
      const cargo = add(
        new THREE.BoxGeometry(0.055, 0.11, 0.095),
        new THREE.MeshStandardMaterial({ color: 0x629cd1, roughness: 0.68 }),
        s * 0.19,
        0.37,
        0.02,
        torso
      );
      cargo.castShadow = false;
    });
    // Draped hood resting cleanly behind shoulders
    const hoodBack = add(
      new THREE.SphereGeometry(0.185, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 }),
      0,
      0.86,
      -0.14,
      torso
    );
    hoodBack.rotation.x = Math.PI * 0.68;
    hoodBack.scale.set(1.25, 0.95, 0.72);
    // Back ROCKSTAR graphic decal
    const rockBackDecal = add(
      new THREE.PlaneGeometry(0.36, 0.24),
      new THREE.MeshBasicMaterial({ map: makeRockBackTex(), transparent: true, side: THREE.DoubleSide }),
      0,
      0.69,
      -0.214,
      torso
    );
    rockBackDecal.rotation.y = Math.PI;
    rockBackDecal.castShadow = false;
    // Silver waist chain draped on hip
    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.49, 0.14),
      new THREE.Vector3(-0.14, 0.37, 0.23),
      new THREE.Vector3(-0.02, 0.39, 0.245),
      new THREE.Vector3(0.08, 0.49, 0.19),
    ]);
    const chainMesh = add(new THREE.TubeGeometry(chainCurve, 14, 0.011, 6, false), silverMat, 0, 0, 0, torso);
    chainMesh.castShadow = false;

    // Matte layered dark anime hair with clean forehead-framing bangs (no glossy helmet glare or dome bumps)
    if (hat === 0) {
      const blueHairBk = new THREE.MeshStandardMaterial({ color: 0x1d2334, roughness: 0.84, metalness: 0.03 });
      const blueHairHi = new THREE.MeshStandardMaterial({ color: 0x344363, roughness: 0.76, metalness: 0.05 });
      const cap = add(new THREE.SphereGeometry(0.394, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.48), blueHairBk, 0, 0.088, -0.028, hd);
      cap.scale.set(1.05, 0.92, 1.04);
      const backVolume = add(new THREE.CapsuleGeometry(0.275, 0.22, 8, 16), blueHairBk, 0, -0.08, -0.195, hd);
      backVolume.scale.set(1.18, 0.95, 0.62);

      const sweptLocks: Array<[number, number, number, number, number, number, number, number, number, boolean]> = [
        // Side-back feathered locks neatly framing head
        [-0.285, 0.14, 0.02, 0.068, 0.24, -0.16, -0.35, 0.42, 0.45, false],
        [0.285, 0.14, 0.02, 0.068, 0.24, -0.16, 0.35, -0.42, 0.45, true],
        [-0.20, 0.22, -0.22, 0.078, 0.26, 0.85, 0.2, 0.32, 0.54, false],
        [0.20, 0.22, -0.22, 0.078, 0.26, 0.85, -0.2, -0.32, 0.54, true],
        // Clean sweeping forehead bangs above eyebrows
        [-0.175, 0.175, 0.305, 0.054, 0.16, -0.14, -0.28, 0.48, 0.36, false],
        [-0.03, 0.185, 0.328, 0.052, 0.17, -0.18, 0.05, 0.24, 0.34, true],
        [0.14, 0.175, 0.308, 0.054, 0.16, -0.14, 0.28, -0.48, 0.36, false],
        [-0.295, 0.065, 0.205, 0.048, 0.18, -0.06, -0.46, 0.22, 0.4, false],
        [0.295, 0.065, 0.205, 0.048, 0.18, -0.06, 0.46, -0.22, 0.4, true],
        [-0.335, 0.10, -0.075, 0.052, 0.2, 0.1, -0.48, 0.62, 0.42, false],
        [0.335, 0.10, -0.075, 0.052, 0.2, 0.1, 0.48, -0.62, 0.42, false],
      ];
      sweptLocks.forEach(([sx, sy, sz, sr, sl, rx, ry, rz, scZ, hi]) => {
        const lock = add(new THREE.CapsuleGeometry(sr, sl, 6, 12), hi ? blueHairHi : blueHairBk, sx, sy, sz, hd);
        lock.scale.set(1.02, 0.9, scZ);
        lock.rotation.set(rx, ry, rz);
      });
    }
  } else {
    // Classic Heroes & Champions (فايبر الأحمر, فتى التيربو, نجم الملعب, المتحدي 456, الإمبراطور الذهبي)
    const irisCol =
      resolvedVariant === 1 ? 0x1d4ed8 : resolvedVariant === 2 ? 0x166534 : resolvedVariant === 5 ? 0x92400e : undefined;
    addExpressiveEyes(0.024, 0.346, irisCol, false);
    addCuteNose(-0.044, 0.366);

    if (!isGoldHero) {
      const blushM = new THREE.MeshBasicMaterial({ color: 0xff8a80, transparent: true, opacity: 0.34 });
      [-1, 1].forEach((s) => {
        add(sp(0.044), blushM, s * 0.215, -0.052, 0.312, hd).scale.set(1.22, 0.62, 0.32);
      });
    }

    // Expressive smile / open shout mouth
    u.mS = add(new THREE.TorusGeometry(0.064, 0.0135, 10, 22, Math.PI), bk, 0, -0.106, 0.346, hd);
    u.mS.rotation.z = Math.PI;
    u.mO = add(sp(0.036), bk, 0, -0.126, 0.35, hd);
    u.mO.scale.set(1.02, 1.24, 0.45);
    u.mO.visible = false;

    // Hair / Signature Headgear when hat === 0 (raised cleanly outside headR=0.365)
    if (hat === 0) {
      const hairM = new THREE.MeshStandardMaterial({ color: pal.hair, roughness: 0.68 });
      if (sk.tp === 'p456') {
        const hairMat = new THREE.MeshPhysicalMaterial({
          color: 0x1e2028,
          roughness: 0.44,
          clearcoat: 0.24,
          clearcoatRoughness: 0.5,
        });
        const crownCap = add(
          new THREE.SphereGeometry(0.402, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.44),
          hairMat,
          0,
          0.095,
          -0.014,
          hd
        );
        crownCap.scale.set(1.05, 0.96, 1.02);

        const backWrap = add(
          new THREE.SphereGeometry(0.396, 28, 16, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.34, Math.PI * 0.32),
          hairMat,
          0,
          0.032,
          -0.024,
          hd
        );
        backWrap.rotation.y = Math.PI;
        backWrap.scale.set(1.05, 1.0, 1.02);

        [-1, 1].forEach((s) => {
          const sweptBang = add(new THREE.SphereGeometry(0.145, 20, 14), hairMat, s * 0.138, 0.258, 0.268, hd);
          sweptBang.scale.set(1.22, 0.54, 0.68);
          sweptBang.rotation.set(-0.28, s * 0.26, -s * 0.22);

          const innerTip = add(new THREE.CapsuleGeometry(0.036, 0.082, 6, 12), hairMat, s * 0.088, 0.205, 0.33, hd);
          innerTip.scale.set(1.12, 0.92, 0.42);
          innerTip.rotation.set(-0.18, s * 0.2, -s * 0.48);

          const sideLock = add(new THREE.CapsuleGeometry(0.056, 0.15, 6, 12), hairMat, s * 0.348, 0.095, 0.04, hd);
          sideLock.scale.set(0.68, 1.0, 0.92);
          sideLock.rotation.z = s * 0.08;
          sideLock.rotation.x = 0.05;
        });
      } else if (resolvedVariant === 5) {
        const c = buildCrown();
        c.position.y = 0.33;
        c.scale.setScalar(0.78);
        hd.add(c);

        const starMat = new THREE.MeshBasicMaterial({ color: 0xfff59d });
        for (let si = 0; si < 4; si++) {
          const ang = (si / 4) * Math.PI * 2;
          const haloPivot = new THREE.Group();
          haloPivot.position.set(0, 0.16, 0);
          haloPivot.rotation.y = ang;
          const gem = add(new THREE.OctahedronGeometry(0.055, 0), starMat, 0.58, (si % 2) * 0.14 - 0.05, 0, haloPivot);
          gem.rotation.z = Math.PI / 4;
          hd.add(haloPivot);
          u.halo!.push(haloPivot);
        }
      } else if (resolvedVariant === 0 || resolvedVariant === 1) {
        const capCol = resolvedVariant === 1 ? 0x2196f3 : 0xe53935;
        const capM = new THREE.MeshPhysicalMaterial({
          color: capCol,
          roughness: 0.38,
          clearcoat: 0.35,
          side: THREE.DoubleSide,
        });
        const capDome = add(
          new THREE.SphereGeometry(0.398, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
          capM,
          0,
          0.102,
          -0.008,
          hd
        );
        capDome.scale.set(0.99, 0.9, 0.96);
        capDome.rotation.x = -0.16;
        add(sp(0.03), capM, 0, 0.455, -0.065, hd);

        const capBrim = add(
          new THREE.CylinderGeometry(0.365, 0.382, 0.028, 24, 1, false, -0.82, 1.64),
          capM,
          0,
          0.138,
          0.135,
          hd
        );
        capBrim.rotation.x = -0.12;
        if (resolvedVariant === 1) {
          const hoodRing = add(new THREE.TorusGeometry(0.23, 0.048, 10, 22), capM, 0, 0.865, -0.04, torso);
          hoodRing.rotation.x = Math.PI / 2 - 0.25;
        }
      } else if (resolvedVariant === 2) {
        const greenHatM = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.55 });
        const top = add(new THREE.CylinderGeometry(0.3, 0.355, 0.19, 20), greenHatM, 0, 0.34, 0, hd);
        const brim = add(new THREE.CylinderGeometry(0.47, 0.49, 0.032, 22), greenHatM, 0, 0.245, 0, hd);
        top.castShadow = brim.castShadow = true;
      } else {
        const t1 = add(new THREE.ConeGeometry(0.14, 0.24, 12), hairM, -0.04, 0.42, 0.06, hd);
        t1.rotation.z = 0.3;
        t1.rotation.x = 0.2;
      }
    }

    // Distinct chest emblems / overalls
    if (sk.tp === 'p456') {
      const chestMat = new THREE.MeshStandardMaterial({
        map: createPlayer456ChestTexture(),
        roughness: 0.62,
        metalness: 0.02,
      });
      // Slight curved front chest patch so zipper & crisp "456" number always read clearly
      const chestPatch = add(new THREE.CylinderGeometry(0.242, 0.248, 0.28, 18, 1, true, -0.58, 1.16), chestMat, 0, 0.70, 0.004, torso);
      chestPatch.scale.set(1.02, 1.0, 0.80);
      chestPatch.castShadow = false;
      // High collar ring
      const collar = add(new THREE.TorusGeometry(0.165, 0.028, 8, 22), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.6 }), 0, 0.875, 0.0, torso);
      collar.rotation.x = Math.PI / 2;
    } else if (resolvedVariant === 1) {
      add(new THREE.BoxGeometry(0.22, 0.075, 0.045), new THREE.MeshStandardMaterial({ color: 0x0f3d75, roughness: 0.6 }), 0, 0.58, 0.185, torso);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), wh, -0.045, 0.8, 0.185, torso);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), wh, 0.045, 0.8, 0.185, torso);
    } else if (resolvedVariant === 2) {
      [-1, 1].forEach((s) => {
        add(new THREE.BoxGeometry(0.045, 0.32, 0.032), new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.55 }), s * 0.1, 0.68, 0.18, torso);
        add(sp(0.02), buckleMat, s * 0.1, 0.77, 0.198, torso);
      });
      add(new THREE.BoxGeometry(0.18, 0.14, 0.038), new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.55 }), 0, 0.61, 0.188, torso);
    } else if (resolvedVariant === 5) {
      const sash = add(new THREE.BoxGeometry(0.07, 0.38, 0.04), buckleMat, 0, 0.69, 0.18, torso);
      sash.rotation.z = 0.52;
      add(new THREE.OctahedronGeometry(0.062, 0), wh, 0, 0.69, 0.2, torso);
    } else {
      add(new THREE.BoxGeometry(0.11, 0.036, 0.025), buckleMat, 0.075, 0.72, 0.184, torso);
    }
  }

  // 6) Universal Equipped Hats (sized outside headR = 0.365 with zero skull clipping)
  const headZ = sk.tp === 'capy' ? 0.05 : 0;
  if (hat === 1) {
    const c = buildCrown();
    c.position.y = 0.33;
    c.scale.setScalar(0.78);
    hd.add(c);
  } else if (hat === 2) {
    const rm = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.45 });
    add(new THREE.TorusGeometry(0.402, 0.05, 8, 22), rm, 0, 0.185, headZ * 0.4, hd).rotation.x = Math.PI / 2;
    u.tl = [-0.06, 0.06].map((x) => {
      const q = pv(0, 0.185, -0.37, hd);
      add(new THREE.BoxGeometry(0.09, 0.035, 0.36), rm, x, 0, -0.18, q);
      return q;
    });
  } else if (hat === 3) {
    const visorR = 0.408;
    const cyberGlass = new THREE.MeshPhysicalMaterial({
      color: 0x00e5ff,
      metalness: 0.88,
      roughness: 0.08,
      clearcoat: 1,
      emissive: 0x006688,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const arc = add(new THREE.CylinderGeometry(visorR, visorR, 0.16, 24, 1, true, -0.95, 1.9), cyberGlass, 0, 0.045, headZ + 0.015, hd);
    arc.castShadow = false;
    const rim = add(new THREE.TorusGeometry(visorR + 0.008, 0.015, 8, 22, 1.9), new THREE.MeshBasicMaterial({ color: 0x22d3ee }), 0, 0.125, headZ + 0.015, hd);
    rim.rotation.x = Math.PI / 2;
    rim.rotation.z = -Math.PI * 0.5 + 0.95;
  } else if (hat === 4) {
    add(sp(0.125), new THREE.MeshPhysicalMaterial({ color: 0xff9100, roughness: 0.35, clearcoat: 0.6 }), 0, 0.43, 0, hd);
    add(new THREE.CylinderGeometry(0.016, 0.024, 0.08, 6), new THREE.MeshStandardMaterial({ color: 0x2e7d32 }), 0, 0.57, 0, hd);
  } else if (hat === 5) {
    const ph = buildPirateHat();
    ph.scale.setScalar(0.65);
    ph.position.y = 0.295;
    if (ph.userData.springNode) u.spr!.push(ph.userData.springNode as THREE.Object3D);
    hd.add(ph);
  } else if (hat === 6) {
    const vh = buildValkyrieHelm();
    vh.scale.setScalar(0.67);
    vh.position.y = 0.275;
    if (vh.userData.springNode) u.spr!.push(vh.userData.springNode as THREE.Object3D);
    hd.add(vh);
  } else if (hat === 7) {
    const shM = buildSpaceHelmet();
    shM.scale.setScalar(0.66);
    shM.position.y = 0.035;
    if (shM.userData.springNode) u.spr!.push(shM.userData.springNode as THREE.Object3D);
    hd.add(shM);
  } else if (hat === 8) {
    const kb = buildSamuraiKabuto();
    kb.scale.setScalar(0.67);
    kb.position.y = 0.185;
    if (kb.userData.springNode) u.spr!.push(kb.userData.springNode as THREE.Object3D);
    hd.add(kb);
  } else if (hat > 0) {
    const hatItem = HATS[hat];
    const hatOv = getCatalogOverride('hat', hat);
    const hatGlbPath = hatOv?.customGlbUrl || hatItem?.glbPath;
    if (hatGlbPath) {
      const mountProcGlbHat = (hEntry: HatTemplateEntry) => {
        for (let i = hd.children.length - 1; i >= 0; i--) {
          if (hd.children[i].userData?.isGlbHat) hd.remove(hd.children[i]);
        }
        const hObj = instantiateGlbHat(
          hEntry,
          hatGlbPath,
          hat,
          {
            radius: 0.365,
            centerY: 0.08,
            centerZ: headZ,
            parentScale: 1,
          },
          resolvedVariant
        );
        if (hObj.userData.fitMode === 'fullMask') {
          hd.children.forEach((ch) => {
            if (!ch.userData?.isGlbHat) ch.visible = false;
          });
          // Seat the mask jaw directly onto the procedural bean collar (hidden head sphere sits high at centerY: 0.08)
          hObj.position.y -= 0.14;
        }
        hd.add(hObj);
      };
      const cachedH = getCachedGlbHat(hatGlbPath);
      if (cachedH) mountProcGlbHat(cachedH);
      else onGlbHatReady(hatGlbPath, mountProcGlbHat);
    }
  }

  const { geo: ebGeo, mat: ebMat } = getEmoteBallAssets();
  const emoteBall = new THREE.Mesh(ebGeo, ebMat);
  emoteBall.visible = false;
  emoteBall.castShadow = true;
  emoteBall.position.set(0.28, 0.36, 0.52);
  g.add(emoteBall);
  u.emoteBall = emoteBall;

  const sh = new THREE.Mesh(getShadowPlaneGeo(), getShadowPlaneMat());
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.008;
  g.add(sh);
  return g;
}

export function animateBean(
  g: THREE.Group,
  speedNorm: number,
  inAir: boolean,
  time: number,
  excited = false
): void {
  const u = g.userData as Partial<BeanRig>;
  if (!u.aL || !u.aR || !u.lL || !u.lR) return;
  if (u.emoteBall) u.emoteBall.visible = false;
  if (u.root) {
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, 0, 0);
  }
  if (u.torso) u.torso.rotation.set(0, 0, 0);
  const s = Math.sin(time * 12) * speedNorm;
  const breathZ = inAir ? 0.24 : 0.18 + Math.sin(time * 2.6) * 0.018;
  u.aL.rotation.set(inAir ? -2.2 : s * 1.0, 0, -breathZ);
  u.aR.rotation.set(inAir ? -2.2 : -s * 1.0, 0, breathZ);
  // Natural bent elbows on idle & swing pump when running
  const elbowBase = inAir ? -0.35 : -0.22 - Math.abs(speedNorm) * 0.48;
  if (u.eL) u.eL.rotation.set(elbowBase - Math.max(0, -s) * 0.42, 0, 0);
  if (u.eR) u.eR.rotation.set(elbowBase - Math.max(0, s) * 0.42, 0, 0);

  u.lL.rotation.set(inAir ? -0.32 : -s * 0.95, 0, 0);
  u.lR.rotation.set(inAir ? 0.28 : s * 0.95, 0, 0);
  // Natural knee bend during stride swing & airborne jump tuck
  if (u.kL) u.kL.rotation.set(inAir ? 0.72 : Math.max(0, s) * 0.85, 0, 0);
  if (u.kR) u.kR.rotation.set(inAir ? 0.35 : Math.max(0, -s) * 0.85, 0, 0);

  if (u.torso) {
    u.torso.rotation.set(speedNorm * 0.12, -s * 0.14, Math.sin(time * 2.2) * 0.025 * (1 - speedNorm));
  }
  if (u.head) {
    u.head.rotation.x = -speedNorm * 0.05;
    u.head.rotation.y = s * 0.08;
    u.head.rotation.z = 0;
  }
  if (u.tl) {
    u.tl.forEach((q, i) => {
      q.rotation.x = 0.28 + Math.sin(time * 6.5 + i * 2) * 0.24;
      q.rotation.y = Math.cos(time * 5 + i) * 0.18;
    });
  }
  if (u.spr) {
    const lag = inAir ? -0.14 : Math.sin(time * 10) * 0.07 * (0.2 + speedNorm);
    u.spr.forEach((node, idx) => {
      node.rotation.x = lag + Math.cos(time * 6 + idx) * 0.045;
    });
  }
  if (u.halo) {
    u.halo.forEach((node, idx) => {
      node.rotation.y = (idx / Math.max(1, u.halo!.length)) * Math.PI * 2 + time * 1.5;
      node.position.y = 0.16 + Math.sin(time * 3.4 + idx * 1.6) * 0.04;
    });
  }
  const shock = inAir || excited;
  if (u.mS && u.mO) {
    u.mS.visible = !shock;
    u.mO.visible = !!shock;
  }
  if (u.br) {
    u.br.forEach((b) => {
      const baseY = typeof b.userData.baseY === 'number' ? b.userData.baseY : 0.132;
      b.position.y = shock ? baseY + 0.028 : baseY;
      const angry = Boolean(b.userData.angry);
      b.rotation.z =
        Math.PI / 2 - (b.userData.s as number) * (shock ? -0.14 : angry ? -0.2 : 0.06);
    });
  }
  u.syncGlbRig?.();
}

/**
 * Two-handed combat rifle pose for Clash Squad NPCs & teammates:
 * keeps weapon seated in right hand + braced by left arm instead of wild arm swinging.
 */
export function poseShooterBean(
  g: THREE.Group,
  weaponRig: THREE.Object3D | null,
  speedNorm: number,
  inAir: boolean,
  time: number,
  recoil = 0,
  crouched = false
): void {
  const u = g.userData as Partial<BeanRig>;
  if (!u.aL || !u.aR || !u.lL || !u.lR) return;
  if (u.root) {
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, 0, 0);
  }
  const move = clamp(speedNorm, 0, 1.15);
  const stride = Math.sin(time * 10.5) * move;
  const sway = Math.cos(time * 5.25) * move * 0.02;
  const breathe = Math.sin(time * 3.1) * 0.028;
  const aimPitch = crouched ? -1.42 : -1.34;

  if (u.torso) u.torso.rotation.set(crouched ? 0.16 : 0.06, -0.1, 0);
  // Two-handed rifle grip: right arm tucked into pistol grip, left elbow bends cleanly under handguard
  u.aL.rotation.set(aimPitch + breathe - recoil * 0.22 + sway, 0.44, 0.18);
  u.aR.rotation.set(aimPitch + breathe * 0.5 - recoil * 0.34, -0.18, -0.06);
  if (u.eL) u.eL.rotation.set(-0.52, 0.18, 0);
  if (u.eR) u.eR.rotation.set(-0.68, -0.1, 0);

  // Smooth crouch transition without popping scale
  const baseX = Math.max(0.5, g.scale.x);
  const targetScaleY = crouched ? baseX * 0.96 : baseX * 1.14;
  g.scale.y += (targetScaleY - g.scale.y) * 0.22;

  // Legs stride naturally; crouch bends knees visibly
  if (crouched) {
    u.lL.rotation.set(-0.52 - stride * 0.4, 0, -0.1);
    u.lR.rotation.set(0.18 + stride * 0.4, 0, 0.1);
    if (u.kL) u.kL.rotation.set(0.85, 0, 0);
    if (u.kR) u.kR.rotation.set(0.55, 0, 0);
  } else {
    u.lL.rotation.set(inAir ? 0.3 : -stride * 0.85, 0, 0);
    u.lR.rotation.set(inAir ? -0.3 : stride * 0.85, 0, 0);
    if (u.kL) u.kL.rotation.set(inAir ? 0.5 : Math.max(0, stride) * 0.65, 0, 0);
    if (u.kR) u.kR.rotation.set(inAir ? 0.4 : Math.max(0, -stride) * 0.65, 0, 0);
  }

  if (u.head) {
    u.head.rotation.x = breathe * 0.55 - recoil * 0.1 - (crouched ? 0.12 : 0.04);
    u.head.rotation.y = sway * 1.2 + 0.08;
  }

  if (weaponRig) {
    weaponRig.visible = true;
    const bobY = (crouched ? -0.05 : Math.abs(stride) * 0.02) + breathe * 0.16;
    const bobX = sway * 0.45;
    // Seated tightly between both hands in front of right shoulder
    weaponRig.position.set(0.16 + bobX, 0.69 + bobY, 0.29 - recoil * 0.08);
    weaponRig.rotation.set(-recoil * 0.26 + breathe * 0.12, 0.04, -sway * 0.35);
  }
  u.syncGlbRig?.();
}

/**
 * Grounded Free Fire-style knocked/downed hands-and-knees crawling animation:
 * rests low on the ground (zero floating), plants hands & knees cleanly onto the floor,
 * reaches arms and kicks legs alternately while crawling, and lifts head looking ahead.
 */
export function poseKnockedBean(
  g: THREE.Group,
  weaponRig: THREE.Object3D | null,
  time: number,
  crawlNorm: number
): void {
  const u = g.userData as Partial<BeanRig>;
  if (!u.aL || !u.aR || !u.lL || !u.lR) return;
  if (u.emoteBall) u.emoteBall.visible = false;
  const move = clamp(crawlNorm, 0, 1);
  const crawlFreq = 7.4;
  const cycle = Math.sin(time * crawlFreq) * move;
  const opp = Math.cos(time * crawlFreq) * move;
  const breathe = Math.sin(time * 3.1) * 0.032;

  if (u.root) {
    // Grounded prone pitch (+1.18 rad) with raised y = 0.24 keeps belly/hips cleanly above ground plane
    u.root.rotation.set(1.18 + breathe, cycle * 0.08, cycle * 0.12);
    u.root.position.set(cycle * 0.025, 0.24 + Math.abs(opp) * 0.028, -0.44);
  }
  if (u.torso) u.torso.rotation.set(0, 0, 0);
  // Arms actively reach forward, bend elbows onto sand, and pull body forward alternately
  u.aL.rotation.set(-1.46 + cycle * 0.65, 0.18, -0.26 - opp * 0.08);
  u.aR.rotation.set(-1.46 - cycle * 0.65, -0.18, 0.26 + opp * 0.08);
  if (u.eL) u.eL.rotation.set(-0.68 + cycle * 0.28, 0, 0);
  if (u.eR) u.eR.rotation.set(-0.68 - cycle * 0.28, 0, 0);
  // Legs push/crawl alternately with bent knees along ground plane
  u.lL.rotation.set(-0.32 - cycle * 0.48, 0, -0.14);
  u.lR.rotation.set(-0.32 + cycle * 0.48, 0, 0.14);
  if (u.kL) u.kL.rotation.set(0.88 + cycle * 0.25, 0, 0);
  if (u.kR) u.kR.rotation.set(0.88 - cycle * 0.25, 0, 0);
  // Head lifted weakly forward watching for teammates / enemies
  if (u.head) {
    u.head.rotation.x = -0.88 + Math.sin(time * 2.4) * 0.06;
    u.head.rotation.y = Math.sin(time * 1.8) * 0.16;
  }
  if (u.mS && u.mO) {
    u.mS.visible = false;
    u.mO.visible = true;
  }
  if (weaponRig) {
    weaponRig.visible = false;
  }
  u.syncGlbRig?.();
}

export type WinnerCelebrationStyle =
  | 'wave'
  | 'sui'
  | 'yamal'
  | 'neymar'
  | 'mbappe'
  | 'floss'
  | 'dancer'
  | 'backflip'
  | 'crown'
  | 'laugh'
  | 'swag'
  | 'hype'
  | 'balltricks'
  | 'alors'
  | 'festive'
  | 'captain'
  | 'groove'
  | 'boogie';

function smooth01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Iconic celebration & shop-preview emotes for 3D heroes (Fortnite / Free Fire / Football style).
 * Uses center-of-mass pivoting for flips so limbs never clip through the floor.
 */
export function poseCelebrationBean(
  g: THREE.Group,
  style: WinnerCelebrationStyle,
  elapsed: number
): void {
  const u = g.userData as Partial<BeanRig>;
  if (!u.aL || !u.aR || !u.lL || !u.lR) return;
  if (u.root) {
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, 0, 0);
  }
  if (u.torso) u.torso.rotation.set(0, 0, 0);
  if (u.eL) u.eL.rotation.set(0, 0, 0);
  if (u.eR) u.eR.rotation.set(0, 0, 0);
  if (u.kL) u.kL.rotation.set(0, 0, 0);
  if (u.kR) u.kR.rotation.set(0, 0, 0);
  if (u.head) u.head.rotation.set(0, 0, 0);
  if (u.emoteBall) u.emoteBall.visible = false;

  const setE = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number) => {
    if (u.eL) u.eL.rotation.set(lx, ly, lz);
    if (u.eR) u.eR.rotation.set(rx, ry, rz);
  };
  const setK = (lx: number, rx: number) => {
    if (u.kL) u.kL.rotation.set(lx, 0, 0);
    if (u.kR) u.kR.rotation.set(rx, 0, 0);
  };
  const setT = (x: number, y: number, z: number) => {
    if (u.torso) u.torso.rotation.set(x, y, z);
  };

  if (style === 'swag') {
    // 16.58s exact song cycle — articulated elbows, knees & swagger torso twists
    const cyc = ((elapsed % 16.58) + 16.58) % 16.58;
    const bounce = Math.abs(Math.sin(cyc * 5.2));
    if (cyc < 1.55) {
      // Lean-back hands tucked behind head (elbows flared outward!)
      const w = smooth01(cyc / 0.65);
      if (u.root) u.root.position.y = bounce * 0.04;
      setT(-0.18 * w, Math.sin(cyc * 2.2) * 0.16, Math.sin(cyc * 2.6) * 0.08);
      u.aL.rotation.set(lerpNum(-0.3, -2.15, w), 0.35 * w, lerpNum(-0.2, -0.95, w));
      u.aR.rotation.set(lerpNum(-0.3, -2.15, w), -0.35 * w, lerpNum(0.2, 0.95, w));
      setE(-1.35 * w, 0, 0.48 * w, -1.35 * w, 0, -0.48 * w);
      u.lL.rotation.set(-0.24 * w, 0, -0.18);
      u.lR.rotation.set(0.1 * w, 0, 0.22);
      setK(0.32 * w, 0.18 * w);
      if (u.head) u.head.rotation.set(-0.12 * w, Math.sin(cyc * 2.5) * 0.14, 0.09 * w);
    } else if (cyc < 3.1) {
      // Crisp palms-down push -> locked crossed-arms chest stance
      const p = smooth01((cyc - 1.55) / 0.72);
      const pulse = Math.sin((cyc - 1.55) * 8.2) * 0.05;
      if (u.root) u.root.position.y = bounce * 0.06;
      setT(-0.1 + pulse, Math.sin(cyc * 2.4) * 0.22, 0);
      u.aL.rotation.set(lerpNum(-1.5, -1.05, p), lerpNum(0.05, 0.48, p), lerpNum(-0.2, -0.28, p));
      u.aR.rotation.set(lerpNum(-1.5, -1.05, p), lerpNum(-0.05, -0.48, p), lerpNum(0.2, 0.28, p));
      setE(lerpNum(-0.25, -1.42, p), 0, lerpNum(0, 0.65, p), lerpNum(-0.25, -1.42, p), 0, lerpNum(0, -0.65, p));
      u.lL.rotation.set(-0.16, 0, -0.22);
      u.lR.rotation.set(-0.08, 0, 0.22);
      setK(0.26, 0.2);
      if (u.head) u.head.rotation.set(-0.12 + pulse, Math.sin(cyc * 3.1) * 0.18, 0);
    } else if (cyc < 4.9) {
      // Left hand relaxed on hip, right elbow sharply bent to chin swag check
      const sw = Math.sin((cyc - 3.1) * 4.8);
      if (u.root) u.root.position.y = Math.abs(sw) * 0.07;
      setT(0.05, 0.24 + sw * 0.22, -0.1 + sw * 0.09);
      u.aL.rotation.set(-0.18, 0.2, -0.62);
      u.aR.rotation.set(-1.35 + sw * 0.1, -0.38, 0.45);
      setE(-1.18, 0, 0.55, -1.52, 0, -0.24);
      u.lL.rotation.set(sw * 0.2 - 0.15, 0, -0.16);
      u.lR.rotation.set(-sw * 0.2 - 0.1, 0, 0.2);
      setK(0.32 + Math.max(0, sw) * 0.28, 0.28 + Math.max(0, -sw) * 0.28);
      if (u.head) u.head.rotation.set(-0.05, -0.18 + sw * 0.16, 0.14);
    } else if (cyc < 7.2) {
      // Expressive alternating side dab (one straight wing arm + opposite bent elbow tucked across face!)
      const p = (cyc - 4.9) / 2.3;
      const side = Math.sin(p * Math.PI * 2);
      const goRight = side >= 0;
      const amt = Math.abs(side);
      if (u.root) u.root.position.y = amt * 0.09;
      setT(0.1 * amt, side * 0.48, -side * 0.14);
      if (goRight) {
        u.aL.rotation.set(-1.45, 0.25, -1.42 * amt - 0.2);
        u.aR.rotation.set(-1.62, -0.4, 0.65);
        setE(-0.15, 0, 0, -1.68 * amt, 0, -0.52 * amt);
      } else {
        u.aR.rotation.set(-1.45, -0.25, 1.42 * amt + 0.2);
        u.aL.rotation.set(-1.62, 0.4, -0.65);
        setE(-1.68 * amt, 0, 0.52 * amt, -0.15, 0, 0);
      }
      u.lL.rotation.set(-0.22 - Math.max(0, side) * 0.25, 0, -0.22);
      u.lR.rotation.set(-0.22 - Math.max(0, -side) * 0.25, 0, 0.22);
      setK(0.45 * amt, 0.45 * amt);
      if (u.head) u.head.rotation.set(0.18 * amt, -side * 0.42, side * 0.18);
    } else if (cyc < 9.5) {
      // Cool strut walk with bent visor salute right elbow
      const wk = Math.sin((cyc - 7.2) * 5.6);
      if (u.root) u.root.position.y = Math.abs(wk) * 0.08;
      setT(-0.08, -0.18 + wk * 0.18, wk * 0.08);
      u.aL.rotation.set(wk * 0.55, 0, -0.26);
      u.aR.rotation.set(-1.92, -0.42, 0.68);
      setE(-0.45 - Math.abs(wk) * 0.3, 0, 0, -1.55, 0, -0.35);
      u.lL.rotation.set(-wk * 0.42, 0, -0.1);
      u.lR.rotation.set(wk * 0.42, 0, 0.1);
      setK(Math.max(0, wk) * 0.65, Math.max(0, -wk) * 0.65);
      if (u.head) u.head.rotation.set(-0.1, 0.22 + wk * 0.15, -0.06);
    } else if (cyc < 12.8) {
      // Wide hip sway pointing & sweeping bent right arm
      const wv = Math.sin((cyc - 9.5) * 4.4);
      if (u.root) u.root.position.y = Math.abs(wv) * 0.09;
      setT(0.04, -wv * 0.38, wv * 0.11);
      u.aL.rotation.set(-0.22, 0.15, -0.58);
      u.aR.rotation.set(-1.42, -0.68 * wv, 0.38 + wv * 0.6);
      setE(-1.12, 0, 0.5, -0.55 - Math.abs(wv) * 0.45, 0, 0);
      u.lL.rotation.set(wv * 0.24 - 0.12, 0, -0.18);
      u.lR.rotation.set(-wv * 0.24 - 0.12, 0, 0.18);
      setK(0.28 + Math.max(0, -wv) * 0.25, 0.28 + Math.max(0, wv) * 0.25);
      if (u.head) u.head.rotation.set(-0.08, wv * 0.32, -wv * 0.1);
    } else {
      // Finale double-bounce swagger outro
      const fin = Math.sin((cyc - 12.8) * 6.0);
      if (u.root) u.root.position.y = Math.abs(fin) * 0.12;
      setT(-0.1, Math.sin(cyc * 3.0) * 0.3, fin * 0.09);
      u.aL.rotation.set(-1.1 + fin * 0.22, 0.46, -0.25);
      u.aR.rotation.set(-1.1 - fin * 0.22, -0.46, 0.25);
      setE(-1.32, 0, 0.58, -1.32, 0, -0.58);
      u.lL.rotation.set(-0.2 + fin * 0.22, 0, -0.2);
      u.lR.rotation.set(-0.2 - fin * 0.22, 0, 0.2);
      setK(0.38, 0.38);
      if (u.head) u.head.rotation.set(-0.14, fin * 0.2, fin * 0.08);
    }
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'hype') {
    // 7.44s loop — crisp horizontal double-arm sweeps -> chest pumps -> bouncy elbow groove
    const cyc = ((elapsed % 7.44) + 7.44) % 7.44;
    const stepBeat = Math.abs(Math.sin(cyc * 6.8));
    if (cyc < 3.35) {
      const seg = cyc / 0.8375;
      const idx = Math.floor(seg);
      const frac = smooth01(seg - idx);
      const dir = idx % 2 === 0 ? lerpNum(-1, 1, frac) : lerpNum(1, -1, frac);
      if (u.root) u.root.position.y = stepBeat * 0.1;
      setT(0.06, dir * 0.52, -dir * 0.16);
      u.aL.rotation.set(-1.52, dir * 0.96, dir > 0 ? 0.55 : -1.15);
      u.aR.rotation.set(-1.52, dir * 0.96, dir > 0 ? 1.15 : -0.55);
      setE(dir > 0 ? -0.45 : -0.15, 0, 0, dir < 0 ? -0.45 : -0.15, 0, 0);
      u.lL.rotation.set(dir > 0 ? -0.38 : 0.12, 0, -0.18);
      u.lR.rotation.set(dir < 0 ? -0.38 : 0.12, 0, 0.18);
      setK(dir > 0 ? 0.58 : 0.22, dir < 0 ? 0.58 : 0.22);
      if (u.head) u.head.rotation.set(-0.08, dir * 0.28, -dir * 0.12);
    } else if (cyc < 4.95) {
      const local = cyc - 3.35;
      const alt = Math.sin(local * 7.8);
      if (u.root) u.root.position.y = Math.abs(alt) * 0.1;
      setT(-0.06, alt * 0.22, alt * 0.08);
      const lIn = Math.max(0, alt);
      const rIn = Math.max(0, -alt);
      u.aL.rotation.set(-1.38, lIn * 0.45, -1.25 + lIn * 0.72);
      u.aR.rotation.set(-1.38, -rIn * 0.45, 1.25 - rIn * 0.72);
      setE(-0.35 - lIn * 1.15, 0, lIn * 0.35, -0.35 - rIn * 1.15, 0, -rIn * 0.35);
      u.lL.rotation.set(-0.2 + alt * 0.22, 0, -0.2);
      u.lR.rotation.set(-0.2 - alt * 0.22, 0, 0.2);
      setK(0.38, 0.38);
      if (u.head) u.head.rotation.set(-0.08, -alt * 0.22, alt * 0.08);
    } else {
      const gr = Math.sin((cyc - 4.95) * 9.5);
      if (u.root) u.root.position.y = Math.abs(gr) * 0.14;
      setT(-0.1 * Math.abs(gr), Math.sin(cyc * 4.2) * 0.28, gr * 0.12);
      u.aL.rotation.set(-1.45 + gr * 0.18, 0.18, -1.28);
      u.aR.rotation.set(-1.45 - gr * 0.18, -0.18, 1.28);
      setE(-1.25 + gr * 0.22, 0, -0.2, -1.25 - gr * 0.22, 0, 0.2);
      u.lL.rotation.set(-0.22 + gr * 0.34, 0, -0.2);
      u.lR.rotation.set(-0.22 - gr * 0.34, 0, 0.2);
      setK(0.45 + Math.max(0, -gr) * 0.35, 0.45 + Math.max(0, gr) * 0.35);
      if (u.head) u.head.rotation.set(-0.1 + gr * 0.06, gr * 0.18, -gr * 0.1);
    }
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'balltricks') {
    // Soccer Freestyle Juggling with realistic bent knees, balancing elbows, and live 3D ball!
    const cyc = ((elapsed % 12.6) + 12.6) % 12.6;
    let bx = 0.18;
    let by = 0.65;
    let bz = 0.56;
    let spinRate = 7.5;

    if (cyc < 3.2) {
      const k = Math.sin(cyc * 6.4);
      const kickR = Math.max(0, k);
      const kickL = Math.max(0, -k);
      if (u.root) u.root.position.y = Math.abs(k) * 0.05;
      setT(0.09, k * 0.18, -k * 0.08);
      u.lL.rotation.set(-kickL * 1.15, 0, -0.12);
      u.lR.rotation.set(-kickR * 1.15, 0, 0.12);
      setK(kickL * 0.85, kickR * 0.85);
      u.aL.rotation.set(-0.45 - kickR * 0.45, 0, -0.82);
      u.aR.rotation.set(-0.45 - kickL * 0.45, 0, 0.82);
      setE(-0.92, 0, 0, -0.92, 0, 0);
      bx = k * 0.26;
      by = 0.52 + Math.abs(Math.cos(cyc * 6.4)) * 0.72;
      bz = 0.54;
    } else if (cyc < 6.4) {
      const hdBounce = Math.abs(Math.sin((cyc - 3.2) * 5.6));
      const tilt = Math.sin((cyc - 3.2) * 2.8);
      if (u.root) u.root.position.y = hdBounce * 0.04;
      setT(-0.22, tilt * 0.24, tilt * 0.09);
      u.lL.rotation.set(0.14, 0, -0.22);
      u.lR.rotation.set(-0.22, 0, 0.22);
      setK(0.28, 0.34);
      u.aL.rotation.set(-0.8, 0.1, -1.15 - tilt * 0.18);
      u.aR.rotation.set(-0.8, -0.1, 1.15 - tilt * 0.18);
      setE(-0.65, 0, 0, -0.65, 0, 0);
      if (u.head) u.head.rotation.set(-0.36 - hdBounce * 0.12, tilt * 0.2, 0);
      bx = tilt * 0.2;
      by = 1.66 + hdBounce * 0.58;
      bz = 0.12;
      spinRate = 10.5;
    } else if (cyc < 8.8) {
      const p = (cyc - 6.4) / 2.4;
      const th = Math.sin(p * Math.PI * 4);
      const tR = Math.max(0, th);
      const tL = Math.max(0, -th);
      if (u.root) u.root.position.y = Math.abs(th) * 0.05;
      setT(0.1, th * 0.14, -th * 0.06);
      u.lL.rotation.set(-tL * 1.15, 0, -0.14);
      u.lR.rotation.set(-tR * 1.15, 0, 0.14);
      setK(tL * 1.38, tR * 1.38);
      u.aL.rotation.set(-0.5, 0, -0.78);
      u.aR.rotation.set(-0.5, 0, 0.78);
      setE(-0.98, 0, 0, -0.98, 0, 0);
      bx = th * 0.18;
      by = lerpNum(1.25, 0.66, Math.min(1, p * 1.8)) + Math.abs(th) * 0.34;
      bz = 0.5;
    } else if (cyc < 11.1) {
      const p = (cyc - 8.8) / 2.3;
      const ang = p * Math.PI * 2 * 1.5;
      if (u.root) u.root.position.y = Math.sin(Math.min(1, p) * Math.PI) * 0.22;
      setT(-0.1, Math.sin(ang) * 0.32, -Math.cos(ang) * 0.14);
      u.lR.rotation.set(-0.78 + Math.sin(ang) * 0.65, Math.cos(ang) * 0.32, 0.28 + Math.cos(ang) * 0.42);
      u.lL.rotation.set(0.08, 0, -0.18);
      setK(0.24, 0.88 + Math.sin(ang) * 0.38);
      u.aL.rotation.set(-0.8, 0, -1.16);
      u.aR.rotation.set(-0.8, 0, 1.16);
      setE(-0.45, 0, 0, -0.45, 0, 0);
      bx = 0.26;
      by = 0.58 + Math.sin(p * Math.PI) * 0.46;
      bz = 0.58;
      spinRate = 14.0;
    } else {
      const f = smooth01((cyc - 11.1) / 1.5);
      const pop = Math.sin(f * Math.PI);
      if (u.root) u.root.position.y = pop * 0.22;
      setT(0.28 * (1 - pop) - 0.1 * pop, 0, 0);
      u.lL.rotation.set(-0.55 * (1 - pop), 0, -0.2);
      u.lR.rotation.set(-0.55 * (1 - pop), 0, 0.2);
      setK(0.9 * (1 - pop), 0.9 * (1 - pop));
      u.aL.rotation.set(lerpNum(-0.6, -2.35, f), 0, -0.58);
      u.aR.rotation.set(lerpNum(-0.6, -2.35, f), 0, 0.58);
      setE(-0.35, 0, 0, -0.35, 0, 0);
      bx = 0.32 * (1 - f);
      by = 0.55 + pop * 0.85;
      bz = 0.52;
    }
    if (u.emoteBall) {
      u.emoteBall.visible = true;
      u.emoteBall.position.set(bx, by, bz);
      u.emoteBall.rotation.set(elapsed * spinRate, elapsed * (spinRate * 0.65), 0);
    }
    if (u.mS && u.mO) {
      u.mS.visible = cyc < 8.8;
      u.mO.visible = cyc >= 8.8;
    }
  } else if (style === 'sui') {
    // Iconic Ronaldo SIUUU: quick sprint -> tuck jump 360° spin -> explosive wide landing!
    const cyc = ((elapsed % 2.4) + 2.4) % 2.4;
    if (cyc < 0.42) {
      const run = Math.sin(cyc * 22);
      setT(0.18, -run * 0.18, 0);
      u.aL.rotation.set(run * 1.05, 0, -0.2);
      u.aR.rotation.set(-run * 1.05, 0, 0.2);
      setE(-0.95, 0, 0, -0.95, 0, 0);
      u.lL.rotation.set(-run * 0.92, 0, 0);
      u.lR.rotation.set(run * 0.92, 0, 0);
      setK(Math.max(0, run) * 0.95, Math.max(0, -run) * 0.95);
      if (u.root) u.root.position.y = Math.abs(run) * 0.08;
    } else if (cyc < 0.96) {
      const p = (cyc - 0.42) / 0.54;
      const arc = 4 * p * (1 - p);
      if (u.root) {
        u.root.position.y = arc * 0.62;
        u.root.rotation.y = smooth01(p) * Math.PI * 2;
      }
      u.aL.rotation.set(-2.3, 0, -0.42);
      u.aR.rotation.set(-2.3, 0, 0.42);
      setE(-0.4, 0, 0, -0.4, 0, 0);
      u.lL.rotation.set(-0.45, 0, -0.1);
      u.lR.rotation.set(-0.45, 0, 0.1);
      setK(0.95, 0.95);
    } else {
      const hold = smooth01((cyc - 0.96) / 0.16);
      const breath = Math.sin(elapsed * 7.2) * 0.06;
      if (u.root) u.root.position.y = 0;
      setT(-0.24 * hold, 0, 0);
      u.aL.rotation.set(0.32 * hold, 0, -1.08 - breath);
      u.aR.rotation.set(0.32 * hold, 0, 1.08 + breath);
      setE(-0.18, 0, 0, -0.18, 0, 0);
      u.lL.rotation.set(-0.26 * hold, 0, -0.42 * hold);
      u.lR.rotation.set(-0.26 * hold, 0, 0.42 * hold);
      setK(0.42 * hold, 0.42 * hold);
      if (u.head) u.head.rotation.x = -0.26;
    }
    if (u.mS && u.mO) {
      u.mS.visible = cyc < 0.96;
      u.mO.visible = cyc >= 0.96;
    }
  } else if (style === 'yamal') {
    // Lamine Yamal "304" hand sign: both elbows sharply bent inward framing fingers near chest + hip bounce!
    const beat = Math.sin(elapsed * 7.8);
    const sway = Math.sin(elapsed * 3.9);
    if (u.root) u.root.position.y = Math.abs(beat) * 0.12;
    setT(-0.08 + beat * 0.05, sway * 0.34, sway * 0.11);
    u.aL.rotation.set(-0.92 + beat * 0.16, 0.38, -0.52);
    u.aR.rotation.set(-0.92 - beat * 0.16, -0.38, 0.52);
    setE(-1.55, 0, 0.42, -1.55, 0, -0.42);
    u.lL.rotation.set(-0.2 + beat * 0.24, 0, -0.18);
    u.lR.rotation.set(-0.2 - beat * 0.24, 0, 0.18);
    setK(0.42 + Math.max(0, -beat) * 0.3, 0.42 + Math.max(0, beat) * 0.3);
    if (u.head) u.head.rotation.set(-0.1 + beat * 0.06, -sway * 0.24, sway * 0.14);
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'neymar') {
    // Neymar Samba Shuffle: bouncy high knees kicking sideways + joyful high diagonal arms waving at elbows!
    const g2 = Math.sin(elapsed * 8.6);
    const kneeL = Math.max(0, g2);
    const kneeR = Math.max(0, -g2);
    if (u.root) u.root.position.y = Math.abs(g2) * 0.16;
    setT(-0.08, Math.sin(elapsed * 4.3) * 0.48, g2 * 0.16);
    u.aL.rotation.set(-2.35 + g2 * 0.38, 0.18, -0.92);
    u.aR.rotation.set(-2.15 - g2 * 0.38, -0.18, 0.92);
    setE(-0.78 + g2 * 0.45, 0, 0.2, -0.78 - g2 * 0.45, 0, -0.2);
    u.lL.rotation.set(-kneeL * 0.92, 0, -0.18 - kneeL * 0.2);
    u.lR.rotation.set(-kneeR * 0.92, 0, 0.18 + kneeR * 0.2);
    setK(kneeL * 1.15, kneeR * 1.15);
    if (u.head) u.head.rotation.set(-0.06, g2 * 0.28, -g2 * 0.18);
    if (u.mS && u.mO) {
      u.mS.visible = false;
      u.mO.visible = true;
    }
  } else if (style === 'mbappe') {
    // Mbappe Iconic Crossed-Arms: upright proud lean-back, sharp bent elbows locked across chest!
    const breath = Math.sin(elapsed * 3.4) * 0.04;
    if (u.root) u.root.position.y = Math.abs(breath) * 0.45;
    setT(-0.14, Math.sin(elapsed * 1.5) * 0.18, 0);
    u.aL.rotation.set(-0.98, 0.42, -0.35);
    u.aR.rotation.set(-0.98, -0.42, 0.35);
    setE(-1.58, 0, 0.72, -1.58, 0, -0.72);
    u.lL.rotation.set(-0.04, 0, -0.24);
    u.lR.rotation.set(0.04, 0, 0.24);
    setK(0.14, 0.14);
    if (u.head) u.head.rotation.set(-0.12 + breath, Math.sin(elapsed * 1.9) * 0.16, 0.06);
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'floss') {
    // Fortnite Floss: rapid hip pendulum opposite arms swinging straight across front & back of torso!
    const sw = Math.sin(elapsed * 10.6);
    const frontBack = Math.cos(elapsed * 5.3);
    if (u.root) u.root.position.y = Math.abs(Math.cos(elapsed * 10.6)) * 0.08;
    setT(0.06, sw * 0.26, -sw * 0.28);
    u.aL.rotation.set(-0.22 + frontBack * 0.48, 0.15, 0.56 + sw * 0.72);
    u.aR.rotation.set(-0.22 - frontBack * 0.48, -0.15, -0.56 + sw * 0.72);
    setE(-0.25, 0, 0, -0.25, 0, 0);
    u.lL.rotation.set(sw * 0.18, 0, -0.22);
    u.lR.rotation.set(-sw * 0.18, 0, 0.22);
    setK(0.28, 0.28);
    if (u.head) u.head.rotation.set(0.02, sw * 0.24, sw * 0.2);
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'alors') {
    // "رقصة ألوور" (26.01s @ ~120 BPM): cool rhythmic head-nod, subtle hip sway, alternating chest-tap & wrist-roll groove
    const cyc = ((elapsed % 26.01) + 26.01) % 26.01;
    const beat = Math.sin(elapsed * Math.PI * 4.0); // 120 BPM pulse
    const sway = Math.sin(elapsed * Math.PI * 2.0);
    if (u.root) u.root.position.y = Math.abs(beat) * 0.055;
    if (cyc < 6.5) {
      // Cool subtle head-nod + hip sway + right chest tap
      setT(-0.04 + beat * 0.04, sway * 0.22, sway * 0.08);
      u.aL.rotation.set(-0.22, 0.12, -0.35);
      u.aR.rotation.set(-1.12 + beat * 0.18, -0.45, 0.36);
      setE(-0.55, 0, 0.18, -1.48 - beat * 0.16, 0, -0.32);
      u.lL.rotation.set(-0.08 + sway * 0.12, 0, -0.18);
      u.lR.rotation.set(-0.08 - sway * 0.12, 0, 0.18);
      setK(0.18 + Math.max(0, sway) * 0.2, 0.18 + Math.max(0, -sway) * 0.2);
      if (u.head) u.head.rotation.set(0.08 * beat, sway * 0.18, sway * 0.09);
    } else if (cyc < 14.0) {
      // Alternating chest-tap & wrist-roll groove
      const alt = Math.sin(elapsed * Math.PI * 2.0);
      const lTap = Math.max(0, alt);
      const rTap = Math.max(0, -alt);
      setT(0.05 * Math.abs(beat), alt * 0.32, -alt * 0.1);
      u.aL.rotation.set(-0.98 - lTap * 0.28, 0.35, -0.46 + lTap * 0.22);
      u.aR.rotation.set(-0.98 - rTap * 0.28, -0.35, 0.46 - rTap * 0.22);
      setE(-1.2 - lTap * 0.32, lTap * 0.4, 0.35, -1.2 - rTap * 0.32, -rTap * 0.4, -0.35);
      u.lL.rotation.set(-0.14 + beat * 0.12, 0, -0.2);
      u.lR.rotation.set(-0.14 - beat * 0.12, 0, 0.2);
      setK(0.28 + Math.max(0, -beat) * 0.18, 0.28 + Math.max(0, beat) * 0.18);
      if (u.head) u.head.rotation.set(beat * 0.12, -alt * 0.2, alt * 0.12);
    } else {
      // Smooth wide shoulder roll & chill outro step
      const roll = Math.cos(elapsed * Math.PI * 4.0);
      setT(-0.08 + beat * 0.06, sway * 0.38, roll * 0.12);
      u.aL.rotation.set(-0.72 + roll * 0.32, 0.24, -0.78 - roll * 0.22);
      u.aR.rotation.set(-0.72 - roll * 0.32, -0.24, 0.78 + roll * 0.22);
      setE(-1.05 + beat * 0.25, 0, 0.22, -1.05 - beat * 0.25, 0, -0.22);
      u.lL.rotation.set(-0.18 + sway * 0.22, 0, -0.22);
      u.lR.rotation.set(-0.18 - sway * 0.22, 0, 0.22);
      setK(0.24 + Math.max(0, sway) * 0.26, 0.24 + Math.max(0, -sway) * 0.26);
      if (u.head) u.head.rotation.set(beat * 0.14, sway * 0.28, -roll * 0.12);
    }
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'festive') {
    // "رقصة النجمة" (15.02s): chin-point/hand-frame intro -> bouncy knees & side hops -> rapid joyful arm swing & kick!
    const cyc = ((elapsed % 15.02) + 15.02) % 15.02;
    const bounce = Math.abs(Math.sin(elapsed * 9.2));
    if (cyc < 3.4) {
      // Cute chin-point / hand-frame intro (matching reference pose!)
      const tilt = Math.sin(elapsed * 4.5);
      if (u.root) u.root.position.y = bounce * 0.06;
      setT(-0.04, tilt * 0.16, tilt * 0.09);
      u.aL.rotation.set(-1.32, 0.32, -0.78);
      u.aR.rotation.set(-1.32, -0.32, 0.78);
      setE(-1.68, 0, 0.52, -1.68, 0, -0.52);
      u.lL.rotation.set(-0.12, 0, -0.22);
      u.lR.rotation.set(0.06, 0, 0.24);
      setK(0.24 + bounce * 0.18, 0.18 + bounce * 0.18);
      if (u.head) u.head.rotation.set(-0.06, -tilt * 0.18, tilt * 0.18);
    } else if (cyc < 9.5) {
      // High-energy bouncy knees & side hops
      const hop = Math.sin(elapsed * 6.4);
      if (u.root) {
        u.root.position.y = Math.abs(hop) * 0.18;
        u.root.position.x = Math.sin(elapsed * 3.2) * 0.14;
      }
      setT(0.06 * Math.abs(hop), hop * 0.35, -hop * 0.14);
      u.aL.rotation.set(-2.15 + hop * 0.45, 0.2, -0.95);
      u.aR.rotation.set(-2.15 - hop * 0.45, -0.2, 0.95);
      setE(-0.68, 0, 0.2, -0.68, 0, -0.2);
      u.lL.rotation.set(-0.22 - Math.max(0, hop) * 0.38, 0, -0.2);
      u.lR.rotation.set(-0.22 - Math.max(0, -hop) * 0.38, 0, 0.2);
      setK(0.42 + Math.max(0, hop) * 0.42, 0.42 + Math.max(0, -hop) * 0.42);
      if (u.head) u.head.rotation.set(-0.08, hop * 0.25, -hop * 0.14);
    } else {
      // Rapid joyful arm swing & alternating front kicks
      const kick = Math.sin(elapsed * 8.4);
      const kickL = Math.max(0, kick);
      const kickR = Math.max(0, -kick);
      if (u.root) u.root.position.y = Math.abs(kick) * 0.15;
      setT(-0.06, -kick * 0.28, kick * 0.12);
      u.aL.rotation.set(-1.35 + kick * 0.95, 0.18, -0.92);
      u.aR.rotation.set(-1.35 - kick * 0.95, -0.18, 0.92);
      setE(-0.55, 0, 0, -0.55, 0, 0);
      u.lL.rotation.set(-kickL * 0.85, 0, -0.18);
      u.lR.rotation.set(-kickR * 0.85, 0, 0.18);
      setK(kickL * 0.35, kickR * 0.35);
      if (u.head) u.head.rotation.set(-0.1, kick * 0.24, -kick * 0.12);
    }
    if (u.mS && u.mO) {
      u.mS.visible = cyc < 3.4 || cyc >= 9.5;
      u.mO.visible = cyc >= 3.4 && cyc < 9.5;
    }
  } else if (style === 'captain') {
    // «رقصة الكابتن» (synced to 13.79s comedic royal bounce audio):
    // upright bounce -> deep wide plie squat hands on knees -> star/tuck jump arms flared -> disco side-sway -> side lunge double-clap & kick
    const cyc = ((elapsed % 13.79) + 13.79) % 13.79;
    if (cyc < 2.2) {
      const b = Math.abs(Math.sin(elapsed * 7.2));
      const sw = Math.sin(elapsed * 3.6);
      if (u.root) u.root.position.y = b * 0.1;
      setT(-0.04, sw * 0.18, sw * 0.08);
      u.aL.rotation.set(-0.65, 0, -0.52 - b * 0.18);
      u.aR.rotation.set(-0.65, 0, 0.52 + b * 0.18);
      setE(-0.95, 0, 0.15, -0.95, 0, -0.15);
      u.lL.rotation.set(-0.14 - b * 0.12, 0, -0.22);
      u.lR.rotation.set(-0.14 - b * 0.12, 0, 0.22);
      setK(0.28 + b * 0.2, 0.28 + b * 0.2);
      if (u.head) u.head.rotation.set(-0.08, -sw * 0.22, sw * 0.12);
    } else if (cyc < 5.0) {
      // Deep wide comedic plie squat with hands resting on knees + shoulder bob
      const bob = Math.abs(Math.sin((cyc - 2.2) * 8.2));
      if (u.root) u.root.position.y = -0.16 + bob * 0.12;
      setT(0.42 + bob * 0.08, Math.sin((cyc - 2.2) * 4.1) * 0.24, Math.sin((cyc - 2.2) * 4.1) * 0.1);
      u.aL.rotation.set(-0.85, 0, -0.78);
      u.aR.rotation.set(-0.85, 0, 0.78);
      setE(-0.45, 0, -0.35, -0.45, 0, 0.35);
      u.lL.rotation.set(-0.88, 0, -0.52);
      u.lR.rotation.set(-0.88, 0, 0.52);
      setK(1.12, 1.12);
      if (u.head) u.head.rotation.set(-0.34, Math.sin((cyc - 2.2) * 4.1) * 0.2, 0);
    } else if (cyc < 7.2) {
      // Explosive star/tuck jump with arms flared wide & knees tucked!
      const jp = ((cyc - 5.0) % 1.1) / 1.1;
      const air = Math.sin(jp * Math.PI);
      if (u.root) u.root.position.y = air * 0.62;
      setT(-0.18 * air, Math.sin(jp * Math.PI * 2) * 0.22, 0);
      u.aL.rotation.set(-2.35 * air - 0.5, 0, -1.35 * air - 0.45);
      u.aR.rotation.set(-2.35 * air - 0.5, 0, 1.35 * air + 0.45);
      setE(-0.22, 0, 0, -0.22, 0, 0);
      u.lL.rotation.set(-0.55 * air, 0, -0.58 * air - 0.2);
      u.lR.rotation.set(-0.55 * air, 0, 0.58 * air + 0.2);
      setK(0.85 * air + 0.2, 0.85 * air + 0.2);
      if (u.head) u.head.rotation.set(-0.22 * air, 0, 0);
    } else if (cyc < 10.6) {
      // Alternating wide side-bounce disco sway
      const sw = Math.sin((cyc - 7.2) * 4.4);
      const b = Math.abs(Math.sin((cyc - 7.2) * 8.8));
      if (u.root) {
        u.root.position.y = b * 0.14;
        u.root.position.x = sw * 0.18;
      }
      setT(0.08, -sw * 0.36, -sw * 0.22);
      u.aL.rotation.set(-1.75 + sw * 0.65, 0.15, -0.88);
      u.aR.rotation.set(-1.75 - sw * 0.65, -0.15, 0.88);
      setE(-0.78, 0, 0.25, -0.78, 0, -0.25);
      u.lL.rotation.set(-0.18 - Math.max(0, sw) * 0.34, 0, -0.32);
      u.lR.rotation.set(-0.18 - Math.max(0, -sw) * 0.34, 0, 0.32);
      setK(0.32 + Math.max(0, sw) * 0.4, 0.32 + Math.max(0, -sw) * 0.4);
      if (u.head) u.head.rotation.set(-0.08, sw * 0.28, sw * 0.18);
    } else {
      // Energetic side lunge with double-hand forward point/clap & leg kick!
      const p = Math.sin((cyc - 10.6) * 7.5);
      const side = Math.sin((cyc - 10.6) * 2.4) >= 0 ? 1 : -1;
      if (u.root) {
        u.root.position.y = Math.abs(p) * 0.16;
        u.root.position.x = side * 0.14;
      }
      setT(0.18, side * 0.38, -side * 0.12);
      u.aL.rotation.set(-1.55 - p * 0.25, 0.32 * side, -0.28);
      u.aR.rotation.set(-1.55 + p * 0.25, 0.32 * side, 0.28);
      setE(-0.28, 0, -0.22, -0.28, 0, 0.22);
      u.lL.rotation.set(side > 0 ? -0.75 * Math.abs(p) : 0.15, 0, -0.28);
      u.lR.rotation.set(side < 0 ? -0.75 * Math.abs(p) : 0.15, 0, 0.28);
      setK(0.35, 0.35);
      if (u.head) u.head.rotation.set(-0.12, -side * 0.22, side * 0.14);
    }
    if (u.mS && u.mO) {
      u.mS.visible = cyc < 5.0 || cyc >= 10.6;
      u.mO.visible = cyc >= 5.0 && cyc < 10.6;
    }
  } else if (style === 'groove') {
    // «رقصة الإيقاع» (Fortnite anime groove dance — synced to 33.43s audio loop):
    // smooth hip sway low sweeping arms -> forward lean playful back-heel kick -> cross-body forearm roll -> high elbows-out shoulder shrug bounce
    const cyc = ((elapsed % 12.0) + 12.0) % 12.0;
    const b = Math.abs(Math.sin(elapsed * 6.8));
    if (cyc < 3.0) {
      // Smooth hip sway & low sweeping arms
      const sw = Math.sin(elapsed * 3.4);
      if (u.root) {
        u.root.position.y = b * 0.08;
        u.root.position.x = sw * 0.14;
      }
      setT(0.06, sw * 0.32, -sw * 0.18);
      u.aL.rotation.set(-0.52 + sw * 0.38, 0.18, -0.72);
      u.aR.rotation.set(-0.52 - sw * 0.38, -0.18, 0.72);
      setE(-0.62, 0, 0.25 * sw, -0.62, 0, -0.25 * sw);
      u.lL.rotation.set(-0.15 - Math.max(0, sw) * 0.22, 0, -0.22);
      u.lR.rotation.set(-0.15 - Math.max(0, -sw) * 0.22, 0, 0.22);
      setK(0.28 + Math.max(0, sw) * 0.25, 0.28 + Math.max(0, -sw) * 0.25);
      if (u.head) u.head.rotation.set(-0.04, -sw * 0.24, sw * 0.16);
    } else if (cyc < 6.0) {
      // Forward lean + playful alternating back-heel kick!
      const k = Math.sin((cyc - 3.0) * 6.8);
      if (u.root) u.root.position.y = Math.abs(k) * 0.12;
      setT(0.24, k * 0.28, k * 0.1);
      u.aL.rotation.set(-1.12 + k * 0.32, 0.22, -0.58);
      u.aR.rotation.set(-1.12 - k * 0.32, -0.22, 0.58);
      setE(-0.92, 0, 0.18, -0.92, 0, -0.18);
      u.lL.rotation.set(k > 0 ? 0.36 * k : -0.14, 0, -0.18);
      u.lR.rotation.set(k < 0 ? 0.36 * -k : -0.14, 0, 0.18);
      setK(k > 0 ? 1.05 * k : 0.22, k < 0 ? 1.05 * -k : 0.22);
      if (u.head) u.head.rotation.set(-0.16, -k * 0.2, k * 0.14);
    } else if (cyc < 9.0) {
      // Rhythmic cross-body forearm roll
      const r = (cyc - 6.0) * 9.5;
      if (u.root) u.root.position.y = b * 0.11;
      setT(0.08, Math.sin(r * 0.5) * 0.3, Math.sin(r * 0.5) * 0.12);
      u.aL.rotation.set(-1.35 + Math.sin(r) * 0.28, 0.42, -0.34);
      u.aR.rotation.set(-1.35 - Math.sin(r) * 0.28, -0.42, 0.34);
      setE(-1.32 + Math.cos(r) * 0.28, 0, 0.65, -1.32 - Math.cos(r) * 0.28, 0, -0.65);
      u.lL.rotation.set(-0.16, 0, -0.24);
      u.lR.rotation.set(-0.16, 0, 0.24);
      setK(0.32 + b * 0.22, 0.32 + b * 0.22);
      if (u.head) u.head.rotation.set(-0.08, Math.sin(r * 0.5) * 0.26, -Math.sin(r * 0.5) * 0.14);
    } else {
      // Signature high elbows-out shoulder-shrug hop bounce!
      const hop = Math.abs(Math.sin((cyc - 9.0) * 7.8));
      const sh = Math.sin((cyc - 9.0) * 3.9);
      if (u.root) u.root.position.y = hop * 0.22;
      setT(-0.06, sh * 0.26, sh * 0.16);
      u.aL.rotation.set(-1.45, 0, -1.18 - hop * 0.24);
      u.aR.rotation.set(-1.45, 0, 1.18 + hop * 0.24);
      setE(-1.55, 0, 0.35, -1.55, 0, -0.35);
      u.lL.rotation.set(-0.22 - hop * 0.24, 0, -0.24);
      u.lR.rotation.set(-0.22 - hop * 0.24, 0, 0.24);
      setK(0.38 + hop * 0.34, 0.38 + hop * 0.34);
      if (u.head) u.head.rotation.set(-0.1, -sh * 0.22, sh * 0.16);
    }
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'boogie') {
    // «بوجي داون» (Boogie Down! — synced to 11.22s audio loop):
    // open jazz-hands sway + knee pop -> leaning double-point/wave -> alt high/low fist pump bounce -> vertical hop jazz-frame pose + swagger rock
    const cyc = ((elapsed % 11.22) + 11.22) % 11.22;
    const b = Math.abs(Math.sin(elapsed * 7.6));
    if (cyc < 2.6) {
      // Open jazz-hands sway + knee pop
      const sw = Math.sin(elapsed * 4.2);
      if (u.root) {
        u.root.position.y = b * 0.1;
        u.root.position.x = sw * 0.14;
      }
      setT(-0.04, sw * 0.28, -sw * 0.14);
      u.aL.rotation.set(-1.55 + Math.sin(elapsed * 8.4) * 0.22, 0.1, -0.98);
      u.aR.rotation.set(-1.55 - Math.sin(elapsed * 8.4) * 0.22, -0.1, 0.98);
      setE(-0.72, 0, 0.42, -0.72, 0, -0.42);
      u.lL.rotation.set(-0.18 - Math.max(0, sw) * 0.28, 0, -0.22);
      u.lR.rotation.set(-0.18 - Math.max(0, -sw) * 0.28, 0, 0.22);
      setK(0.32 + Math.max(0, sw) * 0.36, 0.32 + Math.max(0, -sw) * 0.36);
      if (u.head) u.head.rotation.set(-0.06, -sw * 0.22, sw * 0.18);
    } else if (cyc < 5.1) {
      // Leaning forward double-point/wave
      const wv = Math.sin((cyc - 2.6) * 8.8);
      if (u.root) u.root.position.y = b * 0.09;
      setT(0.24, wv * 0.22, wv * 0.12);
      u.aL.rotation.set(-1.72 + wv * 0.24, 0.28, -0.42);
      u.aR.rotation.set(-1.72 - wv * 0.24, -0.28, 0.42);
      setE(-0.26, 0, 0, -0.26, 0, 0);
      u.lL.rotation.set(-0.26, 0, -0.22);
      u.lR.rotation.set(-0.26, 0, 0.22);
      setK(0.42 + b * 0.16, 0.42 + b * 0.16);
      if (u.head) u.head.rotation.set(-0.18, -wv * 0.2, wv * 0.14);
    } else if (cyc < 7.8) {
      // Alternating high/low fist pump bounce
      const fp = Math.sin((cyc - 5.1) * 7.8);
      const upR = fp >= 0;
      if (u.root) u.root.position.y = Math.abs(fp) * 0.18;
      setT(-0.06, fp * 0.28, fp * 0.12);
      u.aR.rotation.set(upR ? -2.72 : -0.45, 0, upR ? 0.38 : 0.62);
      u.aL.rotation.set(upR ? -0.45 : -2.72, 0, upR ? -0.62 : -0.38);
      setE(upR ? -0.95 : -0.22, 0, 0.15, upR ? -0.22 : -0.95, 0, -0.15);
      u.lL.rotation.set(-Math.max(0, -fp) * 0.42, 0, -0.22);
      u.lR.rotation.set(-Math.max(0, fp) * 0.42, 0, 0.22);
      setK(0.28 + Math.max(0, -fp) * 0.38, 0.28 + Math.max(0, fp) * 0.38);
      if (u.head) u.head.rotation.set(-0.12, -fp * 0.22, fp * 0.14);
    } else {
      // Vertical hop + jazz-frame face pose + swagger rock + double fist pump!
      const jp = Math.sin((cyc - 7.8) * 6.8);
      const air = Math.max(0, jp);
      if (u.root) {
        u.root.position.y = air * 0.28;
        u.root.position.x = Math.sin((cyc - 7.8) * 3.4) * 0.12;
      }
      setT(-0.1 * air, Math.sin((cyc - 7.8) * 3.4) * 0.28, Math.sin((cyc - 7.8) * 3.4) * 0.14);
      u.aL.rotation.set(-2.35, 0.18, -0.82);
      u.aR.rotation.set(-2.35, -0.18, 0.82);
      setE(-1.25 + air * 0.45, 0, 0.38, -1.25 + air * 0.45, 0, -0.38);
      u.lL.rotation.set(-0.22 * air, 0, -0.24 - air * 0.14);
      u.lR.rotation.set(-0.22 * air, 0, 0.24 + air * 0.14);
      setK(0.32 + air * 0.32, 0.32 + air * 0.32);
      if (u.head) u.head.rotation.set(-0.14, Math.sin((cyc - 7.8) * 3.4) * 0.26, 0);
    }
    if (u.mS && u.mO) {
      u.mS.visible = cyc < 7.8;
      u.mO.visible = cyc >= 7.8;
    }
  } else if (style === 'dancer') {
    // Victory Disco Dance: alternating sky-punch & hip hand with bouncy outward heel kicks!
    const beat = Math.sin(elapsed * 8.4);
    const upR = beat >= 0;
    const mag = Math.abs(beat);
    if (u.root) u.root.position.y = mag * 0.18;
    setT(-0.08, Math.sin(elapsed * 4.2) * 0.46, beat * 0.16);
    if (upR) {
      u.aR.rotation.set(-2.65, 0, 0.45);
      u.aL.rotation.set(-0.18, 0.2, -0.62);
      setE(-1.2, 0, 0.55, -0.15, 0, 0);
    } else {
      u.aL.rotation.set(-2.65, 0, -0.45);
      u.aR.rotation.set(-0.18, -0.2, 0.62);
      setE(-0.15, 0, 0, -1.2, 0, -0.55);
    }
    u.lL.rotation.set(-Math.max(0, -beat) * 0.72, 0, -0.2);
    u.lR.rotation.set(-Math.max(0, beat) * 0.72, 0, 0.2);
    setK(Math.max(0, beat) * 0.7, Math.max(0, -beat) * 0.7);
    if (u.head) u.head.rotation.set(-0.12, -beat * 0.26, beat * 0.16);
    if (u.mS && u.mO) {
      u.mS.visible = false;
      u.mO.visible = true;
    }
  } else if (style === 'backflip') {
    // True Center-of-Mass Backflip with knees tightly tucked to chest & soft landing!
    const COM_Y = 0.82;
    const cyc = ((elapsed % 2.15) + 2.15) % 2.15;
    if (cyc < 0.34) {
      const c = smooth01(cyc / 0.34);
      setT(0.32 * c, 0, 0);
      u.aL.rotation.set(lerpNum(-0.1, 0.9, c), 0, -0.28);
      u.aR.rotation.set(lerpNum(-0.1, 0.9, c), 0, 0.28);
      setE(-0.4 * c, 0, 0, -0.4 * c, 0, 0);
      u.lL.rotation.set(-0.56 * c, 0, -0.14);
      u.lR.rotation.set(-0.56 * c, 0, 0.14);
      setK(1.05 * c, 1.05 * c);
      if (u.head) u.head.rotation.x = -0.2 * c;
    } else if (cyc < 1.18) {
      const p = (cyc - 0.34) / 0.84;
      const theta = -smooth01(p) * Math.PI * 2;
      const jumpY = 4 * p * (1 - p) * 0.96;
      const tuck = Math.sin(p * Math.PI);
      if (u.root) {
        u.root.position.y = jumpY + COM_Y * (1 - Math.cos(theta));
        u.root.position.z = -COM_Y * Math.sin(theta) * 0.65;
        u.root.rotation.x = theta;
      }
      u.aL.rotation.set(lerpNum(-2.6, -1.5, tuck), 0.2 * tuck, -0.28);
      u.aR.rotation.set(lerpNum(-2.6, -1.5, tuck), -0.2 * tuck, 0.28);
      setE(-1.25 * tuck, 0, 0, -1.25 * tuck, 0, 0);
      u.lL.rotation.set(-1.35 * tuck, 0, -0.1);
      u.lR.rotation.set(-1.35 * tuck, 0, 0.1);
      setK(1.85 * tuck, 1.85 * tuck);
      if (u.head) u.head.rotation.x = 0.28 * tuck;
    } else {
      const l = (cyc - 1.18) / 0.97;
      const dip = Math.max(0, 1 - l * 3.8);
      const flare = smooth01(l / 0.35);
      setT(0.24 * dip - 0.1 * flare, 0, 0);
      u.aL.rotation.set(lerpNum(-1.0, -2.68, flare), 0, -0.62 * flare);
      u.aR.rotation.set(lerpNum(-1.0, -2.68, flare), 0, 0.62 * flare);
      setE(-0.22, 0, 0, -0.22, 0, 0);
      u.lL.rotation.set(-0.46 * dip, 0, -0.22);
      u.lR.rotation.set(-0.46 * dip, 0, 0.22);
      setK(0.88 * dip, 0.88 * dip);
      if (u.head) u.head.rotation.x = -0.2 * flare;
    }
    if (u.mS && u.mO) {
      u.mS.visible = cyc < 0.34;
      u.mO.visible = cyc >= 0.34;
    }
  } else if (style === 'crown') {
    // Royal Salute: one bent arm politely across chest, right arm high presenting crown above head!
    const bob = Math.sin(elapsed * 4.4);
    if (u.root) u.root.position.y = Math.abs(bob) * 0.06;
    setT(0.08 * Math.max(0, bob) - 0.06, Math.sin(elapsed * 1.9) * 0.22, 0);
    u.aL.rotation.set(-0.85, 0.42, -0.22);
    u.aR.rotation.set(-2.45 + bob * 0.18, -0.28, 0.58);
    setE(-1.35, 0, 0.45, -1.05, 0, -0.2);
    u.lL.rotation.set(-0.1, 0, -0.14);
    u.lR.rotation.set(0.06, 0, 0.16);
    setK(0.24, 0.1);
    if (u.head) u.head.rotation.set(-0.14 + bob * 0.06, 0, 0);
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  } else if (style === 'laugh') {
    // Belly Laugh: torso pitched forward shaking hard, both bent arms clutching stomach, foot stomping!
    const shake = Math.sin(elapsed * 15.5);
    const stomp = Math.max(0, Math.sin(elapsed * 7.5));
    if (u.root) u.root.position.y = Math.abs(shake) * 0.06;
    setT(0.32 + shake * 0.08, Math.sin(elapsed * 3.1) * 0.18, shake * 0.04);
    u.aL.rotation.set(-0.92 + shake * 0.12, 0.38, -0.26);
    u.aR.rotation.set(-0.92 - shake * 0.12, -0.38, 0.26);
    setE(-1.35, 0, 0.45, -1.35, 0, -0.45);
    u.lL.rotation.set(-0.26, 0, -0.18);
    u.lR.rotation.set(-0.26 - stomp * 0.42, 0, 0.18);
    setK(0.42, 0.42 + stomp * 0.65);
    if (u.head) u.head.rotation.set(-0.24 + shake * 0.11, shake * 0.1, 0);
    if (u.mS && u.mO) {
      u.mS.visible = false;
      u.mO.visible = true;
    }
  } else {
    // 'wave' (Greeting / Hero Wave): left hand on hip bent outward, right forearm waving brightly!
    const wv = Math.sin(elapsed * 8.8);
    if (u.root) u.root.position.y = Math.abs(Math.sin(elapsed * 4.4)) * 0.09;
    setT(-0.04, Math.sin(elapsed * 2.0) * 0.14, Math.sin(elapsed * 4.4) * 0.05);
    u.aL.rotation.set(-0.14, 0.16, -0.62);
    u.aR.rotation.set(-2.35, 0, 0.72);
    setE(-1.18, 0, 0.56, -0.35, 0, 0.42 + wv * 0.58);
    u.lL.rotation.set(-0.06, 0, -0.12);
    u.lR.rotation.set(0.06, 0, 0.12);
    setK(0.14, 0.08);
    if (u.head) u.head.rotation.set(-0.08, 0, -wv * 0.1);
    if (u.mS && u.mO) {
      u.mS.visible = true;
      u.mO.visible = false;
    }
  }
  u.syncGlbRig?.();
}

/**
 * Disappointed / sad slump animation for the player or bot who conceded a goal.
 */
export function poseSadBean(g: THREE.Group, elapsed: number): void {
  const u = g.userData as Partial<BeanRig>;
  if (u.emoteBall) u.emoteBall.visible = false;
  if (!u.aL || !u.aR || !u.lL || !u.lR) return;
  const sigh = Math.sin(elapsed * 3.4);
  if (u.root) {
    u.root.position.set(0, -0.04 + sigh * 0.02, 0);
    u.root.rotation.set(0, 0, 0);
  }
  if (u.torso) u.torso.rotation.set(0.32 + sigh * 0.05, 0, Math.sin(elapsed * 2.2) * 0.06);
  // Both elbows bent holding head/face in disappointment
  u.aL.rotation.set(-1.62, 0.28, -0.32);
  u.aR.rotation.set(-1.62, -0.28, 0.32);
  if (u.eL) u.eL.rotation.set(-1.32, 0, 0.25);
  if (u.eR) u.eR.rotation.set(-1.32, 0, -0.25);
  u.lL.rotation.set(-0.1, 0, -0.08);
  u.lR.rotation.set(-0.1, 0, 0.08);
  if (u.kL) u.kL.rotation.set(0.26, 0, 0);
  if (u.kR) u.kR.rotation.set(0.26, 0, 0);
  if (u.head) {
    u.head.rotation.set(0.42, Math.sin(elapsed * 5.2) * 0.24, Math.sin(elapsed * 2.6) * 0.08);
  }
  if (u.mS && u.mO) {
    u.mS.visible = false;
    u.mO.visible = true;
  }
  u.syncGlbRig?.();
}

export function squashBean(g: THREE.Group, baseScale: number, vy: number, landAmt = 0): void {
  const k = clamp(vy * 0.018, -0.2, 0.22) - landAmt * 0.4;
  g.scale.set(baseScale * (1 - k * 0.6), baseScale * (1 + k), baseScale * (1 - k * 0.6));
}

const makeRawGeo = (b: string, k: number): THREE.BufferGeometry => {
  const p = new Int16Array(b64u(b).buffer);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / k), 3));
  g.computeVertexNormals();
  return g;
};

const GUN_GEO_CACHE: Record<string, Array<[number, THREE.BufferGeometry]>> = {};
export const GKEY = ['AR', 'SMG', 'SG', 'SNP', 'BURST', 'PLASMA'] as const;
export const GUN_SCALE: Record<string, number> = {
  AR: 0.0098,
  SMG: 0.0105,
  SG: 0.0082,
  SNP: 0.0088,
  BURST: 1,
  PLASMA: 1,
};
export const GUN_LEN: Record<string, number> = {
  AR: 44,
  SMG: 20,
  SG: 34,
  SNP: 46,
  BURST: 0.4,
  PLASMA: 0.44,
};

export function buildGun(i: number, ws: WeaponSkinItem, wpIdx = 0): THREE.Group {
  if (!Object.keys(GUN_GEO_CACHE).length) {
    for (const k in AS.GUNS) {
      GUN_GEO_CACHE[k] = AS.GUNS[k].map((q) => {
        const geo = makeRawGeo(q[1], 500);
        geo.userData.shared = true;
        return [q[0], geo];
      });
    }
  }
  const g = new THREE.Group();
  const wpOv = getCatalogOverride('wp', wpIdx);
  const targetGlbWeapon = wpOv?.weaponModelName || ws.glbWeaponName;
  if (targetGlbWeapon) {
    const applyGlbWeapon = (pack: WeaponPackCache) => {
      const inst = instantiateGlbWeapon({
        pack,
        modelName: targetGlbWeapon,
        wpIdx,
        baseColor: ws.c,
        emissiveColor: ws.e,
        effect: ws.effect,
      });
      if (!inst) return;
      while (g.children.length > 0) g.remove(g.children[0]);
      g.add(inst);
      g.userData.isGlbWeapon = true;
    };
    const cachedPack = getCachedWeaponPack();
    if (cachedPack) {
      applyGlbWeapon(cachedPack);
      if (g.userData.isGlbWeapon) {
        return g;
      }
    } else {
      onWeaponPackReady(applyGlbWeapon);
    }
  }
  const k = GKEY[i % GKEY.length];
  const baseCols = [0xd68c64, 0x26c6da, 0x8d6e63, 0x66bb6a, 0xffa726, 0x7c4dff];
  const metalBump = createBrushedMetalBumpTexture();
  const ac = new THREE.MeshPhysicalMaterial({
    color: ws.def ? baseCols[i % baseCols.length] : ws.c,
    metalness: Math.max(0.55, ws.m),
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    bumpMap: metalBump,
    bumpScale: 0.012,
    emissive: ws.e || 0,
    emissiveIntensity: 0.55,
  });
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x252b38,
    metalness: 0.88,
    roughness: 0.24,
    bumpMap: metalBump,
    bumpScale: 0.016,
  });
  const matteGrip = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    metalness: 0.14,
    roughness: 0.88,
  });
  const gl = new THREE.MeshPhysicalMaterial({
    color: 0x40c4ff,
    emissive: 0x0277bd,
    roughness: 0.06,
    clearcoat: 1,
    transparent: true,
    opacity: 0.88,
  });
  const neonAcc = new THREE.MeshBasicMaterial({
    color: ws.e || ws.c || 0x00e5ff,
  });

  if (k === 'BURST' || k === 'PLASMA') {
    const isPlasma = k === 'PLASMA';
    const plasmaGlow = new THREE.MeshBasicMaterial({ color: isPlasma ? 0x00e5ff : ws.e || 0xff3d00 });
    const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    addPart(new THREE.BoxGeometry(0.075, 0.1, 0.34), ac, 0, 0, -0.05);
    addPart(new THREE.BoxGeometry(0.055, 0.03, 0.28), gunmetal, 0, 0.06, -0.07);
    addPart(new THREE.BoxGeometry(0.055, 0.13, 0.065), matteGrip, 0, -0.1, 0.03).rotation.x = 0.25;
    addPart(new THREE.BoxGeometry(0.065, 0.09, 0.14), gunmetal, 0, -0.01, 0.16);
    if (isPlasma) {
      const bar = addPart(new THREE.CylinderGeometry(0.025, 0.032, 0.26, 12), gunmetal, 0, 0.01, -0.31);
      bar.rotation.x = Math.PI / 2;
      addPart(new THREE.BoxGeometry(0.082, 0.045, 0.16), plasmaGlow, 0, 0.01, -0.18);
      addPart(new THREE.TorusGeometry(0.042, 0.008, 8, 16), plasmaGlow, 0, 0.01, -0.35);
      addPart(new THREE.BoxGeometry(0.04, 0.045, 0.06), gl, 0, 0.095, -0.08);
    } else {
      const bar = addPart(new THREE.CylinderGeometry(0.016, 0.018, 0.24, 10), gunmetal, 0, 0.015, -0.3);
      bar.rotation.x = Math.PI / 2;
      addPart(new THREE.BoxGeometry(0.05, 0.14, 0.055), matteGrip, 0, -0.11, -0.12).rotation.x = -0.18;
      addPart(new THREE.TorusGeometry(0.028, 0.007, 8, 14), matteGrip, 0, 0.095, -0.06);
      addPart(new THREE.SphereGeometry(0.007, 8, 8), plasmaGlow, 0, 0.095, -0.06);
    }
    // Skin-based holographic rail & muzzle brake
    if (wpIdx >= 3) {
      addPart(new THREE.BoxGeometry(0.086, 0.014, 0.22), neonAcc, 0, 0.055, -0.08);
    }
    const o = new THREE.Group();
    o.add(g);
    return o;
  }

  GUN_GEO_CACHE[k].forEach((q) => {
    const mat = q[0] === 0 ? ac : q[0] === 3 ? gl : q[0] === 2 ? matteGrip : gunmetal;
    g.add(new THREE.Mesh(q[1], mat));
  });
  // Slim tactical rail, compact optic tube & low-profile iron sights
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 22), gunmetal);
  rail.position.set(0, 5.8, -3);
  g.add(rail);
  const opticTube = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 8.2, 12), gunmetal);
  opticTube.rotation.x = Math.PI / 2;
  opticTube.position.set(0, 7.15, -3.5);
  g.add(opticTube);
  [-6.5, -0.5].forEach((rz) => {
    const scopeRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.24, 8, 16), matteGrip);
    scopeRing.position.set(0, 7.15, rz);
    g.add(scopeRing);
  });
  const rearSightRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.22, 8, 16), matteGrip);
  rearSightRing.position.set(0, 7.1, -11.8);
  g.add(rearSightRing);
  const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 0.8), matteGrip);
  frontPost.position.set(0, 7.1, 15);
  g.add(frontPost);
  // Barrel cooling vents along shroud sides
  for (let v = 0; v < 4; v++) {
    [-1, 1].forEach((side) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 1.3), matteGrip);
      vent.position.set(side * 3.05, 2.4, 7.5 + v * 3.1);
      g.add(vent);
    });
  }

  // Distinct tactical attachments per weapon skin tier (wpIdx 1..12)
  if (wpIdx >= 1 && wpIdx !== 4) {
    const supp = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.45, 7.8, 14),
      wpIdx >= 3 ? ac : matteGrip
    );
    supp.rotation.x = Math.PI / 2;
    supp.position.set(0, 2.5, 22);
    g.add(supp);
  }
  if (wpIdx === 2 || wpIdx === 4 || wpIdx === 8 || wpIdx >= 11) {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 3.0, 14),
      wpIdx === 4 || wpIdx === 11 ? ac : gunmetal
    );
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -6.2, -1);
    g.add(drum);
  }
  if (wpIdx >= 3) {
    const laserPod = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 4.6), gunmetal);
    laserPod.position.set(2.8, 1.2, 11.5);
    g.add(laserPod);
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), neonAcc);
    emitter.position.set(2.8, 1.2, 14.0);
    g.add(emitter);
    [-1, 1].forEach((side) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 13.5), neonAcc);
      strip.position.set(side * 2.55, 4.2, -2);
      g.add(strip);
    });
  }
  // Anodized Two-Tone Tactical Carry Handle & Foregrip (Azure Spec & high tiers)
  if (wpIdx === 9 || wpIdx === 10 || wpIdx === 12) {
    const whiteTrim = new THREE.MeshPhysicalMaterial({
      color: wpIdx === 9 ? 0xf1f5f9 : wpIdx === 10 ? 0xf97316 : 0x6ee7b7,
      metalness: 0.35,
      roughness: 0.25,
      clearcoat: 0.8,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.8, 13.5), whiteTrim);
    chassis.position.set(0, 1.8, -1.5);
    g.add(chassis);
    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 10.8), ac);
    handleTop.position.set(0, 8.1, -3.5);
    g.add(handleTop);
    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 5.4, 10), matteGrip);
    foregrip.position.set(0, -3.6, 10.5);
    g.add(foregrip);
  }
  if (wpIdx === 6 || wpIdx === 8 || wpIdx === 11 || wpIdx === 12) {
    [-1, 1].forEach((side) => {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.0, 4), neonAcc);
      fin.rotation.x = -0.75;
      fin.rotation.z = side * 0.25;
      fin.position.set(side * 2.15, 6.2, 6);
      g.add(fin);
    });
  }

  g.scale.setScalar(GUN_SCALE[k]);
  g.rotation.y = Math.PI;
  const o = new THREE.Group();
  o.add(g);
  return o;
}

let KART_GEO_CACHE: Array<[number, THREE.BufferGeometry, [number, number, number]?]> | null = null;
let sharedKartHubGeo: THREE.BufferGeometry | null = null;
let sharedKartShadowGeo: THREE.PlaneGeometry | null = null;
const KS = 0.0092;

export function buildKart(col: number, ktIdx = 0): {
  g: THREE.Group;
  wh: THREE.Mesh[];
  fl: Array<[number, number, number]>;
} {
  if (!KART_GEO_CACHE) {
    KART_GEO_CACHE = AS.KARTM.p.map((q) => {
      const geo = makeRawGeo(q[1], 50);
      geo.userData.shared = true;
      return [q[0], geo, q[2]];
    });
  }
  if (!sharedKartHubGeo) {
    sharedKartHubGeo = new THREE.CylinderGeometry(15, 15, 50, 12);
    sharedKartHubGeo.rotateZ(Math.PI / 2);
    sharedKartHubGeo.userData.shared = true;
  }
  if (!sharedKartShadowGeo) {
    sharedKartShadowGeo = new THREE.PlaneGeometry(2.6, 3.2);
    sharedKartShadowGeo.userData.shared = true;
  }

  const o = new THREE.Group();
  const g = new THREE.Group();
  const rimCol =
    ktIdx === 3 || ktIdx === 4 || ktIdx === 8
      ? 0xffd54f
      : ktIdx === 5 || ktIdx === 7 || ktIdx === 9
        ? 0x00e5ff
        : ktIdx === 6
          ? 0xf59e0b
          : 0xcfd8dc;
  const kartBump = createBrushedMetalBumpTexture();
  const M = [
    new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: ktIdx === 6 ? 0.34 : 0.15,
      metalness: ktIdx === 3 || ktIdx >= 7 ? 0.86 : 0.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      bumpMap: kartBump,
      bumpScale: 0.008,
    }),
    new THREE.MeshStandardMaterial({
      color: 0x1e222d,
      roughness: 0.36,
      metalness: 0.68,
      bumpMap: kartBump,
      bumpScale: 0.012,
    }),
    new THREE.MeshStandardMaterial({
      color: rimCol,
      metalness: 0.92,
      roughness: 0.16,
      bumpMap: kartBump,
      bumpScale: 0.01,
    }),
    new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.72 }),
  ];
  const wh: THREE.Mesh[] = [];

  KART_GEO_CACHE.forEach((q) => {
    const m = new THREE.Mesh(q[1], M[q[0]]);
    m.castShadow = true;
    if (q[0] === 3 && q[2]) {
      m.position.set(q[2][0], q[2][1], q[2][2]);
      m.add(new THREE.Mesh(sharedKartHubGeo!, M[2]));
      wh.push(m);
    }
    g.add(m);
  });
  g.scale.setScalar(KS);
  o.add(g);

  // Per-tier 3D aerodynamic spoilers, rollbars, steering wheel, diffusers & bespoke racing chassis (0..9)
  const darkTrim = M[1];
  const rimM = M[2];
  const neonCol =
    ktIdx === 2
      ? 0x76ff03
      : ktIdx === 4
        ? 0xe040fb
        : ktIdx === 5 || ktIdx === 7 || ktIdx === 9
          ? 0x00e5ff
          : ktIdx === 6
            ? 0xfbbf24
            : ktIdx === 8
              ? 0xff5252
              : ktIdx === 1
                ? 0x38bdf8
                : col;
  const neonMat = new THREE.MeshBasicMaterial({ color: neonCol });

  // Universal Racing Upgrades: F1-style Nosecone, Steering Wheel, Rear Brake Glow Strip & Twin Exhausts
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.55), M[0]);
  nose.position.set(0, 0.28, 1.18);
  nose.rotation.x = 0.14;
  o.add(nose);

  const steerRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 16), darkTrim);
  steerRing.position.set(0, 0.66, 0.42);
  steerRing.rotation.x = 0.42;
  o.add(steerRing);

  const brakeBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.08, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xff1744 })
  );
  brakeBar.position.set(0, 0.34, -1.32);
  o.add(brakeBar);

  [-0.24, 0.24].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.36, 10), rimM);
    pipe.rotation.x = Math.PI / 2 - 0.12;
    pipe.position.set(ex, 0.38, -1.24);
    o.add(pipe);
  });

  // 1) Rear Spoiler Assembly (scales dynamically with kart tier)
  const spoiler = new THREE.Group();
  const pylonH = ktIdx >= 3 ? 0.62 : 0.46;
  [-0.44, 0.44].forEach((px) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.085, pylonH, 0.18), darkTrim);
    strut.position.set(px, 0.54 + pylonH * 0.4, -1.16);
    strut.rotation.x = 0.18;
    spoiler.add(strut);
  });
  const wingW = ktIdx >= 7 ? 2.02 : ktIdx >= 4 ? 1.88 : ktIdx >= 1 ? 1.66 : 1.44;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.09, 0.36), ktIdx >= 2 ? M[0] : darkTrim);
  wing.position.set(0, 0.78 + pylonH * 0.55, -1.24);
  wing.rotation.x = -0.14;
  spoiler.add(wing);
  [-1, 1].forEach((side) => {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.28, 0.44), ktIdx >= 2 ? neonMat : M[0]);
    endplate.position.set(side * (wingW * 0.5), 0.77 + pylonH * 0.55, -1.24);
    spoiler.add(endplate);
  });
  o.add(spoiler);

  // 2) Front Aerodynamic Splitter + LED Headlights
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.42), darkTrim);
  splitter.position.set(0, 0.19, 1.34);
  o.add(splitter);
  [-0.48, 0.48].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.095, 0.06), new THREE.MeshBasicMaterial({ color: 0xe0f7fa }));
    hl.position.set(hx, 0.38, 1.38);
    o.add(hl);
  });

  // 3) Side Aero Skirts & Neon Underglow
  if (ktIdx >= 1) {
    [-1, 1].forEach((side) => {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 1.42), ktIdx >= 2 ? neonMat : rimM);
      blade.position.set(side * 0.88, 0.26, 0.0);
      o.add(blade);
    });
  }

  // 4) Bespoke Tiered Kart Attachments (2..9)
  if (ktIdx === 2 || ktIdx === 4 || ktIdx === 7) {
    [-0.26, 0.26].forEach((nx) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.56, 12), neonMat);
      tank.rotation.x = Math.PI / 2 - 0.15;
      tank.position.set(nx, 0.64, -0.96);
      o.add(tank);
    });
  }
  if (ktIdx === 3 || ktIdx === 4 || ktIdx === 8) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.48), rimM);
    block.position.set(0, 0.64, -0.78);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.3, 12), darkTrim);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(0, 0.8, -0.72);
    o.add(block, intake);
  }
  if (ktIdx === 4) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.048, 8, 20), neonMat);
    halo.rotation.x = Math.PI / 2 - 0.25;
    halo.position.set(0, 0.98, -0.82);
    o.add(halo);
  }
  if (ktIdx === 5) {
    [-0.38, 0.38].forEach((rx) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.92, 14), M[0]);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(rx, 0.54, -1.04);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 10), neonMat);
      core.rotation.x = -Math.PI / 2;
      core.position.set(rx, 0.54, -1.56);
      o.add(pod, core);
    });
  }
  if (ktIdx === 6) {
    // باغي الصحراء: Tubular steel rollcage + roof desert LED floodlights + rear spare wheel
    const barM = new THREE.MeshStandardMaterial({ color: 0x292524, metalness: 0.72, roughness: 0.3 });
    [-0.45, 0.45].forEach((rx) => {
      const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 8), barM);
      hoop.position.set(rx, 0.86, -0.25);
      hoop.rotation.x = 0.35;
      o.add(hoop);
    });
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.96, 8), barM);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 1.24, -0.1);
    o.add(topBar);
    [-0.28, 0, 0.28].forEach((lx) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      pod.rotation.x = Math.PI / 2;
      pod.position.set(lx, 1.28, -0.02);
      o.add(pod);
    });
    const spare = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 8, 16), M[3]);
    spare.position.set(0, 0.72, -1.26);
    o.add(spare);
  }
  if (ktIdx === 7) {
    // هايبر سايبر: Swept gullwing cyber fins + canopy lightbar + front canards
    [-1, 1].forEach((side) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.86), neonMat);
      fin.position.set(side * 0.82, 0.64, -0.58);
      fin.rotation.z = -side * 0.42;
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.26), neonMat);
      canard.position.set(side * 0.72, 0.3, 1.15);
      o.add(fin, canard);
    });
  }
  if (ktIdx === 8) {
    // دراغون GT: Twin dragon fang splitter + dual gold dragon-scale side exhausts + fiery crest
    [-1, 1].forEach((side) => {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 4), rimM);
      fang.rotation.x = Math.PI / 2;
      fang.position.set(side * 0.56, 0.24, 1.56);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 5), M[0]);
      horn.rotation.x = -1.15;
      horn.rotation.z = -side * 0.25;
      horn.position.set(side * 0.42, 0.9, -0.82);
      o.add(fang, horn);
    });
  }
  if (ktIdx === 9) {
    // جيت الأيوني: Dual lateral turbine nacelles + plasma thruster rings
    [-0.95, 0.95].forEach((tx) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 1.35, 14), darkTrim);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(tx, 0.52, -0.35);
      const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.036, 8, 16), neonMat);
      intakeRing.position.set(tx, 0.52, 0.34);
      const exhaustRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 8, 16), neonMat);
      exhaustRing.position.set(tx, 0.52, -1.04);
      o.add(pod, intakeRing, exhaustRing);
    });
  }

  const stx = createContactShadowTexture();
  const sh = new THREE.Mesh(
    sharedKartShadowGeo,
    new THREE.MeshBasicMaterial({ map: stx, transparent: true, opacity: 0.85, depthWrite: false })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.025;
  o.add(sh);

  return {
    g: o,
    wh,
    fl: AS.KARTM.fl.map((f) => [f[0] * KS, f[1] * KS, f[2] * KS]),
  };
}

export interface MapColliderBox {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  h: number;
}

export interface MapCollisionData {
  col: MapColliderBox[];
  bd: { x0: number; x1: number; z0: number; z1: number };
}

let cachedMapGeos: Array<{ g: THREE.BufferGeometry; m: number }> | null = null;
let cachedMapTexs: THREE.Texture[] | null = null;
let cachedMapCol: MapCollisionData | null = null;

export function getMapGeos(): Array<{ g: THREE.BufferGeometry; m: number }> {
  if (cachedMapGeos) return cachedMapGeos;
  cachedMapGeos = MAPD.g.map((q) => {
    const p = new Int16Array(b64u(q.p).buffer);
    const u = new Uint16Array(b64u(q.u).buffer);
    const i = new Uint16Array(b64u(q.i).buffer);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / 1024), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(u, (v) => v / 65535), 2));
    g.setIndex(new THREE.BufferAttribute(i, 1));
    g.computeVertexNormals();
    g.userData.shared = true;
    return { g, m: q.m };
  });
  return cachedMapGeos;
}

export function getMapTextures(): THREE.Texture[] {
  if (cachedMapTexs) return cachedMapTexs;
  cachedMapTexs = MAPD.tx.map((u) => {
    const im = new Image();
    const t = new THREE.Texture(im);
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.userData.shared = true;
    im.onload = () => {
      t.needsUpdate = true;
    };
    im.src = u;
    return t;
  });
  return cachedMapTexs;
}

export function getMapCollision(): MapCollisionData {
  if (cachedMapCol) return cachedMapCol;
  const cells = new Map<string, number>();
  const S = 0.5;
  let x0 = 1e9;
  let x1 = -1e9;
  let z0 = 1e9;
  let z1 = -1e9;

  getMapGeos().forEach((q) => {
    if (q.m === 1) return;
    const P = q.g.attributes.position.array as Float32Array;
    const I = q.g.index!.array as Uint16Array;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3;
      const b = I[i + 1] * 3;
      const c = I[i + 2] * 3;
      const ymn = Math.min(P[a + 1], P[b + 1], P[c + 1]);
      const ymx = Math.max(P[a + 1], P[b + 1], P[c + 1]);
      if (ymn < 3) {
        [a, b, c].forEach((v) => {
          x0 = Math.min(x0, P[v]);
          x1 = Math.max(x1, P[v]);
          z0 = Math.min(z0, P[v + 2]);
          z1 = Math.max(z1, P[v + 2]);
        });
      }
      if (ymn > 1.6 || ymx < 0.3) continue;
      const ux = P[b] - P[a];
      const uy = P[b + 1] - P[a + 1];
      const uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a];
      const vy = P[c + 1] - P[a + 1];
      const vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      if (Math.abs(ny) / nl > 0.55) continue;
      [
        [a, b],
        [b, c],
        [c, a],
      ].forEach(([u, v]) => {
        const dx = P[v] - P[u];
        const dz = P[v + 2] - P[u + 2];
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
        for (let k = 0; k <= n; k++) {
          const x = P[u] + (dx * k) / n;
          const z = P[u + 2] + (dz * k) / n;
          const key = `${Math.floor(x / S)},${Math.floor(z / S)}`;
          cells.set(key, Math.max(cells.get(key) || 0, Math.min(ymx, 3)));
        }
      });
    }
  });

  const arr = [...cells]
    .map(([k, h]) => {
      const parts = k.split(',');
      return { i: Number(parts[0]), j: Number(parts[1]), h };
    })
    .sort((p, q) => p.j - q.j || p.i - q.i);

  const col: Array<{ j: number; i0: number; i1: number; h: number }> = [];
  arr.forEach((c) => {
    const l = col[col.length - 1];
    if (l && l.j === c.j && l.i1 === c.i - 1) {
      l.i1 = c.i;
      l.h = Math.max(l.h, c.h);
    } else {
      col.push({ j: c.j, i0: c.i, i1: c.i, h: c.h });
    }
  });

  const cl = (v: number) => Math.max(-45, Math.min(45, v));
  cachedMapCol = {
    col: col.map((r) => ({
      x0: r.i0 * S,
      x1: (r.i1 + 1) * S,
      z0: r.j * S,
      z1: (r.j + 1) * S,
      h: Math.max(r.h, 1.9),
    })),
    bd: { x0: cl(x0) + 0.5, x1: cl(x1) - 0.5, z0: cl(z0) + 0.5, z1: cl(z1) - 0.5 },
  };
  return cachedMapCol;
}
