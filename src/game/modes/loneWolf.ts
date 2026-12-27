import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sfx } from '../audio';
import {
  buildBean,
  buildGun,
  GKEY,
  GUN_LEN,
  GUN_SCALE,
  poseCelebrationBean,
  poseKnockedBean,
  poseShooterBean,
} from '../meshes';
import {
  chooseBotTacticalAction,
  clamp,
  DEFAULT_CONTROLLER_CFG,
  EMOTES,
  SKINS,
  WEAPON_SKINS,
  wrapAngle,
} from '../rules';
import {
  computeKillstreakBonus,
  findNextNavTarget,
  resolveJumpPadHit,
  sampleWalkableGroundY,
  SHOOTER_ARENA_HALF,
  SHOOTER_JUMP_PADS,
  SHOOTER_WAYPOINTS,
  SpatialColliderGrid,
  type ArenaColliderBox,
  type ArenaSlopeSurface,
} from '../shooterArena';
import {
  buildKasbahSkyAndLighting,
  buildProceduralKasbahProps,
  tryLoadKasbahGlb,
  type KasbahMapLoadResult,
} from '../shooterMapLoader';
import { createDesertSandBumpTexture, makeCanvasTexture } from '../textures';
import {
  applySafeZoneDamage,
  canReviveTeammate,
  computeSafeZoneRadius,
  createInitialClashMatch,
  CS_ARMOR_COST,
  CS_BLEED_DPS,
  CS_BUY_DURATION,
  CS_COMBAT_DURATION,
  CS_KILL_REWARD,
  CS_MEDKIT_COST,
  CS_REVIVE_DURATION,
  CS_REVIVE_HP,
  CS_SHOP_WEAPONS,
  CS_SPAWN_BARRIER_Z,
  CS_WIN_ROUNDS,
  purchaseClashItem,
  resolveClashRoundEnd,
  type ClashTeam,
} from '../clashSquad';
import { type ClashShopHudItem, type ModeBuilderContext, type ModeController } from './types';

type BotArchetype = 'rusher' | 'kiter' | 'flanker';

interface ClashBot {
  id: number;
  team: ClashTeam;
  g: THREE.Group;
  weaponRig: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  archetype: BotArchetype;
  wepIdx: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  knocked: boolean;
  bleedHp: number;
  reviveTargetId: number | null;
  reviveProgress: number;
  fc: number;
  t: number;
  koTimer: number;
  tx: number;
  tz: number;
  wsd: number;
  nm: string;
  v: number;
  yaw: number;
  telegraph: number;
  recoil: number;
  hurtAge: number;
  kills: number;
  deaths?: number;
  dmg?: number;
  dustCd: number;
  stuckT: number;
  hopCd: number;
  svx: number;
  svz: number;
  burstLeft: number;
  burstCd: number;
}

export const FPS_WEAPONS = [
  { n: 'G18-S', role: 'مسدس تكتيكي', ic: 'ar', d: 19, r: 0.14, s: 0.011, p: 1, mag: 24, rl: 1.15, rc: 0.009, zm: 28, sf: 0, splash: 0 },
  { n: 'MP5', role: 'رشاش سريع', ic: 'ar', d: 13, r: 0.068, s: 0.021, p: 1, mag: 36, rl: 1.15, rc: 0.008, zm: 22, sf: 0, splash: 0 },
  { n: 'M1014', role: 'شوتقن قريب', ic: 'sg', d: 15, r: 0.7, s: 0.056, p: 7, mag: 6, rl: 1.65, rc: 0.042, zm: 12, sf: 1, splash: 0 },
  { n: 'AWM', role: 'قناص دقيق', ic: 'sn', d: 108, r: 1.02, s: 0, p: 1, mag: 5, rl: 1.85, rc: 0.062, zm: 56, sf: 2, splash: 0 },
  { n: 'SCAR-L', role: 'هجومي متوازن', ic: 'ar', d: 27, r: 0.19, s: 0.008, p: 1, mag: 28, rl: 1.3, rc: 0.012, zm: 34, sf: 0, splash: 0 },
  { n: 'PLASMA-X', role: 'بلازما متفجر', ic: 'ar', d: 44, r: 0.38, s: 0.004, p: 1, mag: 12, rl: 1.5, rc: 0.019, zm: 24, sf: 2, splash: 3.4 },
] as const;

let cachedSandTex: THREE.CanvasTexture | null = null;
let cachedAdobeWallTex: THREE.CanvasTexture | null = null;
let cachedCrateTex: THREE.CanvasTexture | null = null;
let cachedCargoTealTex: THREE.CanvasTexture | null = null;
let cachedCargoRedTex: THREE.CanvasTexture | null = null;
let cachedSiloTex: THREE.CanvasTexture | null = null;
let cachedCamoTex: THREE.CanvasTexture | null = null;
let cachedBarrelTex: THREE.CanvasTexture | null = null;
let cachedMedTex: THREE.CanvasTexture | null = null;
let cachedArmorTex: THREE.CanvasTexture | null = null;

function getSandTex(): THREE.CanvasTexture {
  if (!cachedSandTex) {
    cachedSandTex = makeCanvasTexture(
      512,
      (ctx, w) => {
        ctx.fillStyle = '#ba8b58';
        ctx.fillRect(0, 0, w, w);
        // Sweeping courtyard vehicle tracks & sand ruts
        ctx.strokeStyle = 'rgba(148, 106, 62, 0.22)';
        ctx.lineWidth = 10;
        for (let r = 40; r < w; r += 78) {
          ctx.beginPath();
          ctx.arc(w * 0.5, w * 0.5, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let y = 18; y < w; y += 28) {
          ctx.strokeStyle = 'rgba(255, 232, 192, 0.14)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= w; x += 64) {
            ctx.lineTo(x, y + Math.sin(x * 0.035 + y) * 5);
          }
          ctx.stroke();
        }
        for (let i = 0; i < 2400; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(116, 78, 42, 0.22)' : 'rgba(246, 224, 188, 0.16)';
          ctx.fillRect(Math.random() * w, Math.random() * w, 3 + Math.random() * 6, 2 + Math.random() * 3);
        }
      },
      [14, 14]
    );
    cachedSandTex.userData.shared = true;
  }
  return cachedSandTex;
}

function getAdobeWallTex(): THREE.CanvasTexture {
  if (!cachedAdobeWallTex) {
    cachedAdobeWallTex = makeCanvasTexture(
      512,
      (ctx, w) => {
        ctx.fillStyle = '#cf9e6e';
        ctx.fillRect(0, 0, w, w);
        for (let r = 0; r < 10; r++) {
          const y = r * 48 + 10;
          const off = (r % 2) * 56;
          for (let c = 0; c < 4; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#be8957' : '#c79361';
            ctx.fillRect((off + c * 128 + 14) % w, y, 86, 26);
          }
        }
        // Sun-baked weather patina along lower base
        const grad = ctx.createLinearGradient(0, w * 0.65, 0, w);
        grad.addColorStop(0, 'rgba(92, 58, 30, 0)');
        grad.addColorStop(1, 'rgba(84, 52, 26, 0.34)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, w * 0.65, w, w * 0.35);
      },
      [4, 2]
    );
    cachedAdobeWallTex.userData.shared = true;
  }
  return cachedAdobeWallTex;
}

function getCrateTex(): THREE.CanvasTexture {
  if (!cachedCrateTex) {
    cachedCrateTex = makeCanvasTexture(
      512,
      (ctx, w) => {
        ctx.fillStyle = '#9b734e';
        ctx.fillRect(0, 0, w, w);
        ctx.fillStyle = 'rgba(54, 34, 20, 0.28)';
        for (let y = 56; y < w; y += 56) ctx.fillRect(0, y, w, 5);
        ctx.strokeStyle = '#62442c';
        ctx.lineWidth = 36;
        ctx.strokeRect(18, 18, w - 36, w - 36);
        ctx.beginPath();
        ctx.moveTo(36, 36);
        ctx.lineTo(w - 36, w - 36);
        ctx.moveTo(w - 36, 36);
        ctx.lineTo(36, w - 36);
        ctx.stroke();
      },
      [1, 1]
    );
    cachedCrateTex.userData.shared = true;
  }
  return cachedCrateTex;
}

function makeCorrugatedCargoTex(baseHex: string, darkHex: string): THREE.CanvasTexture {
  const tex = makeCanvasTexture(
    256,
    (ctx, w) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, w);
      for (let x = 6; x < w; x += 20) {
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x, 14, 7, w - 28);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x + 9, 14, 7, w - 28);
      }
      ctx.strokeStyle = darkHex;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, w - 14);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(w * 0.72, 26, 46, 16);
    },
    [2, 1]
  );
  tex.userData.shared = true;
  return tex;
}

function getCargoTealTex(): THREE.CanvasTexture {
  if (!cachedCargoTealTex) {
    cachedCargoTealTex = makeCorrugatedCargoTex('#2c6b74', '#163f46');
  }
  return cachedCargoTealTex;
}

function getCargoRedTex(): THREE.CanvasTexture {
  if (!cachedCargoRedTex) {
    cachedCargoRedTex = makeCorrugatedCargoTex('#8b322b', '#4d1915');
  }
  return cachedCargoRedTex;
}

function getSiloTex(): THREE.CanvasTexture {
  if (!cachedSiloTex) {
    cachedSiloTex = makeCanvasTexture(
      512,
      (ctx, w) => {
        ctx.fillStyle = '#aeb5bc';
        ctx.fillRect(0, 0, w, w);
        // Horizontal welded steel bands
        for (let y = 0; y < w; y += 84) {
          ctx.fillStyle = 'rgba(55, 65, 81, 0.35)';
          ctx.fillRect(0, y, w, 6);
        }
        // Rusted patina bands & drips matching industrial desert silos
        const rustPositions = [42, 118, 210, 315, 420];
        rustPositions.forEach((rx, idx) => {
          const grad = ctx.createLinearGradient(0, idx * 45, 0, idx * 45 + 190);
          grad.addColorStop(0, 'rgba(138, 66, 34, 0.72)');
          grad.addColorStop(1, 'rgba(138, 66, 34, 0.05)');
          ctx.fillStyle = grad;
          ctx.fillRect(rx, (idx * 70) % (w - 140), 34 + (idx % 3) * 18, 180);
        });
      },
      [2, 1]
    );
    cachedSiloTex.userData.shared = true;
  }
  return cachedSiloTex;
}

function getCamoTex(): THREE.CanvasTexture {
  if (!cachedCamoTex) {
    cachedCamoTex = makeCanvasTexture(
      256,
      (ctx, w) => {
        ctx.fillStyle = '#5c6652';
        ctx.fillRect(0, 0, w, w);
        const blotches = [
          { col: '#3b4234', n: 34, s: 44 },
          { col: '#847b5c', n: 28, s: 38 },
          { col: '#242920', n: 20, s: 26 },
        ];
        blotches.forEach((b, bi) => {
          ctx.fillStyle = b.col;
          for (let i = 0; i < b.n; i++) {
            const x = ((i * 73 + bi * 41) % 240);
            const y = ((i * 119 + bi * 29) % 240);
            ctx.beginPath();
            ctx.ellipse(x, y, b.s * 0.65, b.s * 0.42, (i * 0.8) % Math.PI, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      },
      [2, 2]
    );
    cachedCamoTex.userData.shared = true;
  }
  return cachedCamoTex;
}

function getBarrelTex(): THREE.CanvasTexture {
  if (!cachedBarrelTex) {
    cachedBarrelTex = makeCanvasTexture(
      256,
      (ctx, w) => {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, w, w);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, w * 0.36, w, w * 0.28);
        [64, 192].forEach((cx) => {
          ctx.save();
          ctx.translate(cx, w * 0.5);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#f97316';
          ctx.fillRect(-20, -20, 40, 40);
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 4;
          ctx.strokeRect(-20, -20, 40, 40);
          ctx.restore();
        });
      },
      [1, 1]
    );
    cachedBarrelTex.userData.shared = true;
  }
  return cachedBarrelTex;
}

function getMedTex(): THREE.CanvasTexture {
  if (!cachedMedTex) {
    cachedMedTex = makeCanvasTexture(
      64,
      (x, s) => {
        x.fillStyle = '#fff';
        x.fillRect(0, 0, s, s);
        x.fillStyle = '#00c853';
        x.fillRect(s * 0.4, s * 0.12, s * 0.2, s * 0.76);
        x.fillRect(s * 0.12, s * 0.4, s * 0.76, s * 0.2);
      },
      [1, 1]
    );
    cachedMedTex.userData.shared = true;
  }
  return cachedMedTex;
}

function getArmorTex(): THREE.CanvasTexture {
  if (!cachedArmorTex) {
    cachedArmorTex = makeCanvasTexture(
      64,
      (x, s) => {
        x.fillStyle = '#0f172a';
        x.fillRect(0, 0, s, s);
        x.fillStyle = '#38bdf8';
        x.beginPath();
        x.moveTo(s * 0.5, s * 0.14);
        x.lineTo(s * 0.82, s * 0.3);
        x.lineTo(s * 0.72, s * 0.74);
        x.lineTo(s * 0.5, s * 0.88);
        x.lineTo(s * 0.28, s * 0.74);
        x.lineTo(s * 0.18, s * 0.3);
        x.closePath();
        x.fill();
      },
      [1, 1]
    );
    cachedArmorTex.userData.shared = true;
  }
  return cachedArmorTex;
}

export function buildLoneWolfMode(ctx: ModeBuilderContext): ModeController {
  const { scene, camera, particles, tracers, input, callbacks, minimapCanvas, getMinimapCanvas, getBigMapCanvas, mkMesh, triggerHaptic } = ctx;
  camera.fov = 75;
  camera.rotation.order = 'YXZ';
  camera.updateProjectionMatrix();
  scene.add(camera);

  const COL: ArenaColliderBox[] = [];
  const SLOPES: ArenaSlopeSurface[] = [];
  const COVER_POINTS: Array<[number, number]> = [];

  // Sunlit Moroccan desert sky dome + warm atmospheric haze (replaces night stars)
  const kasbahSky = buildKasbahSkyAndLighting(scene);
  const kasbahAbort = new AbortController();
  let kasbahGlbLoaded: KasbahMapLoadResult | null = null;
  let kasbahMapSource: 'glb' | 'procedural' = 'procedural';

  // Shared Materials for Static Desert Compound Batching
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getSandTex(),
    bumpMap: createDesertSandBumpTexture([14, 14]),
    bumpScale: 0.09,
    roughness: 0.94,
    envMapIntensity: 0.16,
  });
  const adobeMat = new THREE.MeshStandardMaterial({ map: getAdobeWallTex(), roughness: 0.88 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0xb7885a, roughness: 0.86 });
  const roofTerracotta = new THREE.MeshStandardMaterial({ color: 0xa47449, roughness: 0.86 });
  const darkWindowMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.45, metalness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x563925, roughness: 0.88 });
  const tentCanopyMat = new THREE.MeshStandardMaterial({ color: 0xa8926e, roughness: 0.88, side: THREE.DoubleSide });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x9b8662, roughness: 0.95 });
  const ammoOliveMat = new THREE.MeshStandardMaterial({ color: 0x4b5c3b, roughness: 0.78 });
  const crateMat = new THREE.MeshStandardMaterial({ map: getCrateTex(), roughness: 0.86 });
  const cargoTealMat = new THREE.MeshStandardMaterial({ map: getCargoTealTex(), roughness: 0.52, metalness: 0.35 });
  const cargoRedMat = new THREE.MeshStandardMaterial({ map: getCargoRedTex(), roughness: 0.52, metalness: 0.35 });
  const siloMat = new THREE.MeshStandardMaterial({ map: getSiloTex(), roughness: 0.48, metalness: 0.58 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.38, metalness: 0.72 });
  const blueDrumMat = new THREE.MeshStandardMaterial({ color: 0x235a8c, roughness: 0.42, metalness: 0.45 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xa6937c, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c7c3e, roughness: 0.82 });

  // Geometry Buckets per Material so the 96x96m Desert Compound merges into ~15 draw calls!
  const batchBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const batchAdd = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) {
      const cnt = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    let arr = batchBuckets.get(mat);
    if (!arr) {
      arr = [];
      batchBuckets.set(mat, arr);
    }
    arr.push(g);
    geo.dispose();
  };

  // Ground Desert Arena (104x104m playable compound + infinite horizon apron)
  const ground = mkMesh(new THREE.BoxGeometry(104, 1, 104), sandMat, 0, -0.5, 0);
  ground.castShadow = false;
  const outerGround = mkMesh(
    new THREE.RingGeometry(52, 230, 32),
    new THREE.MeshStandardMaterial({ color: 0xc29763, roughness: 0.96 }),
    0,
    -0.08,
    0
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.castShadow = false;

  // Scattered Flat Desert Stones & Debris (InstancedMesh, zero collision snagging)
  {
    const pebbleGeo = new THREE.DodecahedronGeometry(0.24, 0);
    pebbleGeo.scale(1.4, 0.35, 1.1);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x8f7458, roughness: 0.94 });
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 96);
    const pDum = new THREE.Object3D();
    for (let i = 0; i < 96; i++) {
      const ang = i * 2.39996;
      const rad = 5 + ((i * 7.3) % 41);
      pDum.position.set(Math.cos(ang) * rad, 0.03, Math.sin(ang) * rad);
      pDum.rotation.set(0, (i * 1.1) % Math.PI, 0);
      pDum.scale.set(0.6 + (i % 5) * 0.25, 0.8, 0.7 + (i % 3) * 0.3);
      pDum.updateMatrix();
      pebbleInst.setMatrixAt(i, pDum.matrix);
    }
    pebbleInst.instanceMatrix.needsUpdate = true;
    pebbleInst.receiveShadow = true;
    scene.add(pebbleInst);
  }

  const addSolidBox = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    baseY = 0
  ) => {
    batchAdd(mat, new THREE.BoxGeometry(w, h, d), cx, baseY + h / 2, cz);
    COL.push({ x: cx, y: baseY + h / 2, z: cz, hw: w / 2, hh: h / 2, hd: d / 2 });
  };

  // Perimeter Desert Compound Walls (98x98m)
  [
    { x: 0, z: -49.2, w: 100, d: 2.2 },
    { x: 0, z: 49.2, w: 100, d: 2.2 },
    { x: -49.2, z: 0, w: 2.2, d: 100 },
    { x: 49.2, z: 0, w: 2.2, d: 100 },
  ].forEach((wall) => {
    addSolidBox(wall.x, wall.z, wall.w, 6.8, wall.d, adobeMat);
    batchAdd(parapetMat, new THREE.BoxGeometry(wall.w + 0.3, 0.55, wall.d + 0.3), wall.x, 7.0, wall.z);
  });

  // Flat-Roofed Desert Adobe Perimeter Buildings (matches reference compound skyline!)
  const addDesertBuilding = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    facing: 'east' | 'west' | 'south' | 'north',
    withSecondTier = false
  ) => {
    addSolidBox(cx, cz, w, h, d, adobeMat);
    batchAdd(parapetMat, new THREE.BoxGeometry(w + 0.32, 0.58, d + 0.32), cx, h + 0.25, cz);
    batchAdd(roofTerracotta, new THREE.BoxGeometry(w - 0.4, 0.22, d - 0.4), cx, h + 0.56, cz);
    if (withSecondTier) {
      batchAdd(adobeMat, new THREE.BoxGeometry(w * 0.55, 2.8, d * 0.58), cx - w * 0.12, h + 1.9, cz);
      batchAdd(parapetMat, new THREE.BoxGeometry(w * 0.55 + 0.25, 0.42, d * 0.58 + 0.25), cx - w * 0.12, h + 3.4, cz);
      batchAdd(steelMat, new THREE.BoxGeometry(1.1, 0.75, 0.85), cx + w * 0.24, h + 0.9, cz);
    }
    const winStep = Math.max(3.4, (facing === 'east' || facing === 'west' ? d : w) / 3.2);
    for (let k = -1; k <= 1; k++) {
      if (facing === 'east' || facing === 'west') {
        const s = facing === 'east' ? 1 : -1;
        batchAdd(darkWindowMat, new THREE.BoxGeometry(0.18, 1.4, 1.35), cx + s * (w / 2 + 0.04), h - 1.9, cz + k * winStep);
      } else {
        const s = facing === 'south' ? 1 : -1;
        batchAdd(darkWindowMat, new THREE.BoxGeometry(1.35, 1.4, 0.18), cx + k * winStep, h - 1.9, cz + s * (d / 2 + 0.04));
      }
    }
  };

  // North Compound Backdrop & Elevated Tactical Catwalk
  addDesertBuilding(-26, -42, 16, 7.6, 8.2, 'south', true);
  addDesertBuilding(0, -43, 18, 9.0, 8.0, 'south', true);
  addDesertBuilding(26, -42, 16, 7.4, 8.2, 'south', false);
  // South Compound Buildings behind Blue spawn
  addDesertBuilding(-24, 42.5, 14, 7.2, 7.8, 'north', false);
  addDesertBuilding(24, 42.5, 14, 7.2, 7.8, 'north', true);
  // West & East Compound Buildings
  addDesertBuilding(-42.5, -18, 8.5, 6.8, 14, 'east', true);
  addDesertBuilding(-42.5, 18, 8.5, 6.5, 14, 'east', false);
  addDesertBuilding(42.5, -18, 8.5, 7.2, 14, 'west', false);
  addDesertBuilding(42.5, 18, 8.5, 6.8, 14, 'west', true);

  // Elevated North Tactical Walkway (accessible via side ramps & jump pads)
  batchAdd(stoneMat, new THREE.BoxGeometry(18, 0.55, 4.6), 0, 2.05, -33.5);
  batchAdd(steelMat, new THREE.BoxGeometry(0.45, 2.0, 0.45), -7.5, 1.0, -32.0);
  batchAdd(steelMat, new THREE.BoxGeometry(0.45, 2.0, 0.45), 7.5, 1.0, -32.0);
  batchAdd(stoneMat, new THREE.BoxGeometry(6.0, 0.4, 4.6), -11.5, 1.05, -33.5, 0, 0, 0.36);
  batchAdd(stoneMat, new THREE.BoxGeometry(6.0, 0.4, 4.6), 11.5, 1.05, -33.5, 0, 0, -0.36);

  // CENTERPIECE (0, 0): Military Desert Canopy Tent + Stacked Sandbag Bunker + Olive Ammo Crates (matches image!)
  [
    [-4.1, -3.5],
    [4.1, -3.5],
    [-4.1, 3.5],
    [4.1, 3.5],
  ].forEach(([px, pz]) => {
    batchAdd(steelMat, new THREE.CylinderGeometry(0.11, 0.13, 5.2, 8), px, 2.6, pz);
  });
  batchAdd(tentCanopyMat, new THREE.ConeGeometry(6.4, 1.65, 4), 0, 5.85, 0, 0, Math.PI / 4, 0);
  // Sandbag Bunker Ring (multi-row stacked cylindrical sandbags facing North & South)
  for (let row = 0; row < 3; row++) {
    for (let sx = -3.0; sx <= 3.0; sx += 1.2) {
      batchAdd(sandbagMat, new THREE.CylinderGeometry(0.32, 0.34, 1.15, 8), sx + (row % 2) * 0.25, 0.28 + row * 0.46, 2.35, 0, 0, Math.PI / 2);
      batchAdd(sandbagMat, new THREE.CylinderGeometry(0.32, 0.34, 1.15, 8), sx + (row % 2) * 0.25, 0.28 + row * 0.46, -2.35, 0, 0, Math.PI / 2);
    }
  }
  COL.push({ x: 0, y: 0.78, z: 2.35, hw: 3.6, hh: 0.78, hd: 0.65 });
  COL.push({ x: 0, y: 0.78, z: -2.35, hw: 3.6, hh: 0.78, hd: 0.65 });
  // Olive Green Military Ammo Boxes inside & flanking sandbag bunker
  addSolidBox(-1.4, 0, 1.5, 1.15, 1.1, ammoOliveMat);
  addSolidBox(1.5, 0, 1.4, 1.05, 1.2, ammoOliveMat);
  COVER_POINTS.push([0, 4.1], [0, -4.1], [-5.2, 0], [5.2, 0]);

  // WEST SECTOR: Corrugated Red & Teal Shipping Containers (matches left side of screenshot!)
  addSolidBox(-27.5, 2.5, 3.6, 3.2, 9.6, cargoRedMat);
  addSolidBox(-25.8, -11.5, 9.2, 3.2, 3.4, cargoTealMat);
  addSolidBox(-26.0, 14.5, 8.8, 3.1, 3.4, cargoTealMat);
  addSolidBox(-35.5, -1.5, 3.4, 3.1, 8.2, cargoTealMat);
  COVER_POINTS.push([-23.5, 2.5], [-31.5, 2.5], [-25.8, -7.8], [-26.0, 10.8]);

  // EAST SECTOR: Twin Rusted Industrial Fuel Silos + Connecting Manifold Pipes + Oil Drums (matches right side!)
  const silos: Array<[number, number]> = [
    [27.5, -5.2],
    [27.5, 5.2],
  ];
  silos.forEach(([sx, sz]) => {
    batchAdd(siloMat, new THREE.CylinderGeometry(3.35, 3.35, 8.6, 20), sx, 4.3, sz);
    batchAdd(steelMat, new THREE.CylinderGeometry(3.46, 3.46, 0.35, 20), sx, 8.5, sz);
    batchAdd(parapetMat, new THREE.CylinderGeometry(2.6, 3.35, 0.7, 20), sx, 8.9, sz);
    COL.push({ x: sx, y: 4.3, z: sz, hw: 3.4, hh: 4.3, hd: 3.4 });
    COVER_POINTS.push([sx - 4.8, sz], [sx + 4.8, sz]);
  });
  // Connecting Overhead & Lateral Steel Fuel Pipes
  batchAdd(steelMat, new THREE.CylinderGeometry(0.32, 0.32, 10.4, 10), 27.5, 6.4, 0, Math.PI / 2, 0, 0);
  batchAdd(steelMat, new THREE.CylinderGeometry(0.28, 0.28, 3.4, 10), 24.0, 3.1, -5.2, 0, 0, Math.PI / 2);
  batchAdd(steelMat, new THREE.CylinderGeometry(0.28, 0.28, 2.8, 10), 22.4, 1.7, -5.2);
  // Decorative Fuel Drum Clusters near Silos
  batchAdd(blueDrumMat, new THREE.CylinderGeometry(0.44, 0.44, 1.18, 12), 21.8, 0.59, 4.5);
  batchAdd(blueDrumMat, new THREE.CylinderGeometry(0.44, 0.44, 1.18, 12), 22.9, 0.59, 5.1);

  // Mid-Arena Tactical Wooden Crates & Sandstone Bunkers (spread naturally across 96x96m courtyard)
  const crateLayouts: Array<[number, number, number, number, number]> = [
    [-11.5, -9.0, 2.6, 1.85, 2.6],
    [11.5, 9.0, 2.6, 1.85, 2.6],
    [-12.0, 10.5, 2.8, 1.9, 2.1],
    [12.0, -10.5, 2.8, 1.9, 2.1],
    [0, 16.5, 4.2, 1.65, 1.8],
    [0, -16.5, 4.2, 1.65, 1.8],
    [-16.2, 0, 2.0, 2.3, 3.8],
    [16.2, 0, 2.0, 2.3, 3.8],
    [-16.5, 27.5, 3.2, 1.8, 2.2],
    [16.5, 27.5, 3.2, 1.8, 2.2],
    [-16.5, -27.5, 3.2, 1.8, 2.2],
    [16.5, -27.5, 3.2, 1.8, 2.2],
    [-31.0, 26.5, 2.8, 2.1, 2.8],
    [31.0, -26.5, 2.8, 2.1, 2.8],
  ];
  crateLayouts.forEach(([x, z, w, h, d]) => {
    addSolidBox(x, z, w, h, d, crateMat);
    COVER_POINTS.push([x - (w / 2 + 1.25), z], [x + (w / 2 + 1.25), z], [x, z - (d / 2 + 1.25)], [x, z + (d / 2 + 1.25)]);
  });

  // Desert Palm Trees around Compound Plaza
  [
    [-14.5, -34],
    [14.5, -34],
    [-34, 33],
    [34, 33],
    [-34, -33],
    [34, -33],
  ].forEach(([px, pz]) => {
    for (let s = 0; s < 5; s++) {
      batchAdd(woodMat, new THREE.CylinderGeometry(0.24 - s * 0.025, 0.3 - s * 0.025, 1.25, 6), px + s * 0.14, 0.6 + s * 1.15, pz, 0, 0, -0.09);
    }
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      batchAdd(
        leafMat,
        new THREE.ConeGeometry(0.7, 2.65, 4),
        px + 0.52 + Math.cos(ang) * 1.05,
        5.9,
        pz + Math.sin(ang) * 1.05,
        0,
        -ang,
        -Math.PI / 2.6
      );
    }
    COL.push({ x: px, y: 2.8, z: pz, hw: 0.55, hh: 2.8, hd: 0.55 });
  });

  // Finalize Merged Static Arena Meshes (~15 draw calls total!)
  batchBuckets.forEach((geos, mat) => {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = mat !== sandMat;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  // 4 Neon Jump Pads Launching Players Across Elevated Zones
  const jumpPadRings: THREE.Mesh[] = [];
  const padBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.22 });
  const padGlowMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.88 });
  SHOOTER_JUMP_PADS.forEach((jp) => {
    const base = mkMesh(new THREE.CylinderGeometry(jp.radius, jp.radius + 0.18, 0.24, 18), padBaseMat, jp.x, 0.12, jp.z);
    base.castShadow = false;
    const ring = mkMesh(new THREE.TorusGeometry(jp.radius * 0.78, 0.09, 8, 22), padGlowMat, jp.x, 0.26, jp.z);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = false;
    jumpPadRings.push(ring);
  });

  // Warm Golden Courtyard Fill Lights
  [
    [-22, 11, -22],
    [22, 11, 22],
    [0, 9, 0],
  ].forEach(([lx, ly, lz]) => {
    const l = new THREE.PointLight(0xffdfb0, 0.36, 72);
    l.position.set(lx, ly, lz);
    scene.add(l);
  });

  // Moroccan Kasbah procedural towers, arched team gateways, palm courtyard & walkable flank ramps
  const kasbahProps = buildProceduralKasbahProps(scene, SHOOTER_ARENA_HALF);
  kasbahProps.colliders.forEach((c) => COL.push(c));
  kasbahProps.slopes.forEach((s) => SLOPES.push(s));

  // Spatial Grid for O(1) wall slide + bullet raycast (rebuilt seamlessly if GLB map arrives)
  let grid = new SpatialColliderGrid(COL, 4.5);

  tryLoadKasbahGlb(
    scene,
    (res) => {
      if (kasbahAbort.signal.aborted) {
        res.dispose();
        return;
      }
      kasbahGlbLoaded = res;
      kasbahMapSource = 'glb';
      // Hide procedural props if GLB map supplies its own geometry
      kasbahProps.group.visible = false;
      if (res.colliders.length > 0) {
        res.colliders.forEach((c) => COL.push(c));
        res.slopes.forEach((s) => SLOPES.push(s));
        grid = new SpatialColliderGrid(COL, 4.5);
      }
    },
    kasbahAbort.signal
  );

  const getFloorY = (x: number, z: number, curY = 4): number => {
    let base = 0;
    if (z >= -35.8 && z <= -31.2) {
      if (Math.abs(x) <= 9.0) base = 2.3;
      else if (x < -9.0 && x >= -14.5) base = clamp((14.5 + x) / 5.5, 0, 1) * 2.3;
      else if (x > 9.0 && x <= 14.5) base = clamp((14.5 - x) / 5.5, 0, 1) * 2.3;
    }
    const sampled = sampleWalkableGroundY(x, z, curY, COL, SLOPES, 0.62);
    return Math.max(base, sampled);
  };

  const inC = (x: number, z: number, r: number) =>
    COL.some((c) => Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r);

  const validCoverPoints = COVER_POINTS.filter(
    ([cx, cz]) => !inC(cx, cz, 0.7) && Math.abs(cx) < SHOOTER_ARENA_HALF - 2.5 && Math.abs(cz) < SHOOTER_ARENA_HALF - 2.5
  );

  const pushB = (o: { x: number; y: number; z: number }, r: number) => {
    grid.pushCircleOut(o, r, SHOOTER_ARENA_HALF);
  };

  const _tmpNrm = { x: 0, y: 1, z: 0 };
  const wallT = (o: THREE.Vector3, d: THREE.Vector3, mt: number, outNrm?: THREE.Vector3): number => {
    const t = grid.raycastBoxes(o.x, o.y, o.z, d.x, d.y, d.z, mt, _tmpNrm);
    if (outNrm) outNrm.set(_tmpNrm.x, _tmpNrm.y, _tmpNrm.z);
    return t;
  };

  const raySph = (o: THREE.Vector3, d: THREE.Vector3, cx: number, cy: number, cz: number, r: number) => {
    const ox = cx - o.x;
    const oy = cy - o.y;
    const oz = cz - o.z;
    const tc = ox * d.x + oy * d.y + oz * d.z;
    if (tc < 0) return 1e9;
    const d2 = ox * ox + oy * oy + oz * oz - tc * tc;
    return d2 > r * r ? 1e9 : tc - Math.sqrt(r * r - d2);
  };

  const am = FPS_WEAPONS.map((q) => q.mag);
  const ownedWeapons = new Set<number>([0]);
  let clash = createInitialClashMatch();
  let buyTimeLeft = CS_BUY_DURATION;
  let combatTimeLeft = CS_COMBAT_DURATION;
  let roundEndTimer = 0;
  let zoneRadius = computeSafeZoneRadius(CS_COMBAT_DURATION);
  let shopOpen = false;

  let w = 0;
  let rl = 0;
  let kick = 0;
  let ads = 0;
  let adsToggle = false;
  let shake = 0;
  let fc = 0;
  let equipT = 0;
  let kills = 0;
  let deaths = 0;
  let playerDmg = 0;
  let streak = 0;
  let overdriveLeft = 0;
  let stepT = 0;
  let bob = 0;
  let hitT = 0;
  let hitHeadT = 0;
  let coyoteT = 0;
  let jumpBufT = 0;
  let glooWallsLeft = 2;
  let isCrouching = false;
  let isSprinting = false;
  let prevCrouchHeld = false;
  let slideTimer = 0;
  let slideCd = 0;
  let slideDirX = 0;
  let slideDirZ = 0;
  let crouchBlend = 0;
  let sprintBlend = 0;
  let vmIdlePhase = 0;
  const prevCamNear = camera.near;
  const glooWalls: Array<{ group: THREE.Group; cols: ArenaColliderBox[] }> = [];
  const glooMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.18,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const glooRimMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.9,
  });
  const clearGlooWalls = () => {
    if (glooWalls.length === 0) return;
    const deadCols = new Set<ArenaColliderBox>();
    glooWalls.forEach((gw) => {
      scene.remove(gw.group);
      gw.cols.forEach((c) => deadCols.add(c));
    });
    glooWalls.length = 0;
    for (let i = COL.length - 1; i >= 0; i--) {
      if (deadCols.has(COL[i])) COL.splice(i, 1);
    }
    grid = new SpatialColliderGrid(COL, 4.5);
  };
  let damageFlash = 0;
  let popSeq = 1;
  let hudTimer = 0;
  let ended = false;
  let jumpPadCd = 0;
  let lastZoneWarnAt = -10;
  let spectateIdx = 0;
  let spectateLikes = 0;
  let spectateEmote: 'clap' | 'fire' | 'laugh' | 'shield' | null = null;
  let spectateEmoteT = 0;
  let spectateYawOff = 0;
  let spectatePitchOff = 0.25;
  let plCrawlNorm = 0;
  let activeEmoteIdx: number | null = null;
  let emoteElapsed = 0;
  let emoteVfxTimer = 0;
  let emoteOrbitYaw = 0;
  let emoteCamInit = false;

  const cancelActiveEmote = (fadeSec = 0.1) => {
    if (activeEmoteIdx === null) return;
    activeEmoteIdx = null;
    emoteElapsed = 0;
    emoteVfxTimer = 0;
    emoteCamInit = false;
    sfx.stopEmoteTrack(fadeSec);
  };

  const pl = {
    x: 0,
    z: 35.5,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    hp: 100,
    armor: 0,
    maxArmor: 80,
    yaw: Math.PI,
    pit: 0,
    alive: true,
    knocked: false,
    bleedHp: 100,
    revivingBotId: null as number | null,
    reviveProgress: 0,
    outsideZone: false,
  };
  const lk = { x: 0, y: 0 };

  // Holographic Cyan Ground Spawn Pads (matches glowing energy pads in reference screenshot!)
  const spawnPadShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float scan = 0.45 + 0.55 * sin(vUv.y * 28.0 - uTime * 5.0);
        float fade = pow(1.0 - vUv.y, 1.5);
        float alpha = fade * (0.18 + 0.26 * scan);
        gl_FragColor = vec4(uColor * 0.85, alpha);
      }
    `,
  });
  [
    [0, 35.5, 0x38bdf8],
    [-11.5, 34.0, 0x38bdf8],
    [11.5, 34.0, 0x38bdf8],
    [0, -35.5, 0xf87171],
    [-11.5, -34.0, 0xf87171],
    [11.5, -34.0, 0xf87171],
  ].forEach(([px, pz, colHex]) => {
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 1.9, 28),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.48, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(px, 0.04, pz);
    scene.add(padRing);

    const holoRim = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.95, 28, 1, true), spawnPadShaderMat);
    holoRim.position.set(px, 0.48, pz);
    scene.add(holoRim);
  });

  // Animated Hexagonal Holographic Buy-Phase Energy Barriers + Steel Emitter Stanchions
  const makeBarrierGroup = (zPos: number, colHex: number) => {
    const grp = new THREE.Group();
    const shaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(colHex) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        float hexDist(vec2 p) {
          p = abs(p);
          return max(dot(p, normalize(vec2(1.0, 1.732))), p.x);
        }
        void main() {
          vec2 uv = vUv * vec2(32.0, 6.0);
          vec2 r = vec2(1.0, 1.732);
          vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h;
          vec2 b = mod(uv - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float hd = hexDist(gv);
          float hexEdge = smoothstep(0.41, 0.49, hd);
          float sweep = smoothstep(0.18, 0.0, abs(fract(vUv.x * 2.0 - uTime * 0.45) - 0.5));
          float edgeGlow = pow(1.0 - abs(vUv.y - 0.5) * 2.0, 0.45);
          float topBotBorder = smoothstep(0.43, 0.5, abs(vUv.y - 0.5));
          float alpha = (0.14 + hexEdge * 0.36 + sweep * 0.22 + topBotBorder * 0.45) * (0.55 + 0.45 * edgeGlow);
          gl_FragColor = vec4(uColor * (1.25 + sweep * 0.8 + topBotBorder * 0.8), clamp(alpha, 0.0, 0.72));
        }
      `,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(96, 5.8), shaderMat);
    wall.position.set(0, 2.9, zPos);
    grp.add(wall);

    // Side emitter pylons flanking the barrier line (clear of center sightline)
    const pylonM = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });
    const tipM = new THREE.MeshBasicMaterial({ color: colHex });
    [-46, -18, 18, 46].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 5.9, 8), pylonM);
      post.position.set(px, 2.95, zPos);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), tipM);
      beacon.position.set(px, 6.0, zPos);
      grp.add(post, beacon);
    });
    scene.add(grp);
    return { group: grp, mat: shaderMat };
  };
  const blueBarrier = makeBarrierGroup(CS_SPAWN_BARRIER_Z, 0x38bdf8);
  const redBarrier = makeBarrierGroup(-CS_SPAWN_BARRIER_Z, 0xff4d4d);

  // Animated Shrinking Plasma Safe-Zone Storm Dome & Ground Warning Ring
  const zoneShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x00e5ff) },
      uRadius: { value: zoneRadius },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldY;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uRadius;
      varying vec2 vUv;
      varying vec3 vWorldY;
      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.732))), p.x);
      }
      void main() {
        vec2 uv = vec2(vUv.x * max(18.0, uRadius * 1.4), vUv.y * 8.0);
        uv.y -= uTime * 0.55;
        vec2 r = vec2(1.0, 1.732);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float hd = hexDist(gv);
        float hexWire = smoothstep(0.42, 0.49, hd);
        float groundRim = smoothstep(2.6, 0.0, vWorldY.y);
        float pulse = 0.65 + 0.35 * sin(uTime * 4.0 + vUv.x * 24.0);
        float heightFade = clamp(1.0 - vWorldY.y / 26.0, 0.08, 1.0);
        float alpha = (0.12 + hexWire * 0.38 + groundRim * 0.42) * heightFade * pulse;
        gl_FragColor = vec4(uColor * (1.2 + groundRim * 0.8), clamp(alpha, 0.0, 0.78));
      }
    `,
  });
  const zoneWallMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 26, 48, 1, true), zoneShaderMat);
  zoneWallMesh.position.set(0, 13, 0);
  zoneWallMesh.scale.set(zoneRadius, 1, zoneRadius);
  scene.add(zoneWallMesh);

  const zoneFloorRingMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const zoneFloorRing = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.015, 64), zoneFloorRingMat);
  zoneFloorRing.rotation.x = -Math.PI / 2;
  zoneFloorRing.position.set(0, 0.06, 0);
  zoneFloorRing.scale.setScalar(zoneRadius);
  scene.add(zoneFloorRing);

  let vm: THREE.Group | null = null;
  let mf: THREE.Mesh | null = null;
  const _o = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _e = new THREE.Vector3();
  const _hitNrm = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _toBot = new THREE.Vector3();
  const _tip = new THREE.Vector3();
  const _botEye = new THREE.Vector3();
  const _botDir = new THREE.Vector3();
  const _botStart = new THREE.Vector3();
  const _botTarget = new THREE.Vector3();
  const _proj = new THREE.Vector3();
  const _blastCenter = new THREE.Vector3();
  const _covO = new THREE.Vector3();
  const _covD = new THREE.Vector3();
  const _whO = new THREE.Vector3();
  const _whD = new THREE.Vector3();

  const mkVM = (i: number) => {
    if (vm) camera.remove(vm);
    const save = callbacks.getSave();
    const g = new THREE.Group();
    const ws = WEAPON_SKINS[save.wp || 0] ?? WEAPON_SKINS[0];
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x202429, roughness: 0.62, metalness: 0.14 });
    const knuckleMat = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.48, metalness: 0.28 });
    const sleeveMat = new THREE.MeshStandardMaterial({ map: getCamoTex(), roughness: 0.84 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x2e3529, roughness: 0.78 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfb18b, roughness: 0.72 });

    const gn = buildGun(i, ws, save.wp || 0);
    const key = GKEY[i % GKEY.length];
    const zl = GUN_LEN[key] * GUN_SCALE[key];
    gn.position.set(0, -0.055, -0.02);
    g.add(gn);

    // Helper: Build Sculpted Tapered Arm + Padded Cuff + Articulated Tactical Glove & Fingers
    const buildSculptedArm = (
      handPos: [number, number, number],
      elbowPos: [number, number, number],
      isLeft: boolean
    ) => {
      const armGrp = new THREE.Group();
      const handV = new THREE.Vector3(...handPos);
      const elbowV = new THREE.Vector3(...elbowPos);
      const dir = elbowV.clone().sub(handV);
      const len = dir.length();

      // Tapered cylindrical desert-camo forearm sleeve oriented cleanly from wrist -> elbow
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.062, len, 12), sleeveMat);
      const mid = handV.clone().lerp(elbowV, 0.56);
      sleeve.position.copy(mid);
      sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      armGrp.add(sleeve);

      // Rolled tactical wrist cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.045, 12), cuffMat);
      cuff.position.copy(handV.clone().lerp(elbowV, 0.15));
      cuff.quaternion.copy(sleeve.quaternion);
      armGrp.add(cuff);

      // Tactical wristwatch on left forearm (titanium bezel, sapphire dial, cyan hands)
      if (isLeft) {
        const watchPos = handV.clone().lerp(elbowV, 0.11);
        const strap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.051, 0.051, 0.026, 14),
          new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.72 })
        );
        strap.position.copy(watchPos);
        strap.quaternion.copy(sleeve.quaternion);
        armGrp.add(strap);

        const watchCase = new THREE.Group();
        watchCase.position.set(watchPos.x + 0.016, watchPos.y + 0.045, watchPos.z - 0.012);
        watchCase.rotation.set(0.32, 0.45, -0.32);
        const bezel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.027, 0.012, 16),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.24 })
        );
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.013, 16),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.3 })
        );
        const handTick = new THREE.Mesh(
          new THREE.BoxGeometry(0.0025, 0.014, 0.015),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        handTick.position.set(0.004, 0.002, -0.003);
        const pip = new THREE.Mesh(
          new THREE.SphereGeometry(0.0028, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0x4ade80 })
        );
        pip.position.set(-0.012, 0.007, 0);
        watchCase.add(bezel, dial, handTick, pip);
        armGrp.add(watchCase);
      }

      // Sculpted glove hand group
      const handGrp = new THREE.Group();
      handGrp.position.copy(handV);
      // Rounded palm
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.038, 6, 10), gloveMat);
      palm.rotation.set(Math.PI * 0.42, isLeft ? 0.3 : -0.15, isLeft ? -0.35 : 0.2);
      handGrp.add(palm);

      // Padded armor knuckle guard
      const knuck = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.04, 4, 8), knuckleMat);
      knuck.position.set(isLeft ? -0.022 : 0.02, 0.024, -0.014);
      knuck.rotation.set(0.15, isLeft ? 0.4 : -0.2, Math.PI / 2);
      handGrp.add(knuck);

      // Curved fingers wrapping grip / barrel shroud
      for (let fi = 0; fi < 3; fi++) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.028, 4, 6), gloveMat);
        finger.position.set(isLeft ? 0.012 : -0.012, -0.012 - fi * 0.004, -0.024 + fi * 0.014);
        finger.rotation.z = isLeft ? -1.15 : 1.15;
        handGrp.add(finger);
      }

      // Exposed skin / fingerless thumb bracing top handguard / grip
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 4, 6), isLeft ? skinMat : gloveMat);
      thumb.position.set(isLeft ? -0.028 : 0.026, 0.026, -0.026);
      thumb.rotation.set(-0.9, isLeft ? -0.4 : 0.4, 0.25);
      handGrp.add(thumb);

      armGrp.add(handGrp);
      g.add(armGrp);
    };

    // Right trigger hand gripping pistol grip -> natural lower-right shoulder offset
    buildSculptedArm([0.008, -0.115, 0.005], [0.16, -0.26, 0.38], false);
    // Left support hand cradling handguard/barrel -> natural lower-left shoulder offset
    buildSculptedArm([-0.015, -0.068, -zl * 0.56], [-0.22, -0.24, 0.22], true);

    mf = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 8, 6),
      new THREE.MeshBasicMaterial({
        color: i === 5 ? 0x00e5ff : 0xffe082,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    mf.position.set(0, 0.01, -zl - 0.05);
    mf.visible = false;
    g.add(mf);

    g.position.set(0.2, -0.2, -0.42);
    camera.add(g);
    vm = g;
  };

  const setW = (i: number) => {
    w = ((i % FPS_WEAPONS.length) + FPS_WEAPONS.length) % FPS_WEAPONS.length;
    rl = 0;
    equipT = 0.22;
    mkVM(w);
  };
  setW(0);

  // Local 3rd-person player mesh (visible when knocked down so player sees Free Fire-style crawl!)
  const localSave = callbacks.getSave();
  const playerBody = buildBean(SKINS[localSave.sk] ?? SKINS[0], localSave.hat, localSave.sk, {
    guardMaskShape: localSave.guardMaskShape,
  });
  playerBody.scale.set(1.08, 1.24, 1.08);
  const plKnockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.84, 24),
    new THREE.MeshBasicMaterial({ color: 0xffca28, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  plKnockRing.rotation.x = -Math.PI / 2;
  plKnockRing.position.y = 0.06;
  playerBody.add(plKnockRing);
  playerBody.visible = false;
  scene.add(playerBody);

  // 4v4 Clash Squad Fighters: 3 Blue Allies + 4 Red Enemies
  const bots: ClashBot[] = [];
  const dfIdx = callbacks.getSave().df ?? 1;
  const BLUE_SPAWNS: Array<[number, number]> = [
    [-11.5, 34.0],
    [11.5, 34.0],
    [-6.0, 32.5],
  ];
  const RED_SPAWNS: Array<[number, number]> = [
    [-11.5, -34.0],
    [11.5, -34.0],
    [-5.0, -35.5],
    [5.0, -35.5],
  ];
  const BLUE_NAMES = ['فارس النور', 'رائد المدار', 'صقر الأزرق'];
  const BLUE_SKINS = [18, 19, 13];
  const RED_NAMES = ['ساموراي الظل', 'قناص الرمال', 'نينجا الليل', 'ذئب اللهب'];
  const RED_SKINS = [14, 9, 21, 12];
  const ARCH_POOL: BotArchetype[] = ['rusher', 'flanker', 'kiter', 'rusher'];

  const createClashBot = (
    id: number,
    team: ClashTeam,
    nm: string,
    skinIdx: number,
    archetype: BotArchetype,
    wepIdx: number
  ): ClashBot => {
    const g = buildBean(SKINS[skinIdx % SKINS.length], 0, skinIdx % SKINS.length);
    g.scale.set(1.08, 1.24, 1.08);
    const weaponRig = new THREE.Group();
    const wpSkinIdx = id % WEAPON_SKINS.length;
    const botWeapon = buildGun(wepIdx, WEAPON_SKINS[wpSkinIdx], wpSkinIdx);
    botWeapon.rotation.y = Math.PI; // buildGun faces -Z; rotate so bots aim forward (+Z)!
    botWeapon.scale.setScalar(1.38);
    weaponRig.add(botWeapon);
    weaponRig.position.set(0.2, 0.69, 0.34);
    g.add(weaponRig);

    const ringMat = new THREE.MeshBasicMaterial({
      color: team === 'blue' ? 0x38bdf8 : 0xff3d3d,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.78, 20), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.06;
    g.add(ringMesh);

    scene.add(g);
    return {
      id,
      team,
      g,
      weaponRig,
      ringMesh,
      ringMat,
      archetype,
      wepIdx,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      hp: 100,
      maxHp: 100,
      armor: 20,
      alive: true,
      knocked: false,
      bleedHp: 100,
      reviveTargetId: null,
      reviveProgress: 0,
      fc: 0.7 + id * 0.18,
      t: 0,
      koTimer: 0,
      tx: 0,
      tz: 0,
      wsd: id % 2 === 0 ? 1 : -1,
      nm,
      v: 0,
      yaw: team === 'blue' ? Math.PI : 0,
      telegraph: 0,
      recoil: 0,
      hurtAge: 99,
      kills: 0,
      dustCd: 0.2,
      stuckT: 0,
      hopCd: 0,
      svx: 0,
      svz: 0,
      burstLeft: 0,
      burstCd: 0,
    };
  };

  for (let i = 0; i < 3; i++) {
    const wepIdx = i === 1 ? 4 : i === 2 ? 1 : 0;
    bots.push(createClashBot(i, 'blue', BLUE_NAMES[i], BLUE_SKINS[i], ARCH_POOL[i], wepIdx));
  }
  for (let i = 0; i < 4; i++) {
    const wepIdx = ARCH_POOL[i] === 'kiter' ? 3 : ARCH_POOL[i] === 'flanker' ? 1 : 4;
    bots.push(createClashBot(10 + i, 'red', RED_NAMES[i], RED_SKINS[i], ARCH_POOL[i], wepIdx));
  }

  // Health & Armor Supply Pickups (refreshed per round)
  const medTex = getMedTex();
  const armorTex = getArmorTex();
  const pickups = [
    { x: -17.5, z: 0.2, kind: 'med' as const },
    { x: 17.5, z: 0.2, kind: 'med' as const },
    { x: 0, z: -19.2, kind: 'armor' as const },
    { x: 0, z: 19.2, kind: 'armor' as const },
  ]
    .filter((p) => !inC(p.x, p.z, 0.8))
    .map((p) => {
      const baseY = getFloorY(p.x, p.z) + 0.72;
      const isArmor = p.kind === 'armor';
      const m = mkMesh(
        new THREE.BoxGeometry(0.64, 0.64, 0.64),
        new THREE.MeshPhysicalMaterial({
          map: isArmor ? armorTex : medTex,
          clearcoat: 0.65,
          roughness: 0.25,
          emissive: isArmor ? 0x0284c7 : 0x00c853,
          emissiveIntensity: 0.35,
        }),
        p.x,
        baseY,
        p.z
      );
      return { ...p, m, baseY, t: 0 };
    });

  // Explosive Red Barrels around Mid Courtyard & Industrial Silos
  const barrelMat = new THREE.MeshStandardMaterial({ map: getBarrelTex(), roughness: 0.36, metalness: 0.28 });
  const barrelRimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.28 });
  const explosiveBarrels = [
    [-7.2, 5.2],
    [7.2, -5.2],
    [-21.5, -5.5],
    [22.4, -1.2],
    [0, -21.0],
  ].map(([bx, bz]) => {
    const bg = new THREE.Group();
    const by = getFloorY(bx, bz);
    bg.position.set(bx, by, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 12), barrelMat);
    body.position.y = 0.6;
    body.castShadow = true;
    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.045, 6, 14), barrelRimMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 1.2;
    bg.add(body, topRim);
    scene.add(bg);
    return { g: bg, x: bx, y: by, z: bz, respawnTimer: 0 };
  });

  const startNewRound = () => {
    clash.phase = 'BUY';
    buyTimeLeft = CS_BUY_DURATION;
    combatTimeLeft = CS_COMBAT_DURATION;
    roundEndTimer = 0;
    zoneRadius = computeSafeZoneRadius(CS_COMBAT_DURATION);
    zoneWallMesh.scale.set(zoneRadius, 1, zoneRadius);
    zoneFloorRing.scale.setScalar(zoneRadius);
    zoneShaderMat.uniforms.uColor.value.setHex(0x00e5ff);
    zoneShaderMat.uniforms.uRadius.value = zoneRadius;
    zoneFloorRingMat.color.setHex(0x00e5ff);
    blueBarrier.group.visible = true;
    redBarrier.group.visible = true;
    shopOpen = false;
    adsToggle = false;
    ads = 0;
    glooWallsLeft = 2;
    isCrouching = false;
    isSprinting = false;
    prevCrouchHeld = false;
    slideTimer = 0;
    slideCd = 0;
    crouchBlend = 0;
    sprintBlend = 0;
    clearGlooWalls();
    spectateIdx = 0;
    spectateEmote = null;
    spectateEmoteT = 0;
    cancelActiveEmote(0.06);

    pl.x = 0;
    pl.z = 35.5;
    pl.y = getFloorY(pl.x, pl.z);
    pl.vx = 0;
    pl.vz = 0;
    pl.vy = 0;
    pl.hp = clash.hp;
    pl.armor = clash.armor;
    pl.yaw = Math.PI;
    pl.pit = 0;
    pl.alive = true;
    pl.knocked = false;
    pl.bleedHp = 100;
    pl.revivingBotId = null;
    pl.reviveProgress = 0;
    pl.outsideZone = false;
    playerBody.visible = false;

    if (clash.primaryWepIdx === 0) {
      ownedWeapons.clear();
      ownedWeapons.add(0);
    } else {
      ownedWeapons.add(clash.primaryWepIdx);
    }
    setW(clash.primaryWepIdx);
    FPS_WEAPONS.forEach((wp, idx) => {
      am[idx] = wp.mag;
    });

    const roundScale = 1 + (clash.round - 1) * 0.04;
    const baseHp = Math.round([90, 104, 120][dfIdx] * roundScale);
    let blueIdx = 0;
    let redIdx = 0;
    bots.forEach((b) => {
      const sp = b.team === 'blue' ? BLUE_SPAWNS[blueIdx++] : RED_SPAWNS[redIdx++];
      b.x = sp[0];
      b.z = sp[1];
      b.y = getFloorY(b.x, b.z);
      b.vy = 0;
      b.maxHp = baseHp;
      b.hp = b.maxHp;
      b.armor = clash.round >= 2 ? 35 : 0;
      b.alive = true;
      b.knocked = false;
      b.bleedHp = 100;
      b.reviveTargetId = null;
      b.reviveProgress = 0;
      b.koTimer = 0;
      b.telegraph = 0;
      b.burstLeft = 0;
      b.burstCd = 0;
      b.hurtAge = 99;
      b.stuckT = 0;
      b.yaw = b.team === 'blue' ? Math.PI : 0;
      b.ringMat.color.setHex(b.team === 'blue' ? 0x38bdf8 : 0xff3d3d);
      b.g.visible = true;
      b.g.position.set(b.x, b.y, b.z);
      b.g.rotation.set(0, b.yaw, 0);
      b.g.scale.set(1.08, 1.24, 1.08);
      b.t = 0;
      b.tx = b.x;
      b.tz = b.z;
    });

    pickups.forEach((p) => {
      p.t = 0;
      p.m.visible = true;
    });
    explosiveBarrels.forEach((bar) => {
      bar.respawnTimer = 0;
      bar.g.visible = true;
    });

    callbacks.onBannerMsg(`الجولة ${clash.round}/${CS_WIN_ROUNDS * 2 - 1} · مرحلة الشراء [B]`);
    sfx.whistle();
  };

  const countStanding = (team: ClashTeam): number => {
    let n = 0;
    if (team === 'blue' && pl.alive && !pl.knocked) n++;
    for (let i = 0; i < bots.length; i++) {
      if (bots[i].team === team && bots[i].alive && !bots[i].knocked) n++;
    }
    return n;
  };

  const countAlive = (team: ClashTeam): number => {
    let n = 0;
    if (team === 'blue' && pl.alive) n++;
    for (let i = 0; i < bots.length; i++) {
      if (bots[i].team === team && bots[i].alive) n++;
    }
    return n;
  };

  const projectPop = (worldPos: THREE.Vector3, text: string, color: string) => {
    _proj.copy(worldPos).project(camera);
    if (_proj.z < -1 || _proj.z > 1) return;
    callbacks.onFloatingPop({
      id: popSeq++,
      x: ((_proj.x + 1) / 2) * window.innerWidth,
      y: ((1 - _proj.y) / 2) * window.innerHeight,
      text,
      color,
    });
  };

  const triggerRoundEnd = (winner: ClashTeam, reasonMsg?: string) => {
    if (clash.phase === 'ROUND_END') return;
    clash.phase = 'ROUND_END';
    shopOpen = false;
    cancelActiveEmote(0.15);
    roundEndTimer = 2.4;
    if (winner === 'blue') {
      sfx.win();
      callbacks.onBannerMsg(reasonMsg ?? 'فاز الفريق الأزرق بالجولة!');
    } else {
      sfx.clang();
      callbacks.onBannerMsg(reasonMsg ?? 'فاز الفريق الأحمر بالجولة!');
    }
  };

  const checkTeamWipe = () => {
    if (clash.phase !== 'COMBAT') return;
    const blueReady = countStanding('blue');
    const redReady = countStanding('red');
    if (redReady === 0) {
      triggerRoundEnd('blue', 'إقصاء كامل للفريق الأحمر!');
    } else if (blueReady === 0) {
      triggerRoundEnd('red', 'سقوط جميع أفراد الفريق الأزرق!');
    }
  };

  const eliminateBot = (b: ClashBot, hitPos: THREE.Vector3, byPlayer: boolean, killerBot?: ClashBot) => {
    b.alive = false;
    b.knocked = false;
    b.hp = 0;
    b.koTimer = 0.35;
    b.telegraph = 0;
    b.burstLeft = 0;
    b.burstCd = 0;
    b.deaths = (b.deaths ?? 0) + 1;
    if (killerBot) killerBot.kills++;
    if (byPlayer && b.team === 'red') {
      kills++;
      streak++;
      clash.cash += CS_KILL_REWARD;
      callbacks.onChallengeEvent('kill', 1);
      callbacks.onTriggerHitstop(0.038);
      triggerHaptic(0, 0.55, 0.4, 80);
      const tier = computeKillstreakBonus(streak);
      if (streak === 3) {
        sfx.streak();
        callbacks.onBannerMsg(`رادار كشف الأعداء +$${CS_KILL_REWARD}!`);
      } else if (tier.overdrive) {
        overdriveLeft = Math.max(overdriveLeft, 8);
        sfx.streak();
        callbacks.onBannerMsg(`سلسلة ×${streak} — +$${CS_KILL_REWARD}!`);
      } else {
        callbacks.onBannerMsg(`إقصاء ${b.nm} (+$${CS_KILL_REWARD})`);
      }
      sfx.pickup();
    }
    particles.emit(hitPos.x, hitPos.y, hitPos.z, b.team === 'red' ? 0xff5252 : 0x38bdf8, 18, 8, 14, 0.6, 1.05);
    particles.spawnShockwave(hitPos.x, Math.max(0.2, hitPos.y - 0.5), hitPos.z, b.team === 'red' ? 0xff5252 : 0x38bdf8, 2.6, 0.3);
    checkTeamWipe();
  };

  const dmgBot = (
    b: ClashBot,
    dm: number,
    hs: boolean,
    hitPos: THREE.Vector3,
    byPlayer: boolean,
    killerBot?: ClashBot
  ) => {
    if (!b.alive) return;
    let remaining = dm;
    if (!b.knocked && b.armor > 0) {
      const ab = Math.min(b.armor, Math.ceil(dm * 0.45));
      b.armor -= ab;
      remaining -= ab;
    }
    b.hurtAge = 0;
    if (killerBot) killerBot.dmg = (killerBot.dmg ?? 0) + remaining;
    if (byPlayer && b.team === 'red') {
      playerDmg += remaining;
    }

    if (byPlayer) {
      projectPop(hitPos, (hs ? 'رأس -' : '-') + remaining, hs ? '#ffd740' : '#ffffff');
      particles.spawnImpactBurst(hitPos.x, hitPos.y, hitPos.z, 0, 1, 0, hs ? 0xffd740 : 0xff5252, hs);
      sfx.hit();
      triggerHaptic(0, hs ? 0.45 : 0.25, 0.25, 45);
      hitT = 0.16;
      if (hs) hitHeadT = 0.22;
    }

    if (b.knocked) {
      b.bleedHp -= remaining * 1.4;
      if (b.bleedHp <= 0) {
        eliminateBot(b, hitPos, byPlayer, killerBot);
      }
      return;
    }

    b.hp -= remaining;
    if (b.hp <= 0) {
      // Knock down if any teammate is still standing; otherwise instant elimination!
      b.hp = 0;
      b.knocked = true;
      b.bleedHp = 100;
      b.telegraph = 0;
      b.burstLeft = 0;
      b.burstCd = 0;
      b.ringMat.color.setHex(0xffca28);
      if (byPlayer) {
        callbacks.onBannerMsg(`⬇️ أسقطت ${b.nm}!`);
      }
      if (countStanding(b.team) === 0) {
        eliminateBot(b, hitPos, byPlayer, killerBot);
      }
    }
  };

  const hurtMe = (dm: number, killerBot?: ClashBot) => {
    if (!pl.alive || clash.phase !== 'COMBAT') return;
    let remaining = dm;
    if (!pl.knocked && pl.armor > 0) {
      const absorbed = Math.min(pl.armor, Math.ceil(dm * 0.55));
      pl.armor -= absorbed;
      remaining -= absorbed;
    }
    damageFlash = Math.min(0.95, Math.max(damageFlash, 0.68));
    cancelActiveEmote(0.08);
    sfx.hit();
    triggerHaptic(0, 0.65, 0.35, 95);
    shake = Math.max(shake, 0.14);

    if (pl.knocked) {
      pl.bleedHp -= remaining;
      if (pl.bleedHp <= 0) {
        pl.alive = false;
        pl.knocked = false;
        deaths++;
        streak = 0;
        overdriveLeft = 0;
        if (killerBot) killerBot.kills++;
        sfx.clang();
        callbacks.onBannerMsg(killerBot ? `أقصاك ${killerBot.nm}!` : 'تم إقصاؤك');
        checkTeamWipe();
      }
      return;
    }

    pl.hp -= remaining;
    if (pl.hp <= 0) {
      pl.hp = 0;
      pl.knocked = true;
      pl.bleedHp = 100;
      pl.revivingBotId = null;
      pl.reviveProgress = 0;
      adsToggle = false;
      ads = 0;
      streak = 0;
      overdriveLeft = 0;
      sfx.clang();
      if (countStanding('blue') === 0) {
        pl.alive = false;
        pl.knocked = false;
        deaths++;
        if (killerBot) killerBot.kills++;
        callbacks.onBannerMsg('سقوط جميع أفراد فريقك!');
        checkTeamWipe();
      } else {
        callbacks.onBannerMsg('سقطت! يقترب فريقك لإنعاشك');
      }
    }
  };

  const cycleOwnedWeapon = (dir: 1 | -1) => {
    const list = Array.from(ownedWeapons).sort((a, b) => a - b);
    if (list.length <= 1) return;
    const pos = Math.max(0, list.indexOf(w));
    const next = list[(pos + dir + list.length) % list.length];
    if (next !== w) setW(next);
  };

  const shoot = () => {
    if (clash.phase !== 'COMBAT' || !pl.alive || pl.knocked) return;
    const q = FPS_WEAPONS[w];
    const ws = WEAPON_SKINS[callbacks.getSave().wp || 0] ?? WEAPON_SKINS[0];
    const dmgBoost = (overdriveLeft > 0 ? 1.25 : 1) * (ws.dmgMul ?? 1);
    const rateBoost = (overdriveLeft > 0 ? 0.8 : 1) / Math.max(0.75, ws.fireRateMul ?? 1);
    const spreadMul = ws.spreadMul ?? 1;

    _o.set(pl.x, pl.y + 1.6, pl.z);
    camera.updateMatrixWorld();
    if (mf) mf.getWorldPosition(_tip);
    else _tip.copy(_o);

    particles.spawnMuzzleFlash(_tip.x, _tip.y, _tip.z, q.splash > 0 ? 0x00e5ff : 0xffe082, 0.78);

    for (let i = 0; i < q.p; i++) {
      _d.set(
        Math.sin(pl.yaw) * Math.cos(pl.pit),
        Math.sin(pl.pit),
        Math.cos(pl.yaw) * Math.cos(pl.pit)
      );
      const k = q.s * spreadMul * (1 - ads * 0.64);
      _d.x += (Math.random() - 0.5) * k * 2;
      _d.y += (Math.random() - 0.5) * k * 2;
      _d.z += (Math.random() - 0.5) * k * 2;
      _d.normalize();

      let tb = wallT(_o, _d, 95, _hitNrm);
      let hb: ClashBot | null = null;
      let hs = false;
      let hitBarrelIdx = -1;
      for (let bi = 0; bi < bots.length; bi++) {
        const b = bots[bi];
        if (!b.alive || b.team === 'blue') continue; // No friendly fire
        const headY = b.knocked ? b.y + 0.7 : b.y + 1.52;
        const bodyY = b.knocked ? b.y + 0.45 : b.y + 0.88;
        const t1 = raySph(_o, _d, b.x, headY, b.z, 0.36);
        const t2 = raySph(_o, _d, b.x, bodyY, b.z, 0.58);
        const t = Math.min(t1, t2);
        if (t < tb) {
          tb = t;
          hb = b;
          hs = t1 <= t2;
        }
      }
      for (let kIdx = 0; kIdx < explosiveBarrels.length; kIdx++) {
        const bar = explosiveBarrels[kIdx];
        if (bar.respawnTimer > 0) continue;
        const tBar = raySph(_o, _d, bar.x, bar.y + 0.62, bar.z, 0.6);
        if (tBar <= tb + 0.15) {
          tb = tBar;
          hb = null;
          hitBarrelIdx = kIdx;
        }
      }
      _e.copy(_o).addScaledVector(_d, tb);
      tracers.spawn(_tip, _e, q.splash > 0 ? 0x00e5ff : 0xffe082, q.splash > 0 ? 0.14 : 0.08);
      if (hitBarrelIdx >= 0) {
        const bar = explosiveBarrels[hitBarrelIdx];
        bar.respawnTimer = 18;
        bar.g.visible = false;
        sfx.bomb();
        triggerHaptic(0, 0.85, 0.6, 180);
        shake = Math.max(shake, 0.3);
        particles.spawnFireball(bar.x, bar.y + 0.9, bar.z, 0xff6d00, 4.2, 0.52);
        particles.spawnShockwave(bar.x, bar.y + 0.16, bar.z, 0xff9100, 6.4, 0.46);
        particles.emit(bar.x, bar.y + 0.85, bar.z, 0x263238, 14, 9, 10, 0.72, 1.35);
        particles.emit(bar.x, bar.y + 0.8, bar.z, 0xff5722, 22, 10, 16, 0.75, 1.35);
        particles.emitSmoke(bar.x, bar.y + 1.1, bar.z, 0x374151, 6, 4.2, 2.8, 0.95, 2.1);
        _blastCenter.set(bar.x, bar.y + 0.9, bar.z);
        bots.forEach((b) => {
          if (!b.alive || b.team === 'blue') return;
          const distB = Math.hypot(b.x - bar.x, b.z - bar.z);
          if (distB < 5.2) {
            dmgBot(b, Math.round(108 * (1 - distB / 6.0)), false, _blastCenter, true);
          }
        });
      } else if (hb) {
        dmgBot(hb, Math.round(q.d * dmgBoost * (hs ? 1.9 : 1)), hs, _e, true);
      } else if (tb < 92) {
        particles.spawnDecal(_e.x, _e.y, _e.z, _hitNrm.x, _hitNrm.y, _hitNrm.z, q.splash > 0 ? 1.45 : 1.0);
        particles.spawnImpactBurst(_e.x, _e.y, _e.z, _hitNrm.x, _hitNrm.y, _hitNrm.z, q.splash > 0 ? 0x00e5ff : 0xffd54f, q.splash > 0);
        particles.emitSmoke(_e.x, _e.y + 0.08, _e.z, 0xd6b07c, 1, 1.5, 1.0, 0.44, 0.85);
      }
      if (q.splash > 0) {
        particles.spawnShockwave(_e.x, _e.y + 0.1, _e.z, 0x00e5ff, 3.6, 0.28);
        bots.forEach((b) => {
          if (!b.alive || b.team === 'blue' || b === hb) return;
          const dist = Math.hypot(b.x - _e.x, b.z - _e.z);
          if (dist < q.splash) {
            dmgBot(b, Math.round(q.d * 0.72 * dmgBoost), false, _e, true);
          }
        });
      }
    }
    am[w]--;
    kick = 0.09 + q.rc * 2.8;
    pl.pit += q.rc * (1 - ads * 0.42);
    fc = q.r * rateBoost;
    if (mf) {
      mf.visible = true;
      window.setTimeout(() => {
        if (mf) mf.visible = false;
      }, 45);
    }
    sfx.shoot(q.sf);
    triggerHaptic(0, q.sf >= 1 ? 0.42 : 0.2, 0.25, 40);
    shake = Math.max(shake, 0.028);
  };

  const startRl = () => {
    if (rl > 0 || am[w] >= FPS_WEAPONS[w].mag) return;
    rl = FPS_WEAPONS[w].rl * (overdriveLeft > 0 ? 0.72 : 1);
    sfx.reload();
  };

  const findNearestRevivableAlly = (): ClashBot | null => {
    if (!pl.alive || pl.knocked) return null;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (
        canReviveTeammate(
          { x: pl.x, z: pl.z, hp: pl.hp, knocked: pl.knocked, team: 'blue' },
          { x: b.x, z: b.z, knocked: b.knocked, alive: b.alive, team: b.team }
        )
      ) {
        return b;
      }
    }
    return null;
  };

  const handleClashPurchase = (itemId: string) => {
    clash.hp = pl.hp;
    clash.armor = pl.armor;
    clash.primaryWepIdx = w;
    const res = purchaseClashItem(clash, itemId);
    clash = res.state;
    if (res.ok) {
      pl.hp = clash.hp;
      pl.armor = clash.armor;
      if (itemId !== 'armor' && itemId !== 'medkit') {
        ownedWeapons.add(clash.primaryWepIdx);
        setW(clash.primaryWepIdx);
        am[w] = FPS_WEAPONS[w].mag;
      }
      sfx.pickup();
      callbacks.onBannerMsg(
        itemId === 'armor' ? 'تم شراء الدرع!' : itemId === 'medkit' ? 'تم الشفاء!' : `تم شراء ${FPS_WEAPONS[w].n}!`
      );
    } else if (res.reason === 'not_buy_phase') {
      callbacks.onBannerMsg('انتهى وقت الشراء!');
    } else if (res.reason === 'insufficient_cash') {
      sfx.clang();
      callbacks.onBannerMsg('الرصيد غير كافٍ!');
    } else if (res.reason === 'full_armor') {
      callbacks.onBannerMsg('الدرع مكتمل!');
    } else if (res.reason === 'full_hp') {
      callbacks.onBannerMsg('الصحة مكتملة!');
    }
  };

  const botShootTarget = (
    b: ClashBot,
    eye: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    targetType: 'player' | 'bot',
    targetBot?: ClashBot
  ) => {
    if (targetType === 'player') {
      _botTarget.set(pl.x, pl.y + (pl.knocked ? 0.65 : 1.3), pl.z);
    } else if (targetBot) {
      _botTarget.set(targetBot.x, targetBot.y + (targetBot.knocked ? 0.65 : 1.3), targetBot.z);
    }
    const accBase = b.archetype === 'kiter' ? 0.62 : 0.54;
    const diffBoost = [0.82, 1.0, 1.15][dfIdx];
    const hit = Math.random() < clamp((accBase - len * 0.011) * diffBoost, 0.14, 0.7);
    if (!hit) {
      _botTarget.x += (Math.random() - 0.5) * 2.0;
      _botTarget.y += (Math.random() - 0.5) * 0.95;
      _botTarget.z += (Math.random() - 0.5) * 2.0;
    }
    _botStart.copy(eye).addScaledVector(dir, 0.85);
    b.recoil = 0.38;
    const col = b.team === 'blue' ? 0x38bdf8 : b.archetype === 'kiter' ? 0xff1744 : 0xff9100;
    particles.spawnMuzzleFlash(_botStart.x, _botStart.y, _botStart.z, col, 0.52);
    tracers.spawn(_botStart, _botTarget, col, 0.09);
    const sndWep = b.wepIdx === 2 ? 1 : b.wepIdx === 3 || b.wepIdx === 5 ? 2 : 0;
    if (len < 38 && Math.random() < 0.72) sfx.shoot(sndWep);
    if (hit) {
      const dmg = b.wepIdx === 3 ? 18 : b.wepIdx === 2 ? 13 : b.wepIdx === 1 ? 6 : 7 + ((Math.random() * 4) | 0);
      if (targetType === 'player') {
        hurtMe(dmg, b);
      } else if (targetBot) {
        dmgBot(targetBot, dmg, false, _botTarget, false, b);
      }
    }
  };

  const mx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

  const emitHud = () => {
    const q = FPS_WEAPONS[w];
    const tier = computeKillstreakBonus(streak);
    const revivable = findNearestRevivableAlly();
    const blueAlive = countAlive('blue');
    const redAlive = countAlive('red');
    const shopCatalog: ClashShopHudItem[] = CS_SHOP_WEAPONS.map((sw) => ({
      ...sw,
      owned: ownedWeapons.has(sw.wepIdx),
      equipped: w === sw.wepIdx,
    }));

    const leaderboard = [
      { name: callbacks.getSave().displayName || 'أنت', kills, isPlayer: true },
      ...bots.map((b) => ({ name: b.nm, kills: b.kills, isPlayer: false })),
    ]
      .sort((a, b) => b.kills - a.kills)
      .slice(0, 4);

    const specList = !pl.alive
      ? (() => {
          const mates = bots.filter((b) => b.team === 'blue' && b.alive);
          return mates.length > 0 ? mates : bots.filter((b) => b.alive);
        })()
      : [];
    const safeSpecIdx = specList.length > 0 ? ((spectateIdx % specList.length) + specList.length) % specList.length : 0;
    const specTargetHud = specList[safeSpecIdx] ?? null;

    callbacks.onHudUpdate({
      mode: 'LONEWOLF',
      kills,
      deaths,
      goal: CS_WIN_ROUNDS,
      timeLeft: clash.phase === 'BUY' ? Math.max(0, Math.ceil(buyTimeLeft)) : Math.max(0, Math.ceil(combatTimeLeft)),
      hp: Math.max(0, Math.round(pl.hp)),
      armor: Math.round(pl.armor),
      maxArmor: pl.maxArmor,
      streak,
      wave: clash.round,
      radarActive: tier.radar,
      overdriveLeft,
      weaponIdx: w,
      weaponName: q.n,
      weaponRole: q.role,
      ammo: am[w],
      maxAmmo: q.mag,
      reloading: rl > 0,
      reloadPct: rl > 0 ? Math.round((1 - rl / q.rl) * 100) : 100,
      ads,
      adsActive: adsToggle && pl.alive && !pl.knocked && !shopOpen,
      hitMarkerRed: hitT > 0,
      damageFlash,
      deadTimer: !pl.alive ? Math.max(0.5, roundEndTimer || 2) : 0,
      crosshairScale: 1 + kick * 3 + (1 - ads) * 0.15,
      leaderboard,
      isClashSquad: true,
      round: clash.round,
      maxWins: CS_WIN_ROUNDS,
      blueRounds: clash.blueRounds,
      redRounds: clash.redRounds,
      phase: clash.phase,
      buyTimeLeft: Math.max(0, Math.ceil(buyTimeLeft)),
      blueAlive,
      redAlive,
      cash: clash.cash,
      knocked: pl.knocked,
      bleedPct: Math.max(0, Math.round(pl.bleedHp)),
      revivingPct: Math.round(pl.reviveProgress * 100),
      canReviveName: revivable ? revivable.nm : null,
      zoneRadius: Math.round(zoneRadius),
      outsideZone: pl.outsideZone,
      shopOpen,
      armorCost: CS_ARMOR_COST,
      medkitCost: CS_MEDKIT_COST,
      shopCatalog,
      spectating: !pl.alive && specTargetHud !== null,
      spectateName: specTargetHud?.nm ?? null,
      spectateIdx: safeSpecIdx,
      spectateTotal: specList.length,
      spectateLikes,
      spectateEmote: spectateEmoteT > 0 ? spectateEmote : null,
      activeEmoteIdx,
      hitHeadshot: hitHeadT > 0,
      playerDmg,
      mapSource: kasbahMapSource,
      glooWallsLeft,
      isCrouching,
      isSliding: slideTimer > 0,
      isSprinting,
      teamScoreboard: [
        {
          name: callbacks.getSave().displayName || 'أنت',
          team: 'blue',
          kills,
          deaths,
          dmg: playerDmg,
          isPlayer: true,
          alive: pl.alive,
        },
        ...bots.map((b) => ({
          name: b.nm,
          team: b.team,
          kills: b.kills,
          deaths: b.deaths ?? 0,
          dmg: b.dmg ?? 0,
          isPlayer: false,
          alive: b.alive,
        })),
      ],
    });
  };

  startNewRound();
  emitHud();

  const findBestCoverPoint = (bx: number, bz: number, threatX: number, threatY: number, threatZ: number): [number, number] | null => {
    let bestPt: [number, number] | null = null;
    let bestScore = -1e9;
    for (let i = 0; i < validCoverPoints.length; i++) {
      const [cx, cz] = validCoverPoints[i];
      if (Math.hypot(cx, cz) > zoneRadius - 2) continue;
      const distBot = Math.hypot(cx - bx, cz - bz);
      if (distBot > 16) continue;
      _covO.set(cx, 1.35, cz);
      _covD.set(threatX - cx, threatY + 1.3 - 1.35, threatZ - cz);
      const len = _covD.length() || 1;
      _covD.divideScalar(len);
      const occluded = wallT(_covO, _covD, len) < len - 0.5;
      const score = (occluded ? 20 : 0) - distBot * 1.25;
      if (score > bestScore) {
        bestScore = score;
        bestPt = [cx, cz];
      }
    }
    return bestPt;
  };

  return {
    update(dt, t, simDt) {
      if (ended) return;

      damageFlash = Math.max(0, damageFlash - dt * 1.8);
      if (hitT > 0) hitT = Math.max(0, hitT - dt);
      if (jumpPadCd > 0) jumpPadCd = Math.max(0, jumpPadCd - dt);

      jumpPadRings.forEach((ring, idx) => {
        ring.position.y = 0.26 + Math.sin(t * 5 + idx) * 0.06;
        ring.scale.setScalar(0.95 + Math.sin(t * 4 + idx) * 0.08);
      });

      // Handle Buy Shop Toggle & Purchases cleanly
      if (input.justPressed.toggleShop || input.keys.KeyB) {
        if (input.justPressed.toggleShop) {
          if (clash.phase === 'BUY') {
            shopOpen = !shopOpen;
            if (shopOpen) {
              cancelActiveEmote(0.1);
              if (document.pointerLockElement) document.exitPointerLock();
            }
            sfx.click();
          } else {
            callbacks.onBannerMsg('الشراء متاح في مرحلة التحضير فقط!');
          }
        }
      }
      if (input.justPressed.buyItem) {
        handleClashPurchase(input.justPressed.buyItem);
      }

      // Handle Fortnite-style In-Match Emote Trigger & Stop
      if (input.justPressed.stopEmote) {
        cancelActiveEmote(0.12);
      }
      if (
        typeof input.justPressed.playEmoteIdx === 'number' &&
        pl.alive &&
        !pl.knocked &&
        !shopOpen &&
        !ended
      ) {
        const idx = input.justPressed.playEmoteIdx;
        const em = EMOTES[idx];
        if (em) {
          if (activeEmoteIdx === idx) {
            cancelActiveEmote(0.12);
          } else {
            activeEmoteIdx = idx;
            emoteElapsed = 0;
            emoteVfxTimer = 0.08;
            emoteOrbitYaw = 0.56;
            emoteCamInit = false;
            adsToggle = false;
            ads = 0;
            if (document.pointerLockElement) document.exitPointerLock();
            sfx.playEmoteTrack(em.style, em.audioUrl, {
              loop: true,
              volume: 0.78,
              durationSec: em.durationSec,
            });
            particles.emit(pl.x, pl.y + 0.75, pl.z, em.c || 0xffd54f, 10, 4.2, 3.8, 0.5, 0.45);
          }
        }
      }

      const ctrlCfg = callbacks.getSave().controllerCfg ?? DEFAULT_CONTROLLER_CFG;
      let sn = (callbacks.getSave().sens ?? 1) * (1 - ads * 0.55);
      lk.x += shopOpen ? 0 : input.lookDx;
      lk.y += shopOpen ? 0 : input.lookDy;
      const ax = lk.x * Math.min(1, dt * 25);
      const ay = lk.y * Math.min(1, dt * 25);
      lk.x -= ax;
      lk.y -= ay;

      const padAimMag = Math.hypot(input.aimX, input.aimY);
      const isTouchCapable =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

      if (
        !shopOpen &&
        (isTouchCapable || (input.controllerActive && ctrlCfg.aimAssist)) &&
        (Math.abs(ax) > 0.01 || Math.abs(ay) > 0.01 || padAimMag > 0.01)
      ) {
        _camFwd.set(
          Math.sin(pl.yaw) * Math.cos(pl.pit),
          Math.sin(pl.pit),
          Math.cos(pl.yaw) * Math.cos(pl.pit)
        );
        for (let bi = 0; bi < bots.length; bi++) {
          const b = bots[bi];
          if (!b.alive || b.team === 'blue') continue;
          _toBot.set(b.x - pl.x, b.y + 1.15 - (pl.y + 1.6), b.z - pl.z);
          const dBot = _toBot.length();
          if (dBot > 1 && dBot < 46) {
            _toBot.divideScalar(dBot);
            if (_camFwd.dot(_toBot) > 0.9945) {
              sn *= padAimMag > 0.01 ? 0.62 : 0.78;
              break;
            }
          }
        }
      }

      if (!shopOpen && activeEmoteIdx === null) {
        pl.yaw -= ax * 0.006 * sn + input.aimX * 2.85 * sn * dt;
        pl.pit = clamp(pl.pit - ay * 0.004 * sn - input.aimY * 1.95 * sn * dt, -1.3, 1.3);
      }

      if (simDt <= 0) return;

      if (equipT > 0) equipT = Math.max(0, equipT - simDt);
      if (overdriveLeft > 0) overdriveLeft = Math.max(0, overdriveLeft - simDt);

      spawnPadShaderMat.uniforms.uTime.value = t;
      blueBarrier.mat.uniforms.uTime.value = t;
      redBarrier.mat.uniforms.uTime.value = t;
      zoneShaderMat.uniforms.uTime.value = t;

      // Phase Progression (BUY -> COMBAT -> ROUND_END)
      if (clash.phase === 'BUY') {
        buyTimeLeft -= simDt;
        if (buyTimeLeft <= 0) {
          clash.phase = 'COMBAT';
          shopOpen = false;
          blueBarrier.group.visible = false;
          redBarrier.group.visible = false;
          sfx.whistle();
          callbacks.onBannerMsg(`الجولة ${clash.round} — اشتباك!`);
        }
      } else if (clash.phase === 'COMBAT') {
        combatTimeLeft -= simDt;
        zoneRadius = computeSafeZoneRadius(combatTimeLeft);
        zoneWallMesh.scale.set(zoneRadius, 1, zoneRadius);
        zoneFloorRing.scale.setScalar(zoneRadius);
        zoneShaderMat.uniforms.uRadius.value = zoneRadius;
        const shrinking = combatTimeLeft < 37.5;
        zoneShaderMat.uniforms.uColor.value.setHex(shrinking ? 0xff453a : 0x00e5ff);
        zoneFloorRingMat.color.setHex(shrinking ? 0xff453a : 0x00e5ff);
        zoneFloorRingMat.opacity = shrinking ? 0.58 + Math.sin(t * 7) * 0.22 : 0.45;

        if (combatTimeLeft <= 0) {
          const blueAlive = countAlive('blue');
          const redAlive = countAlive('red');
          triggerRoundEnd(
            blueAlive >= redAlive ? 'blue' : 'red',
            blueAlive >= redAlive ? 'انتهى الوقت — فاز الأزرق!' : 'انتهى الوقت — فاز الأحمر!'
          );
        }
      } else if (clash.phase === 'ROUND_END') {
        roundEndTimer -= simDt;
        if (roundEndTimer <= 0) {
          const lastWinner: ClashTeam =
            countStanding('red') === 0 || (combatTimeLeft <= 0 && countAlive('blue') >= countAlive('red'))
              ? 'blue'
              : 'red';
          clash.hp = pl.hp;
          clash.armor = pl.armor;
          clash.primaryWepIdx = w;
          const res = resolveClashRoundEnd(clash, lastWinner, pl.alive);
          clash = res.state;
          if (res.matchOver) {
            ended = true;
            const win = res.matchWinner === 'blue';
            if (win) {
              sfx.win();
              sfx.playGoalAnthem({ totalSec: 5.2, holdEndSec: 3.6, volume: 0.68 });
            }
            callbacks.onMatchEnd({
              mode: 'LONEWOLF',
              won: win,
              title: win ? `انتصار كلاش سكواد ${clash.blueRounds}-${clash.redRounds}!` : `هزيمة كلاش سكواد ${clash.blueRounds}-${clash.redRounds}`,
              coins: 35 + kills * 12 + clash.blueRounds * 15 + (win ? 55 : 0),
              gems: win ? 3 : 0,
              metrics: [
                { label: 'النتيجة', value: `${clash.blueRounds} - ${clash.redRounds}` },
                { label: 'عمليات القضاء', value: `${kills}` },
                { label: 'السقوط', value: `${deaths}` },
              ],
            });
            return;
          }
          startNewRound();
        }
      }

      // Player Movement, Safe Zone Damage, Shooting & Teammate Reviving
      if (pl.alive) {
        if (clash.phase === 'COMBAT') {
          if (pl.knocked) {
            pl.bleedHp -= CS_BLEED_DPS * simDt;
            if (pl.bleedHp <= 0) {
              pl.alive = false;
              pl.knocked = false;
              deaths++;
              streak = 0;
              sfx.clang();
              callbacks.onBannerMsg('نفد وقت الإنعاش!');
              checkTeamWipe();
            }
          }
          const zRes = applySafeZoneDamage(
            pl.knocked ? pl.bleedHp : pl.hp,
            Math.hypot(pl.x, pl.z),
            zoneRadius,
            simDt
          );
          pl.outsideZone = zRes.outsideZone;
          if (zRes.outsideZone) {
            if (pl.knocked) pl.bleedHp = zRes.hp;
            else pl.hp = zRes.hp;
            damageFlash = Math.max(damageFlash, 0.42);
            // Single clean HUD pill displays outside-zone alert (avoid duplicate stacked banners)
            if (t - lastZoneWarnAt > 2.2) {
              lastZoneWarnAt = t;
              sfx.tone(190, 0.08, 'sawtooth', 0.06);
            }
            if (zRes.hp <= 0) {
              hurtMe(999);
            }
          }
        } else {
          pl.outsideZone = false;
        }

        const revTarget = findNearestRevivableAlly();
        const wantRevive = Boolean(
          revTarget &&
            clash.phase === 'COMBAT' &&
            (input.held.revive || input.keys.KeyF || input.keys.KeyE || input.held.E)
        );
        if (wantRevive && revTarget) {
          if (pl.revivingBotId !== revTarget.id) {
            pl.revivingBotId = revTarget.id;
            pl.reviveProgress = 0;
          }
          pl.reviveProgress += simDt / CS_REVIVE_DURATION;
          if (pl.reviveProgress >= 1) {
            revTarget.knocked = false;
            revTarget.hp = CS_REVIVE_HP;
            revTarget.bleedHp = 100;
            revTarget.ringMat.color.setHex(0x38bdf8);
            pl.revivingBotId = null;
            pl.reviveProgress = 0;
            clash.cash += 100;
            sfx.pickup();
            callbacks.onBannerMsg(`أنعشت ${revTarget.nm} (+$100)!`);
          }
        } else {
          pl.revivingBotId = null;
          pl.reviveProgress = 0;
        }

        let ix = shopOpen
          ? 0
          : input.joyX +
            input.padJoyX +
            (input.keys.KeyD || input.keys.ArrowRight || input.held.R ? 1 : 0) -
            (input.keys.KeyA || input.keys.ArrowLeft || input.held.L ? 1 : 0);
        let iy = shopOpen
          ? 0
          : input.joyY +
            input.padJoyY +
            (input.keys.KeyW || input.keys.ArrowUp ? 1 : 0) -
            (input.keys.KeyS || input.keys.ArrowDown ? 1 : 0);
        const il = Math.hypot(ix, iy);
        if (il > 1) {
          ix /= il;
          iy /= il;
        }
        const fx = Math.sin(pl.yaw);
        const fz = Math.cos(pl.yaw);
        const rx = -Math.cos(pl.yaw);
        const rz = Math.sin(pl.yaw);

        const deployGlooWall = () => {
          if (glooWallsLeft <= 0 || pl.knocked || shopOpen || clash.phase !== 'COMBAT') return;
          glooWallsLeft -= 1;
          cancelActiveEmote(0.06);
          const dist = 3.15;
          const gx = clamp(pl.x + fx * dist, -SHOOTER_ARENA_HALF + 2, SHOOTER_ARENA_HALF - 2);
          const gz = clamp(pl.z + fz * dist, -SHOOTER_ARENA_HALF + 2, SHOOTER_ARENA_HALF - 2);
          const gy = getFloorY(gx, gz, pl.y + 0.5);

          const group = new THREE.Group();
          group.position.set(gx, gy, gz);
          group.rotation.y = pl.yaw;
          const cols: ArenaColliderBox[] = [];
          const panelSpecs = [
            { lx: -1.12, lz: 0.24, ang: -0.28 },
            { lx: 0, lz: 0, ang: 0 },
            { lx: 1.12, lz: 0.24, ang: 0.28 },
          ];
          const cosY = Math.cos(pl.yaw);
          const sinY = Math.sin(pl.yaw);
          panelSpecs.forEach((ps) => {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.25, 0.24), glooMat);
            panel.position.set(ps.lx, 1.12, ps.lz);
            panel.rotation.y = ps.ang;
            const rim = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.1, 0.28), glooRimMat);
            rim.position.set(ps.lx, 2.24, ps.lz);
            rim.rotation.y = ps.ang;
            group.add(panel, rim);

            const wx = gx + ps.lx * cosY + ps.lz * sinY;
            const wz = gz - ps.lx * sinY + ps.lz * cosY;
            const totalAng = pl.yaw + ps.ang;
            const hw = Math.max(0.28, Math.abs(Math.cos(totalAng)) * 0.62 + Math.abs(Math.sin(totalAng)) * 0.18);
            const hd = Math.max(0.28, Math.abs(Math.sin(totalAng)) * 0.62 + Math.abs(Math.cos(totalAng)) * 0.18);
            const box: ArenaColliderBox = { x: wx, y: gy + 1.12, z: wz, hw, hh: 1.12, hd };
            cols.push(box);
            COL.push(box);
          });
          group.scale.set(0.88, 0.18, 0.88);
          scene.add(group);
          glooWalls.push({ group, cols });
          grid = new SpatialColliderGrid(COL, 4.5);
          particles.spawnShockwave(gx, gy + 0.14, gz, 0x38bdf8, 2.8, 0.26);
          sfx.pickup();
          triggerHaptic(0, 0.35, 0.25, 70);
        };

        if (input.justPressed.deployGlooWall) {
          deployGlooWall();
        }

        // Fast Fortnite / Free Fire movement: Sprint, Crouch, Slide
        slideCd = Math.max(0, slideCd - simDt);
        const crouchHeld =
          !pl.knocked &&
          !shopOpen &&
          Boolean(input.keys.ControlLeft || input.keys.KeyC || input.held.crouch);
        const wantSprint =
          !pl.knocked &&
          !shopOpen &&
          ads < 0.28 &&
          !crouchHeld &&
          slideTimer <= 0 &&
          rl <= 0 &&
          (Boolean(input.keys.ShiftLeft || input.keys.ShiftRight || input.held.sprint) || iy > 0.72) &&
          iy > 0.18;
        isSprinting = wantSprint;

        const groundYPre = getFloorY(pl.x, pl.z, pl.y);
        const onGroundPre = pl.y <= groundYPre + 0.14;
        if (crouchHeld && !prevCrouchHeld && onGroundPre && (sprintBlend > 0.32 || isSprinting) && slideCd <= 0 && il > 0.25) {
          slideTimer = 0.52;
          slideCd = 0.72;
          const mvX = rx * ix + fx * iy;
          const mvZ = rz * ix + fz * iy;
          const mvL = Math.hypot(mvX, mvZ) || 1;
          slideDirX = mvX / mvL;
          slideDirZ = mvZ / mvL;
          pl.vx += slideDirX * 5.0;
          pl.vz += slideDirZ * 5.0;
          sfx.step();
          particles.emit(pl.x, pl.y + 0.16, pl.z, 0xd6b68a, 5, 2.6, 1.4, 0.32, 0.28);
        }
        prevCrouchHeld = crouchHeld;
        if (slideTimer > 0) {
          slideTimer = Math.max(0, slideTimer - simDt);
        }
        isCrouching = crouchHeld || slideTimer > 0;
        crouchBlend += ((isCrouching ? 1 : 0) - crouchBlend) * Math.min(1, simDt * 13);
        sprintBlend += ((isSprinting ? 1 : 0) - sprintBlend) * Math.min(1, simDt * 10);

        const baseSp = pl.knocked
          ? 2.4
          : (overdriveLeft > 0 ? 8.8 : 6.9) *
            (1 + sprintBlend * 0.22) *
            (crouchHeld && slideTimer <= 0 ? 0.62 : 1) *
            (1 - ads * 0.38);
        const moveScale = slideTimer > 0 ? 0.42 : 1;
        pl.x += ((rx * ix + fx * iy) * baseSp * moveScale + pl.vx) * simDt;
        pl.z += ((rz * ix + fz * iy) * baseSp * moveScale + pl.vz) * simDt;
        const damp = slideTimer > 0 ? 2.1 : 3.5;
        pl.vx *= Math.exp(-damp * simDt);
        pl.vz *= Math.exp(-damp * simDt);
        pushB(pl, 0.72);
        if (clash.phase === 'BUY') {
          pl.z = Math.max(CS_SPAWN_BARRIER_Z + 0.9, pl.z);
        }

        const groundY = getFloorY(pl.x, pl.z, pl.y);
        if (!pl.knocked && jumpPadCd <= 0) {
          const hitPad = resolveJumpPadHit(pl);
          if (hitPad && pl.y <= groundY + 0.5) {
            jumpPadCd = 0.7;
            pl.vy = hitPad.boostY;
            pl.vx = hitPad.dirX * hitPad.boostHoriz;
            pl.vz = hitPad.dirZ * hitPad.boostHoriz;
            sfx.jumpPad();
            triggerHaptic(0, 0.5, 0.5, 110);
            particles.spawnShockwave(hitPad.x, 0.3, hitPad.z, 0x00e5ff, 3.2, 0.34);
          }
        }
        // Coyote time + Jump buffer for responsive ramp & ledge jumping
        if (pl.y <= groundY + 0.08) {
          coyoteT = 0.14;
        } else {
          coyoteT = Math.max(0, coyoteT - simDt);
        }
        if (!pl.knocked && !shopOpen && input.justPressed.A) {
          jumpBufT = 0.12;
          if (slideTimer > 0) slideTimer = 0; // Slide-jump cancel!
        } else {
          jumpBufT = Math.max(0, jumpBufT - simDt);
        }
        if (!pl.knocked && !shopOpen && jumpBufT > 0 && coyoteT > 0) {
          pl.vy = 7.35;
          jumpBufT = 0;
          coyoteT = 0;
          sfx.jump();
        }
        // Subtle mantle/vault boost when pressing forward + jump into a crate/ledge
        if (!pl.knocked && !shopOpen && pl.y > groundY + 0.08 && iy > 0.25 && (input.held.A || jumpBufT > 0) && pl.vy > -3.5) {
          const aheadY = getFloorY(pl.x + fx * 0.98, pl.z + fz * 0.98, pl.y + 1.0);
          if (aheadY - pl.y > 0.45 && aheadY - pl.y < 1.48) {
            pl.vy = Math.max(pl.vy, 6.25);
          }
        }
        pl.vy -= 18.5 * simDt;
        pl.y = Math.max(groundY, pl.y + pl.vy * simDt);
        if (pl.y <= groundY + 0.001) pl.vy = 0;
        hitHeadT = Math.max(0, hitHeadT - dt);
        plCrawlNorm = pl.knocked ? clamp(il, 0, 1) : 0;

        if (!pl.knocked && il > 0.1 && pl.y <= groundY + 0.05 && slideTimer <= 0) {
          stepT += simDt;
          bob += simDt * (overdriveLeft > 0 ? 11.8 : 9.2 + sprintBlend * 3.1);
          const stepInterval = sprintBlend > 0.5 ? 0.26 : 0.34;
          if (stepT > stepInterval) {
            stepT = 0;
            sfx.step();
          }
        }

        // Pop-in scale settle for newly deployed Gloo Walls
        for (let gi = 0; gi < glooWalls.length; gi++) {
          const gg = glooWalls[gi].group;
          if (gg.scale.y < 0.999) {
            const k = Math.min(1, simDt * 18);
            gg.scale.x += (1 - gg.scale.x) * k;
            gg.scale.y += (1 - gg.scale.y) * k;
            gg.scale.z += (1 - gg.scale.z) * k;
          }
        }

        if (!pl.knocked) {
          if (
            input.justPressed.weaponIdx !== null &&
            input.justPressed.weaponIdx < FPS_WEAPONS.length &&
            ownedWeapons.has(input.justPressed.weaponIdx)
          ) {
            cancelActiveEmote(0.08);
            setW(input.justPressed.weaponIdx);
          } else if (input.justPressed.D) {
            cancelActiveEmote(0.08);
            cycleOwnedWeapon(1);
          } else if (input.justPressed.prevWeapon) {
            cancelActiveEmote(0.08);
            cycleOwnedWeapon(-1);
          }
          if (!wantRevive && (input.justPressed.E || input.keys.KeyR) && rl <= 0) {
            cancelActiveEmote(0.08);
            startRl();
          }
          if (rl > 0) {
            rl -= simDt;
            if (rl <= 0) am[w] = FPS_WEAPONS[w].mag;
          } else if (am[w] <= 0) {
            startRl();
          }
          fc -= simDt;
          if (!shopOpen && !wantRevive && input.held.B) {
            cancelActiveEmote(0.06);
            if (rl <= 0 && fc <= 0 && am[w] > 0) shoot();
          }
        }

        if (activeEmoteIdx !== null) {
          if (il > 0.15 || input.justPressed.A || input.held.B || pl.knocked || !pl.alive || shopOpen) {
            cancelActiveEmote(0.1);
          }
        }
      }

      // Scope / ADS Toggle (tap/click once ON, again OFF)
      if ((input.justPressed.toggleAds || input.justPressed.C) && pl.alive && !pl.knocked && !shopOpen) {
        cancelActiveEmote(0.08);
        adsToggle = !adsToggle;
        sfx.click();
      }
      if (!pl.alive || pl.knocked || shopOpen) {
        adsToggle = false;
        cancelActiveEmote(0.08);
      }

      // Update Spectate emote timer
      spectateEmoteT = Math.max(0, spectateEmoteT - dt);

      // Camera: 1st-Person alive, 3rd-Person orbit when KNOCKED (Free Fire crawl), Enhanced Spectate when eliminated
      ads += ((adsToggle && pl.alive && !pl.knocked && !shopOpen ? 1 : 0) - ads) * Math.min(1, simDt * 13);
      const desiredNear = pl.alive && !pl.knocked && activeEmoteIdx === null ? 0.06 : prevCamNear;
      const fv = 75 + sprintBlend * 5.2 + (slideTimer > 0 ? 3.0 : 0) - ads * (75 - FPS_WEAPONS[w].zm);
      if (Math.abs(camera.fov - fv) > 0.1 || Math.abs(camera.near - desiredNear) > 0.001) {
        camera.fov = fv;
        camera.near = desiredNear;
        camera.updateProjectionMatrix();
      }
      kick = Math.max(0, kick - simDt * 3);
      if (pl.alive && !pl.knocked && activeEmoteIdx !== null) {
        const em = EMOTES[activeEmoteIdx];
        if (em) {
          emoteElapsed += dt;
          emoteVfxTimer -= dt;
          emoteOrbitYaw -= ax * 0.005 + input.aimX * 1.9 * dt;
          const danceT = em.audioUrl ? sfx.getEmoteTrackTime(emoteElapsed) : emoteElapsed;
          playerBody.visible = true;
          plKnockRing.visible = false;
          playerBody.position.set(pl.x, pl.y, pl.z);
          playerBody.rotation.set(0, pl.yaw, 0);
          playerBody.scale.set(1.08, 1.24, 1.08);
          poseCelebrationBean(playerBody, em.style, danceT);
          if (emoteVfxTimer <= 0) {
            emoteVfxTimer = 0.48;
            const ringAng = Math.random() * Math.PI * 2;
            particles.emit(
              pl.x + Math.cos(ringAng) * 0.95,
              pl.y + 0.35 + Math.random() * 1.1,
              pl.z + Math.sin(ringAng) * 0.95,
              em.c || 0xffd54f,
              2,
              2.2,
              2.4,
              0.42,
              0.38
            );
          }
          // 3rd-person showcase camera orbiting cleanly in front of hero
          const frontYaw = pl.yaw + emoteOrbitYaw;
          const dist = em.style === 'backflip' || em.style === 'balltricks' ? 4.6 : 4.05;
          const desiredCamX = pl.x + Math.sin(frontYaw) * dist;
          const desiredCamZ = pl.z + Math.cos(frontYaw) * dist;
          const desiredCamY = pl.y + 1.88;
          if (!emoteCamInit) {
            camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
            emoteCamInit = true;
          } else {
            camera.position.lerp(_camFwd.set(desiredCamX, desiredCamY, desiredCamZ), Math.min(1, dt * 8));
          }
          camera.lookAt(pl.x, pl.y + 1.15, pl.z);
        } else {
          cancelActiveEmote(0.05);
        }
      } else if (pl.alive && !pl.knocked) {
        playerBody.visible = false;
        plKnockRing.visible = true;
        const eyeH = 1.6 - crouchBlend * 0.56;
        camera.position.set(pl.x, pl.y + eyeH + Math.sin(bob) * (0.04 + sprintBlend * 0.025) * (1 - crouchBlend * 0.6), pl.z);
        if (shake > 0) {
          shake = Math.max(0, shake - simDt);
          camera.position.x += (Math.random() - 0.5) * shake;
          camera.position.y += (Math.random() - 0.5) * shake;
        }
        const slideRoll = slideTimer > 0 ? -0.072 * (slideTimer / 0.52) : 0;
        camera.rotation.set(pl.pit + kick * 0.1, pl.yaw + Math.PI, slideRoll);
      } else if (pl.alive && pl.knocked) {
        // Show local player's 3D body in Free Fire hands-and-knees crawl pose!
        playerBody.visible = true;
        playerBody.position.set(pl.x, pl.y, pl.z);
        playerBody.rotation.set(0, pl.yaw, 0);
        poseKnockedBean(playerBody, null, t, plCrawlNorm);
        plKnockRing.scale.setScalar(1 + Math.sin(t * 9) * 0.16);
        const camBack = 4.2;
        const desiredCamX = pl.x - Math.sin(pl.yaw) * camBack;
        const desiredCamZ = pl.z - Math.cos(pl.yaw) * camBack;
        const desiredCamY = pl.y + 2.45 + Math.max(0, -pl.pit * 0.8);
        camera.position.lerp(_camFwd.set(desiredCamX, desiredCamY, desiredCamZ), Math.min(1, dt * 8));
        camera.lookAt(pl.x, pl.y + 0.58, pl.z);
      } else {
        playerBody.visible = false;
        const specMates = bots.filter((b) => b.team === 'blue' && b.alive);
        const specList = specMates.length > 0 ? specMates : bots.filter((b) => b.alive);
        if (specList.length > 0) {
          if (input.justPressed.spectatePrev) {
            spectateIdx = (spectateIdx - 1 + specList.length) % specList.length;
            sfx.click();
          } else if (input.justPressed.spectateNext) {
            spectateIdx = (spectateIdx + 1) % specList.length;
            sfx.click();
          }
          spectateIdx = ((spectateIdx % specList.length) + specList.length) % specList.length;
          const specTarget = specList[spectateIdx];
          if (input.justPressed.spectateLike) {
            spectateLikes++;
            sfx.pickup();
            particles.emit(specTarget.x, specTarget.y + 1.9, specTarget.z, 0xf43f5e, 10, 4.5, 6, 0.72, 1.05);
            particles.emit(specTarget.x, specTarget.y + 2.0, specTarget.z, 0xffd54f, 6, 4.0, 5, 0.65, 0.9);
          }
          if (input.justPressed.spectateEmote) {
            spectateEmote = input.justPressed.spectateEmote;
            spectateEmoteT = 2.2;
            sfx.emote(spectateEmote);
            particles.emit(specTarget.x, specTarget.y + 2.05, specTarget.z, 0x38bdf8, 8, 4.2, 6, 0.6, 0.95);
          }
          // Orbit spectate camera smoothly using touch drag / mouse look
          spectateYawOff -= input.lookDx * 0.0055;
          spectatePitchOff = clamp(spectatePitchOff + input.lookDy * 0.0038, -0.15, 0.92);
          input.lookDx = 0;
          input.lookDy = 0;
          const camYaw = specTarget.yaw + spectateYawOff;
          const camDist = 4.6;
          const camH = 1.9 + spectatePitchOff * 3.4;
          camera.position.lerp(
            _camFwd.set(
              specTarget.x - Math.sin(camYaw) * camDist,
              specTarget.y + camH,
              specTarget.z - Math.cos(camYaw) * camDist
            ),
            Math.min(1, dt * 7.5)
          );
          camera.lookAt(specTarget.x, specTarget.y + 1.18, specTarget.z);
        }
      }

      if (vm) {
        vmIdlePhase += simDt;
        vm.visible = pl.alive && !pl.knocked && activeEmoteIdx === null && !(ads > 0.72 && w === 3);
        const adsInv = 1 - ads * 0.82;
        const idleX = Math.sin(vmIdlePhase * 1.65) * 0.0045 * adsInv;
        const idleY = Math.cos(vmIdlePhase * 3.3) * 0.0032 * adsInv;
        const swayX = clamp(-ax * 0.0025, -0.028, 0.028);
        const swayY = clamp(ay * 0.002, -0.022, 0.022);
        const equipDrop = equipT > 0 ? Math.sin((equipT / 0.22) * Math.PI * 0.5) * 0.18 : 0;
        const sprintCant = sprintBlend * (1 - ads);
        const slideTilt = slideTimer > 0 ? slideTimer / 0.52 : 0;
        const reloadDur = Math.max(0.1, FPS_WEAPONS[w].rl);
        const reloadU = rl > 0 ? clamp(1 - rl / reloadDur, 0, 1) : 0;
        const reloadArc = rl > 0 ? Math.sin(reloadU * Math.PI) : 0;
        const bobScale = (1 + sprintBlend * 0.65) * (1 - ads * 0.78) * (slideTimer > 0 ? 0.2 : 1);
        vm.position.set(
          0.23 - ads * 0.23 - sprintCant * 0.045 + Math.sin(bob) * 0.011 * bobScale + idleX + swayX,
          -0.155 + ads * 0.045 - reloadArc * 0.16 - equipDrop - sprintCant * 0.032 + Math.sin(bob * 2) * 0.0085 * bobScale + idleY + swayY,
          -0.34 + ads * 0.1 + kick * 0.1 + sprintCant * 0.02
        );
        vm.rotation.set(
          kick * 0.5 - reloadArc * 0.58 - equipDrop * 1.8 - sprintCant * 0.08 + swayY * 1.4,
          -swayX * 1.8 + sprintCant * 0.2,
          Math.sin(bob) * 0.022 * bobScale + sprintCant * 0.24 + slideTilt * 0.22 - reloadArc * 0.28
        );
        // Guarantee FPS weapon viewmodel never clips into walls even when pressed directly against cover
        if (!vm.userData.noClipApplied) {
          vm.userData.noClipApplied = true;
          vm.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (!m.isMesh || !m.material) return;
            m.renderOrder = obj === mf ? 1000 : 999;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => {
              mat.depthTest = false;
            });
          });
        }
      }

      explosiveBarrels.forEach((bar) => {
        if (bar.respawnTimer > 0) {
          bar.respawnTimer -= simDt;
          if (bar.respawnTimer <= 0) bar.g.visible = true;
        }
      });

      let activeRedAttackers = bots.filter((b) => b.team === 'red' && b.alive && !b.knocked && b.telegraph > 0).length;

      // Update all 7 Clash Squad Bots (3 Blue Allies + 4 Red Enemies)
      bots.forEach((b) => {
        if (!b.alive) {
          if (b.koTimer > 0) {
            b.koTimer -= simDt;
            const p = clamp(1 - b.koTimer / 0.35, 0, 1);
            b.g.rotation.x = -p * 1.45;
            b.g.position.y = b.y - p * 0.25;
            b.g.scale.set(1.08 * (1 - p * 0.35), 1.24 * (1 - p * 0.35), 1.08 * (1 - p * 0.35));
            if (b.koTimer <= 0) b.g.visible = false;
          }
          return;
        }

        b.hurtAge += simDt;
        b.recoil = Math.max(0, b.recoil - simDt * 2.4);
        if (b.hopCd > 0) b.hopCd -= simDt;

        // During BUY phase: stay cleanly behind team barrier holding weapon ready
        if (clash.phase === 'BUY') {
          b.y = getFloorY(b.x, b.z);
          b.g.position.set(b.x, b.y, b.z);
          b.yaw = b.team === 'blue' ? Math.PI : 0;
          b.g.rotation.set(0, b.yaw, 0);
          poseShooterBean(b.g, b.weaponRig, 0.04, false, t + b.id, b.recoil, false);
          return;
        }

        // Safe Zone damage tick for bots
        if (clash.phase === 'COMBAT') {
          const zBot = applySafeZoneDamage(
            b.knocked ? b.bleedHp : b.hp,
            Math.hypot(b.x, b.z),
            zoneRadius,
            simDt
          );
          if (zBot.outsideZone) {
            if (b.knocked) b.bleedHp = zBot.hp;
            else b.hp = zBot.hp;
            if (zBot.hp <= 0) {
              if (b.knocked) {
                eliminateBot(b, _botEye.set(b.x, b.y + 0.8, b.z), false);
                return;
              }
              b.knocked = true;
              b.bleedHp = 100;
              b.ringMat.color.setHex(0xffca28);
            }
          }
        }

        // Knocked state (Free Fire hands-and-knees crawl toward nearest alive teammate + bleed out)
        if (b.knocked) {
          b.bleedHp -= CS_BLEED_DPS * simDt;
          if (b.bleedHp <= 0) {
            eliminateBot(b, _botEye.set(b.x, b.y + 0.6, b.z), false);
            return;
          }
          let crawlX = 0;
          let crawlZ = 0;
          let bestMateDist = 1e9;
          if (b.team === 'blue' && pl.alive && !pl.knocked) {
            const dPl = Math.hypot(pl.x - b.x, pl.z - b.z);
            if (dPl < bestMateDist && dPl > 1.8) {
              bestMateDist = dPl;
              crawlX = (pl.x - b.x) / dPl;
              crawlZ = (pl.z - b.z) / dPl;
            }
          }
          for (let mi = 0; mi < bots.length; mi++) {
            const mate = bots[mi];
            if (mate === b || mate.team !== b.team || !mate.alive || mate.knocked) continue;
            const dM = Math.hypot(mate.x - b.x, mate.z - b.z);
            if (dM < bestMateDist && dM > 1.8) {
              bestMateDist = dM;
              crawlX = (mate.x - b.x) / dM;
              crawlZ = (mate.z - b.z) / dM;
            }
          }
          const hasCrawlTarget = crawlX !== 0 || crawlZ !== 0;
          if (hasCrawlTarget) {
            b.yaw += wrapAngle(Math.atan2(crawlX, crawlZ) - b.yaw) * Math.min(1, simDt * 5.0);
            b.x += crawlX * 1.45 * simDt;
            b.z += crawlZ * 1.45 * simDt;
            pushB(b, 0.6);
            b.y = getFloorY(b.x, b.z);
          }
          b.g.position.set(b.x, b.y, b.z);
          b.g.scale.set(1.08, 1.08, 1.08);
          b.g.rotation.set(0, b.yaw, 0);
          poseKnockedBean(b.g, b.weaponRig, t + b.id, hasCrawlTarget ? 1.0 : 0.06);
          b.ringMesh.scale.setScalar(1 + Math.sin(t * 9) * 0.18);
          return;
        }

        b.ringMesh.scale.setScalar(1);
        b.g.scale.x += (1.08 - b.g.scale.x) * Math.min(1, simDt * 12);
        b.g.scale.z += (1.08 - b.g.scale.z) * Math.min(1, simDt * 12);
        b.g.rotation.x += (0 - b.g.rotation.x) * Math.min(1, simDt * 12);

        // Smart revive guard: only revive nearby teammates (<11m) when not actively pinned under close enemy fire!
        let enemyCloseThreat = false;
        if (b.team === 'red' && pl.alive && !pl.knocked && Math.hypot(pl.x - b.x, pl.z - b.z) < 12) {
          enemyCloseThreat = true;
        }
        if (!enemyCloseThreat) {
          for (let ti = 0; ti < bots.length; ti++) {
            const foe = bots[ti];
            if (foe.team === b.team || !foe.alive || foe.knocked) continue;
            if (Math.hypot(foe.x - b.x, foe.z - b.z) < 11.5) {
              enemyCloseThreat = true;
              break;
            }
          }
        }
        let rescueBot: ClashBot | null = null;
        let rescuePlayer = false;
        let bestRescueDist = enemyCloseThreat ? 0 : 11.0;
        if (!enemyCloseThreat && b.team === 'blue' && pl.alive && pl.knocked) {
          const dp = Math.hypot(pl.x - b.x, pl.z - b.z);
          if (dp < bestRescueDist) {
            bestRescueDist = dp;
            rescuePlayer = true;
          }
        }
        if (!enemyCloseThreat) {
          for (let ti = 0; ti < bots.length; ti++) {
            const mate = bots[ti];
            if (mate === b || mate.team !== b.team || !mate.alive || !mate.knocked) continue;
            const dm = Math.hypot(mate.x - b.x, mate.z - b.z);
            if (dm < bestRescueDist) {
              bestRescueDist = dm;
              rescueBot = mate;
              rescuePlayer = false;
            }
          }
        }

        if (rescuePlayer && bestRescueDist <= 3.0) {
          b.reviveProgress += simDt / CS_REVIVE_DURATION;
          b.yaw += wrapAngle(Math.atan2(pl.x - b.x, pl.z - b.z) - b.yaw) * Math.min(1, simDt * 9);
          b.g.rotation.y = b.yaw;
          poseShooterBean(b.g, b.weaponRig, 0, false, t + b.id, b.recoil, true);
          if (b.reviveProgress >= 1) {
            pl.knocked = false;
            pl.hp = CS_REVIVE_HP;
            pl.bleedHp = 100;
            b.reviveProgress = 0;
            sfx.pickup();
            callbacks.onBannerMsg(`أنعشك ${b.nm}!`);
          }
          return;
        }
        if (rescueBot && bestRescueDist <= 3.0) {
          b.reviveProgress += simDt / CS_REVIVE_DURATION;
          b.yaw += wrapAngle(Math.atan2(rescueBot.x - b.x, rescueBot.z - b.z) - b.yaw) * Math.min(1, simDt * 9);
          b.g.rotation.y = b.yaw;
          poseShooterBean(b.g, b.weaponRig, 0, false, t + b.id, b.recoil, true);
          if (b.reviveProgress >= 1) {
            rescueBot.knocked = false;
            rescueBot.hp = CS_REVIVE_HP;
            rescueBot.bleedHp = 100;
            rescueBot.ringMat.color.setHex(rescueBot.team === 'blue' ? 0x38bdf8 : 0xff3d3d);
            b.reviveProgress = 0;
          }
          return;
        }
        b.reviveProgress = 0;

        // Pick closest enemy target (standing targets prioritized over knocked)
        let tgtType: 'player' | 'bot' | null = null;
        let tgtBot: ClashBot | undefined;
        let tgtX = 0;
        let tgtY = 0;
        let tgtZ = 0;
        let tgtScore = 1e9;

        if (b.team === 'red' && pl.alive) {
          const dp = Math.hypot(pl.x - b.x, pl.z - b.z) + (pl.knocked ? 12 : 0);
          if (dp < tgtScore) {
            tgtScore = dp;
            tgtType = 'player';
            tgtX = pl.x;
            tgtY = pl.y;
            tgtZ = pl.z;
          }
        }
        for (let ei = 0; ei < bots.length; ei++) {
          const opp = bots[ei];
          if (opp.team === b.team || !opp.alive) continue;
          const distOpp = Math.hypot(opp.x - b.x, opp.z - b.z) + (opp.knocked ? 12 : 0);
          if (distOpp < tgtScore) {
            tgtScore = distOpp;
            tgtType = 'bot';
            tgtBot = opp;
            tgtX = opp.x;
            tgtY = opp.y;
            tgtZ = opp.z;
          }
        }

        if (!tgtType) return;

        const dx = tgtX - b.x;
        const dz = tgtZ - b.z;
        const dd = Math.hypot(dx, dz) || 1;
        _botEye.set(b.x, b.y + 1.45, b.z);
        _botDir.set(dx, tgtY + 1.25 - (b.y + 1.45), dz);
        const len = _botDir.length() || 1;
        _botDir.divideScalar(len);
        const see = clash.phase === 'COMBAT' && len < 54 && wallT(_botEye, _botDir, len) >= len - 0.35;

        if (b.telegraph > 0) {
          b.telegraph -= simDt;
          if (b.telegraph <= 0 && see) {
            botShootTarget(b, _botEye, _botDir, len, tgtType, tgtBot);
            // Queue realistic multi-round bursts for automatic weapons (MP5, G18-S, SCAR-L)
            const totalBurst = b.wepIdx === 1 ? 5 : b.wepIdx === 0 || b.wepIdx === 4 ? 3 : 1;
            b.burstLeft = Math.max(0, totalBurst - 1);
            b.burstCd = b.wepIdx === 1 ? 0.085 : 0.13;
          }
        } else if (b.burstLeft > 0) {
          if (see) {
            b.burstCd -= simDt;
            if (b.burstCd <= 0) {
              botShootTarget(b, _botEye, _botDir, len, tgtType, tgtBot);
              b.burstLeft -= 1;
              b.burstCd = b.wepIdx === 1 ? 0.085 : 0.13;
            }
          } else {
            b.burstLeft = 0;
          }
        }

        const outsideSafe = Math.hypot(b.x, b.z) > zoneRadius - 3.0;
        const decision = chooseBotTacticalAction({
          hp: b.hp,
          maxHp: b.maxHp,
          distToPlayer: len,
          canSeePlayer: see,
          elapsedSinceHurt: b.hurtAge,
          archetype: b.archetype,
        });

        let mxv = 0;
        let mzv = 0;
        b.t -= simDt;
        if (b.t <= 0) {
          b.t = 0.5 + Math.random() * 0.42;
          b.wsd = Math.random() < 0.5 ? -1 : 1;
          if (outsideSafe) {
            const navCenter = findNextNavTarget(b.x, b.z, 0, 0);
            b.tx = navCenter.x;
            b.tz = navCenter.z;
          } else if (rescuePlayer) {
            const nav = findNextNavTarget(b.x, b.z, pl.x, pl.z);
            b.tx = nav.x;
            b.tz = nav.z;
          } else if (rescueBot) {
            const nav = findNextNavTarget(b.x, b.z, rescueBot.x, rescueBot.z);
            b.tx = nav.x;
            b.tz = nav.z;
          } else if (decision === 'cover') {
            const cp = findBestCoverPoint(b.x, b.z, tgtX, tgtY, tgtZ);
            if (cp) {
              b.tx = cp[0];
              b.tz = cp[1];
            } else {
              const nav = findNextNavTarget(b.x, b.z, 0, 0);
              b.tx = nav.x;
              b.tz = nav.z;
            }
          } else if (!see) {
            const goalX = b.archetype === 'flanker' ? tgtX + b.wsd * 13 : tgtX;
            const goalZ = b.archetype === 'flanker' ? tgtZ - b.wsd * 13 : tgtZ;
            const nav = findNextNavTarget(b.x, b.z, goalX, goalZ);
            b.tx = nav.x;
            b.tz = nav.z;
          }
        }

        let targetYaw = b.yaw;
        const speedBoost = 1.18;
        if (outsideSafe || rescuePlayer || rescueBot || decision === 'cover') {
          const destX = rescuePlayer ? pl.x : rescueBot ? rescueBot.x : b.tx;
          const destZ = rescuePlayer ? pl.z : rescueBot ? rescueBot.z : b.tz;
          const wx = destX - b.x;
          const wz = destZ - b.z;
          const wd = Math.hypot(wx, wz) || 1;
          if (wd > 1.0) {
            mxv = (wx / wd) * 5.0 * speedBoost;
            mzv = (wz / wd) * 5.0 * speedBoost;
          }
          targetYaw = see && !outsideSafe ? Math.atan2(dx, dz) : Math.atan2(wx, wz);
        } else if (see) {
          if (decision === 'retreat') {
            mxv = -(dx / dd) * 3.8 - (dz / dd) * b.wsd * 2.9;
            mzv = -(dz / dd) * 3.8 + (dx / dd) * b.wsd * 2.9;
          } else if (decision === 'flank') {
            mxv = (dx / dd) * 2.3 - (dz / dd) * b.wsd * 4.4;
            mzv = (dz / dd) * 2.3 + (dx / dd) * b.wsd * 4.4;
          } else if (decision === 'advance') {
            mxv = (dx / dd) * 4.7 - (dz / dd) * b.wsd * 2.2;
            mzv = (dz / dd) * 4.7 + (dx / dd) * b.wsd * 2.2;
          } else {
            mxv = -(dz / dd) * b.wsd * 3.9;
            mzv = (dx / dd) * b.wsd * 3.9;
          }
          mxv *= speedBoost;
          mzv *= speedBoost;
          targetYaw = Math.atan2(dx, dz);
          b.fc -= simDt;
          if (b.fc <= 0 && b.telegraph <= 0 && b.burstLeft <= 0) {
            if (b.team === 'blue' || activeRedAttackers < 3) {
              if (b.team === 'red') activeRedAttackers++;
              b.telegraph = b.archetype === 'kiter' ? 0.34 : 0.22;
              b.fc = b.archetype === 'kiter' ? 1.25 : 0.9 + Math.random() * 0.45;
            } else {
              b.fc = 0.22;
            }
          }
        } else {
          const wx = b.tx - b.x;
          const wz = b.tz - b.z;
          const wd = Math.hypot(wx, wz) || 1;
          if (wd < 2.2) b.t = 0;
          mxv = (wx / wd) * 4.7 * speedBoost;
          mzv = (wz / wd) * 4.7 * speedBoost;
          targetYaw = Math.atan2(wx, wz);
        }

        // Teammate & enemy separation so bots don't stack/overlap weirdly
        for (let si = 0; si < bots.length; si++) {
          const other = bots[si];
          if (other === b || !other.alive) continue;
          const sdx = b.x - other.x;
          const sdz = b.z - other.z;
          const sd = Math.hypot(sdx, sdz);
          if (sd > 0.01 && sd < 1.65) {
            const pushF = (1.65 - sd) * 5.2;
            mxv += (sdx / sd) * pushF;
            mzv += (sdz / sd) * pushF;
          }
        }

        // Dual-Angle Feeler Obstacle Steering (±35° rays pick the clearer side without ping-ponging)
        const mLen = Math.hypot(mxv, mzv);
        if (mLen > 0.5) {
          const dirX = mxv / mLen;
          const dirZ = mzv / mLen;
          _whO.set(b.x, b.y + 0.9, b.z);
          _whD.set(dirX, 0, dirZ);
          const aheadT = wallT(_whO, _whD, 2.7);
          if (aheadT < 2.4) {
            const ang = Math.atan2(dirX, dirZ);
            const feelAng = 0.62;
            _whD.set(Math.sin(ang + feelAng), 0, Math.cos(ang + feelAng));
            const leftT = wallT(_whO, _whD, 3.6);
            _whD.set(Math.sin(ang - feelAng), 0, Math.cos(ang - feelAng));
            const rightT = wallT(_whO, _whD, 3.6);
            const turnSign = leftT > rightT + 0.25 ? 1 : rightT > leftT + 0.25 ? -1 : b.wsd;
            b.wsd = turnSign;
            const perpX = -dirZ * turnSign * 4.9;
            const perpZ = dirX * turnSign * 4.9;
            mxv = mxv * 0.25 + perpX;
            mzv = mzv * 0.25 + perpZ;
          }
        }

        // Smooth velocity damping prevents jerky snapping and erratic walking
        const velLerp = Math.min(1, simDt * 9.5);
        b.svx += (mxv - b.svx) * velLerp;
        b.svz += (mzv - b.svz) * velLerp;

        b.yaw += wrapAngle(targetYaw - b.yaw) * Math.min(1, simDt * 8.5);
        const ox = b.x;
        const oz = b.z;
        b.x += b.svx * simDt;
        b.z += b.svz * simDt;
        pushB(b, 0.58);
        const targetY = getFloorY(b.x, b.z);
        b.y += (targetY - b.y) * Math.min(1, simDt * 16);
        b.v = Math.hypot(b.x - ox, b.z - oz) / Math.max(simDt, 0.001);

        if (mLen > 1.1 && b.v < 0.75) {
          b.stuckT += simDt;
          if (b.stuckT > 0.42) {
            b.stuckT = 0;
            b.wsd = -b.wsd;
            b.t = 0;
            const randomWp = SHOOTER_WAYPOINTS[(Math.random() * SHOOTER_WAYPOINTS.length) | 0];
            b.tx = randomWp.x;
            b.tz = randomWp.z;
          }
        } else {
          b.stuckT = 0;
        }

        b.dustCd -= simDt;
        if (b.v > 2.2 && b.dustCd <= 0) {
          b.dustCd = 0.28;
          particles.emit(b.x, b.y + 0.12, b.z, 0xd8a86a, 1, 2.2, 4, 0.34, 0.72);
          particles.emitSmoke(b.x, b.y + 0.15, b.z, 0xd6b07c, 1, 1.4, 0.85, 0.46, 0.82);
        }
        b.g.position.set(b.x, b.y, b.z);
        b.g.rotation.y = b.yaw;
        const crouched = decision === 'cover' && b.v < 1.2;
        poseShooterBean(b.g, b.weaponRig, b.v / 5.0, false, t + b.id, b.recoil, crouched);
      });

      pickups.forEach((p) => {
        p.m.rotation.y += simDt * 2.2;
        p.m.position.y = p.baseY + Math.sin(t * 3 + p.x) * 0.12;
        if (p.t > 0) {
          p.t -= simDt;
          p.m.visible = p.t <= 0;
        } else if (pl.alive && !pl.knocked && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.35) {
          if (p.kind === 'med' && pl.hp < 100) {
            pl.hp = Math.min(100, pl.hp + 45);
            p.t = 12;
            p.m.visible = false;
            sfx.pickup();
            callbacks.onBannerMsg('+45 صحة');
          } else if (p.kind === 'armor' && pl.armor < pl.maxArmor) {
            pl.armor = Math.min(pl.maxArmor, pl.armor + 45);
            p.t = 14;
            p.m.visible = false;
            sfx.pickup();
            callbacks.onBannerMsg('+45 درع تكتيكي');
          }
        }
      });

      const drawTacticalMap = (
        ctx2d: CanvasRenderingContext2D,
        mw: number,
        mh: number,
        detailed: boolean
      ) => {
        const cxM = mw * 0.5;
        const cyM = mh * 0.5;
        const arenaSpan = 104;
        const scale = Math.min(mw, mh) / arenaSpan;
        ctx2d.clearRect(0, 0, mw, mh);

        // Tactical warm-slate desert radar backdrop
        const bgGrad = ctx2d.createRadialGradient(cxM, cyM, mw * 0.08, cxM, cyM, mw * 0.72);
        bgGrad.addColorStop(0, '#23201b');
        bgGrad.addColorStop(0.65, '#161b29');
        bgGrad.addColorStop(1, '#0c1220');
        ctx2d.fillStyle = bgGrad;
        ctx2d.fillRect(0, 0, mw, mh);

        // Tactical sector grid lines
        ctx2d.strokeStyle = detailed ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.12)';
        ctx2d.lineWidth = detailed ? 1 : 0.6;
        const step = detailed ? 10 : 20;
        for (let g = -50; g <= 50; g += step) {
          const gx = cxM + g * scale;
          const gz = cyM + g * scale;
          ctx2d.beginPath();
          ctx2d.moveTo(gx, 0);
          ctx2d.lineTo(gx, mh);
          ctx2d.stroke();
          ctx2d.beginPath();
          ctx2d.moveTo(0, gz);
          ctx2d.lineTo(mw, gz);
          ctx2d.stroke();
        }

        // Danger Zone crimson wash OUTSIDE safe zone circle
        const zRadPx = Math.max(4, zoneRadius * scale);
        ctx2d.save();
        ctx2d.beginPath();
        ctx2d.rect(0, 0, mw, mh);
        ctx2d.arc(cxM, cyM, zRadPx, 0, Math.PI * 2, true);
        ctx2d.fillStyle = 'rgba(220, 38, 38, 0.24)';
        ctx2d.fill('evenodd');
        ctx2d.restore();

        // Arena Buildings / Containers / Crates with crisp highlights
        for (let i = 0; i < COL.length; i++) {
          const c = COL[i];
          const rw = Math.max(detailed ? 3 : 2, c.hw * 2 * scale);
          const rd = Math.max(detailed ? 3 : 2, c.hd * 2 * scale);
          const rx = cxM + (c.x - c.hw) * scale;
          const rz = cyM + (c.z - c.hd) * scale;
          const isTall = c.y + c.hh > 3.2;
          ctx2d.fillStyle = isTall ? '#9a6b3e' : '#64748b';
          ctx2d.fillRect(rx, rz, rw, rd);
          if (detailed) {
            ctx2d.strokeStyle = isTall ? '#fcd34d' : 'rgba(226,232,240,0.45)';
            ctx2d.lineWidth = 0.9;
            ctx2d.strokeRect(rx, rz, rw, rd);
          }
        }

        // Jump Pads (cyan glowing rings)
        for (let i = 0; i < jumpPadRings.length; i++) {
          const jp = jumpPadRings[i].position;
          ctx2d.strokeStyle = '#38bdf8';
          ctx2d.lineWidth = detailed ? 2.2 : 1.3;
          ctx2d.beginPath();
          ctx2d.arc(cxM + jp.x * scale, cyM + jp.z * scale, detailed ? 7 : 3.4, 0, Math.PI * 2);
          ctx2d.stroke();
        }

        // Safe Zone Center marker & crisp glowing ring
        ctx2d.strokeStyle = combatTimeLeft < 37.5 ? '#ff5252' : '#00e5ff';
        ctx2d.lineWidth = detailed ? 2.6 : 1.8;
        ctx2d.beginPath();
        ctx2d.arc(cxM, cyM, zRadPx, 0, Math.PI * 2);
        ctx2d.stroke();

        // Dashed next target zone preview ring
        if (detailed) {
          const nextR = Math.max(6, Math.min(zoneRadius * 0.62, zoneRadius - 6));
          ctx2d.save();
          ctx2d.setLineDash([6, 5]);
          ctx2d.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx2d.lineWidth = 1.4;
          ctx2d.beginPath();
          ctx2d.arc(cxM, cyM, nextR * scale, 0, Math.PI * 2);
          ctx2d.stroke();
          ctx2d.restore();
        }

        // Compass labels on expanded tactical map
        if (detailed) {
          ctx2d.fillStyle = '#e2e8f0';
          ctx2d.font = 'bold 13px sans-serif';
          ctx2d.textAlign = 'center';
          ctx2d.textBaseline = 'middle';
          ctx2d.fillText('N', cxM, 14);
          ctx2d.fillText('S', cxM, mh - 14);
          ctx2d.fillText('W', 14, cyM);
          ctx2d.fillText('E', mw - 14, cyM);
        }

        // Bots (Blue teammates as arrows, Red enemies as dots, Knocked pulsing amber!)
        const radarOn = streak >= 3 || detailed;
        const pulse = 0.5 + 0.5 * Math.sin(t * 9);
        bots.forEach((b) => {
          if (!b.alive) return;
          const bx = cxM + b.x * scale;
          const bz = cyM + b.z * scale;
          if (b.team === 'red' && !radarOn && Math.hypot(b.x - pl.x, b.z - pl.z) > 28 && b.hurtAge > 3.0) {
            return;
          }
          if (b.knocked) {
            ctx2d.fillStyle = `rgba(251,191,36,${0.55 + pulse * 0.45})`;
            ctx2d.beginPath();
            ctx2d.arc(bx, bz, detailed ? 6.5 + pulse * 2.5 : 3.2, 0, Math.PI * 2);
            ctx2d.fill();
            ctx2d.strokeStyle = '#78350f';
            ctx2d.lineWidth = 1;
            ctx2d.stroke();
          } else if (b.team === 'blue') {
            ctx2d.save();
            ctx2d.translate(bx, bz);
            ctx2d.rotate(-b.yaw);
            const sz = detailed ? 6.5 : 3.8;
            ctx2d.fillStyle = '#38bdf8';
            ctx2d.beginPath();
            ctx2d.moveTo(0, sz);
            ctx2d.lineTo(-sz * 0.72, -sz * 0.7);
            ctx2d.lineTo(sz * 0.72, -sz * 0.7);
            ctx2d.closePath();
            ctx2d.fill();
            ctx2d.strokeStyle = '#082f49';
            ctx2d.lineWidth = 1;
            ctx2d.stroke();
            ctx2d.restore();
          } else {
            ctx2d.fillStyle = '#ff3b3b';
            ctx2d.beginPath();
            ctx2d.arc(bx, bz, detailed ? 5.8 : 3.2, 0, Math.PI * 2);
            ctx2d.fill();
            ctx2d.strokeStyle = '#ffffff';
            ctx2d.lineWidth = detailed ? 1.4 : 0.8;
            ctx2d.stroke();
          }
        });

        // Local Player with translucent view sight cone
        if (pl.alive) {
          const pxM = cxM + pl.x * scale;
          const pzM = cyM + pl.z * scale;
          ctx2d.save();
          ctx2d.translate(pxM, pzM);
          ctx2d.rotate(-pl.yaw);
          const coneLen = detailed ? 34 : 18;
          ctx2d.fillStyle = 'rgba(74,222,128,0.22)';
          ctx2d.beginPath();
          ctx2d.moveTo(0, 0);
          ctx2d.lineTo(-coneLen * 0.55, coneLen);
          ctx2d.lineTo(coneLen * 0.55, coneLen);
          ctx2d.closePath();
          ctx2d.fill();
          ctx2d.fillStyle = pl.knocked ? '#fbbf24' : '#4ade80';
          ctx2d.beginPath();
          ctx2d.arc(0, 0, detailed ? 6.5 : 4.2, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.strokeStyle = '#ffffff';
          ctx2d.lineWidth = detailed ? 2 : 1.2;
          ctx2d.stroke();
          ctx2d.restore();
        }
      };

      const liveMiniEl = getMinimapCanvas?.() ?? minimapCanvas;
      const liveMx = liveMiniEl ? liveMiniEl.getContext('2d') : mx;
      if (liveMx && liveMiniEl) {
        drawTacticalMap(liveMx, liveMiniEl.width || 220, liveMiniEl.height || 165, false);
      }
      const bigMapEl = getBigMapCanvas?.();
      if (bigMapEl) {
        const bctx = bigMapEl.getContext('2d');
        if (bctx) {
          drawTacticalMap(bctx, bigMapEl.width || 480, bigMapEl.height || 380, true);
        }
      }

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        emitHud();
      }
    },
    dispose() {
      clearGlooWalls();
      if (vm) {
        camera.remove(vm);
        vm = null;
      }
      camera.near = prevCamNear;
      camera.rotation.z = 0;
      camera.updateProjectionMatrix();
      kasbahAbort.abort();
      kasbahSky.dispose();
      kasbahProps.dispose();
      kasbahGlbLoaded?.dispose();
      cancelActiveEmote(0.05);
      sfx.stopEmoteTrack(0.05);
      sfx.stopEngine();
    },
  };
}
