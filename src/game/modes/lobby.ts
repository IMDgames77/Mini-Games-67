import * as THREE from 'three';
import { sfx } from '../audio';
import { animateBean, buildBean, buildGun, buildKart, poseCelebrationBean, squashBean, type BeanRig } from '../meshes';
import { clamp, EMOTES, KARTS, SKINS, WEAPON_SKINS, type PlayerSaveData, type ShopCategory } from '../rules';
import {
  addClouds,
  createBallTexture,
  createContactShadowTexture,
  createGoalNetTexture,
  createLobbyPitchTexture,
  createStripedGrassTexture,
  createTurfBumpTexture,
  makeCanvasTexture,
} from '../textures';
import { type ModeBuilderContext, type ModeController, type SquadMemberDisplay } from './types';

let cachedArenaStageTex: THREE.CanvasTexture | null = null;
function getArenaStageTex(): THREE.CanvasTexture {
  if (!cachedArenaStageTex) {
    cachedArenaStageTex = makeCanvasTexture(
      512,
      (ctx, w) => {
        const g = ctx.createRadialGradient(w / 2, w / 2, 16, w / 2, w / 2, w / 2);
        g.addColorStop(0, '#38bdf8');
        g.addColorStop(0.4, '#1e88e5');
        g.addColorStop(0.75, '#1565c0');
        g.addColorStop(1, '#0b3c7d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, w);

        ctx.save();
        ctx.translate(w / 2, w / 2);
        for (let i = 0; i < 16; i++) {
          ctx.rotate((Math.PI * 2) / 16);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(56,189,248,0.05)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-24, -w * 0.6);
          ctx.lineTo(24, -w * 0.6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(224, 247, 250, 0.45)';
        ctx.lineWidth = 6;
        [88, 156, 224].forEach((r) => {
          ctx.beginPath();
          ctx.arc(w / 2, w / 2, r, 0, Math.PI * 2);
          ctx.stroke();
        });
      },
      [1, 1]
    );
    cachedArenaStageTex.userData.shared = true;
  }
  return cachedArenaStageTex;
}

export function buildLobbyMode(ctx: ModeBuilderContext): ModeController {
  const { scene, camera, particles, input, callbacks, mkMesh } = ctx;
  camera.fov = 46;
  camera.updateProjectionMatrix();

  const gold = new THREE.MeshStandardMaterial({
    color: 0xffc107,
    metalness: 0.88,
    roughness: 0.16,
    emissive: 0x5c3600,
    emissiveIntensity: 0.22,
    envMapIntensity: 1.4,
  });
  const royalBlue = new THREE.MeshStandardMaterial({
    color: 0x1565c0,
    roughness: 0.34,
    metalness: 0.24,
    envMapIntensity: 0.42,
  });
  const navyDeck = new THREE.MeshStandardMaterial({
    color: 0x0a1c44,
    roughness: 0.46,
    metalness: 0.28,
    envMapIntensity: 0.34,
  });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x00e5ff });

  // Outer Emerald Striped Stadium Turf Horizon Skirt (zero envMap keeps lush grass without Fresnel washout)
  const outerLawn = mkMesh(
    new THREE.CylinderGeometry(52, 54, 0.9, 48),
    new THREE.MeshStandardMaterial({
      map: createStripedGrassTexture('#2ca842', '#1e8c33', [12, 12]),
      bumpMap: createTurfBumpTexture([12, 12]),
      bumpScale: 0.06,
      roughness: 0.96,
      metalness: 0,
      envMapIntensity: 0.0,
    }),
    0,
    -0.5,
    -4
  );
  outerLawn.castShadow = false;

  // Marked Emerald Stadium Pitch at y = 0 (Hero stands directly on center circle in Lobby)
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 38),
    new THREE.MeshStandardMaterial({
      map: createLobbyPitchTexture(),
      bumpMap: createTurfBumpTexture([10, 8]),
      bumpScale: 0.05,
      roughness: 0.98,
      metalness: 0,
      envMapIntensity: 0.0,
    })
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.set(0, -0.02, -3);
  pitchMesh.receiveShadow = true;
  scene.add(pitchMesh);

  // Vault Showcase Podium Group (hidden in Stadium Lobby, shown when Shop/Vault is open)
  const podiumGroup = new THREE.Group();
  const stageDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(11.8, 12.6, 0.36, 48),
    new THREE.MeshPhysicalMaterial({
      map: getArenaStageTex(),
      roughness: 0.22,
      metalness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    })
  );
  stageDisk.position.set(0, -0.17, -1.5);
  stageDisk.receiveShadow = true;
  const stageRim = new THREE.Mesh(new THREE.TorusGeometry(11.75, 0.18, 10, 48), gold);
  stageRim.position.set(0, 0.02, -1.5);
  stageRim.rotation.x = Math.PI / 2;

  const tier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(2.98, 3.38, 0.42, 42),
    new THREE.MeshStandardMaterial({ color: 0x102a63, roughness: 0.34, metalness: 0.62, envMapIntensity: 0.85 })
  );
  tier1.position.set(0, 0.21, 0);
  tier1.receiveShadow = true;
  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.6, 0.48, 42),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.26, metalness: 0.56, envMapIntensity: 0.9 })
  );
  tier2.position.set(0, 0.66, 0);
  tier2.receiveShadow = true;
  const pring = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.09, 12, 48), gold);
  pring.position.set(0, 0.91, 0);
  pring.rotation.x = Math.PI / 2;
  const pring2 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.075, 10, 48), cyan);
  pring2.position.set(0, 0.43, 0);
  pring2.rotation.x = Math.PI / 2;
  const pring3 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.065, 8, 48), gold);
  pring3.position.set(0, 0.05, 0);
  pring3.rotation.x = Math.PI / 2;
  // Clean crisp underfoot radial ring on top of Vault podium deck (NormalBlending, zero milky bloom)
  const underGlow = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 2.15, 42),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.set(0, 0.915, 0);

  podiumGroup.add(stageDisk, stageRim, tier1, tier2, pring, pring2, pring3, underGlow);
  podiumGroup.visible = false;
  scene.add(podiumGroup);

  // Grand Stadium Truss Arch & Overhead Floodlights
  const archLeft = mkMesh(new THREE.CylinderGeometry(0.32, 0.38, 11.2, 10), navyDeck, -10.5, 5.4, -10.5);
  archLeft.rotation.z = -0.14;
  const archRight = mkMesh(new THREE.CylinderGeometry(0.32, 0.38, 11.2, 10), navyDeck, 10.5, 5.4, -10.5);
  archRight.rotation.z = 0.14;
  mkMesh(new THREE.TorusGeometry(10.0, 0.28, 8, 36, Math.PI), gold, 0, 4.8, -10.5).castShadow = false;

  // Strung Triangular Bunting Flags across the stadium rim
  const flagCols = [0xff1744, 0xffd54f, 0x00e5ff, 0x4ade80, 0xe040fb];
  [-1, 1].forEach((side) => {
    for (let f = 0; f < 7; f++) {
      const t = (f + 0.5) / 7;
      const fx = THREE.MathUtils.lerp(side * 9.8, side * 15.6, t);
      const fz = THREE.MathUtils.lerp(-10.5, -4.5, t);
      const sag = Math.sin(t * Math.PI) * 0.72;
      const flag = mkMesh(
        new THREE.ConeGeometry(0.3, 0.58, 3),
        new THREE.MeshBasicMaterial({ color: flagCols[(f + (side > 0 ? 2 : 0)) % flagCols.length] }),
        fx,
        7.55 - sag,
        fz
      );
      flag.rotation.x = Math.PI;
      flag.castShadow = false;
    }
  });
  for (let f = 0; f < 9; f++) {
    const t = (f + 0.5) / 9;
    const fx = THREE.MathUtils.lerp(-7.2, 7.2, t);
    const sag = Math.sin(t * Math.PI) * 0.85;
    const flag = mkMesh(
      new THREE.ConeGeometry(0.28, 0.54, 3),
      new THREE.MeshBasicMaterial({ color: flagCols[f % flagCols.length] }),
      fx,
      6.35 - sag,
      -13.2
    );
    flag.rotation.x = Math.PI;
    flag.castShadow = false;
  }

  // Curved Stadium Perimeter Barrier & Tiered Stands with Cheering Spectators
  const wallBoard = mkMesh(
    new THREE.BoxGeometry(38, 1.35, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.48, envMapIntensity: 0.25 }),
    0,
    0.68,
    -13.8
  );
  wallBoard.castShadow = false;
  mkMesh(
    new THREE.BoxGeometry(38, 0.24, 0.64),
    new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.26, metalness: 0.48, envMapIntensity: 0.75 }),
    0,
    1.38,
    -13.8
  ).castShadow = false;

  const standMatEven = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.76, envMapIntensity: 0.14 });
  const standMatOdd = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.76, envMapIntensity: 0.14 });
  for (let r = 0; r < 3; r++) {
    const stand = mkMesh(
      new THREE.BoxGeometry(34 + r * 3.5, 1.35 + r * 1.15, 2.3),
      r % 2 === 0 ? standMatEven : standMatOdd,
      0,
      0.7 + r * 1.1,
      -15.8 - r * 2.15
    );
    stand.castShadow = false;
  }
  [-10.4, 0, 10.4].forEach((ax, idx) => {
    const awning = mkMesh(
      new THREE.BoxGeometry(idx === 1 ? 7.6 : 6.8, 0.52, 2.9),
      new THREE.MeshStandardMaterial({
        color: idx === 0 ? 0xf43f5e : idx === 1 ? 0xfacc15 : 0x0ea5e9,
        roughness: 0.58,
        envMapIntensity: 0.12,
      }),
      ax,
      5.2,
      -16.2
    );
    awning.rotation.x = 0.22;
    awning.castShadow = false;
  });

  // Stadium Floodlight Towers flanking left/right backdrop
  const towerSteelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.65 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfffbe0 });
  [-12.2, 12.2].forEach((tx) => {
    mkMesh(new THREE.CylinderGeometry(0.16, 0.24, 10.8, 8), towerSteelMat, tx, 5.4, -18.2).castShadow = false;
    mkMesh(new THREE.BoxGeometry(2.6, 1.35, 0.42), navyDeck, tx, 10.7, -18.0).castShadow = false;
    for (let br = -1; br <= 1; br++) {
      for (let bc = -0.3; bc <= 0.31; bc += 0.6) {
        const bulb = mkMesh(new THREE.CircleGeometry(0.24, 10), bulbMat, tx + br * 0.72, 10.7 + bc, -17.76);
        bulb.castShadow = false;
      }
    }
  });

  const NSPEC = 84;
  const specBody = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.65, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, envMapIntensity: 0.08 }),
    NSPEC
  );
  const specHead = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1b488, roughness: 0.82, envMapIntensity: 0.08 }),
    NSPEC
  );
  const specData: Array<[number, number, number, number]> = [];
  const specDummy = new THREE.Object3D();
  const specTmpC = new THREE.Color();
  const specCols = [0xff1744, 0x00e5ff, 0xffd54f, 0x4ade80, 0xe040fb, 0xff9100];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 28; i++) {
      const idx = r * 28 + i;
      const sx = -15.8 + i * 1.18 + (r % 2) * 0.35;
      const sy = 1.7 + r * 1.18;
      const sz = -15.8 - r * 2.15;
      specData.push([sx, sy, sz, idx * 0.43]);
      specBody.setColorAt(idx, specTmpC.setHex(specCols[idx % specCols.length]));
    }
  }
  scene.add(specBody, specHead);

  // Championship Trophy on Side Plinth (separated cleanly from parked golden kart sightline)
  const trophyPlinth = mkMesh(new THREE.CylinderGeometry(1.02, 1.18, 0.85, 28), navyDeck, 3.45, 0.42, -7.45);
  trophyPlinth.receiveShadow = true;
  const trophyStandRing = mkMesh(new THREE.TorusGeometry(1.04, 0.055, 8, 28), gold, 3.45, 0.86, -7.45);
  trophyStandRing.rotation.x = Math.PI / 2;

  const trophy = new THREE.Group();
  trophy.position.set(3.45, 1.92, -7.45);
  trophy.scale.setScalar(0.64);
  const chaliceProfile = [
    new THREE.Vector2(0.01, -1.1),
    new THREE.Vector2(0.78, -1.1),
    new THREE.Vector2(0.82, -0.88),
    new THREE.Vector2(0.32, -0.78),
    new THREE.Vector2(0.24, -0.2),
    new THREE.Vector2(0.36, 0.1),
    new THREE.Vector2(0.95, 0.7),
    new THREE.Vector2(1.18, 1.35),
    new THREE.Vector2(1.26, 1.42),
    new THREE.Vector2(1.1, 1.42),
    new THREE.Vector2(0.86, 0.72),
    new THREE.Vector2(0.01, 0.25),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(chaliceProfile, 28), gold);
  cup.castShadow = true;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.02, 0.34, 20), navyDeck);
  base.position.y = -1.25;
  [-1, 1].forEach((s) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.095, 10, 20, Math.PI), gold);
    h.position.set(s * 1.02, 0.75, 0);
    h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    trophy.add(h);
  });
  trophy.add(cup, base);
  scene.add(trophy);

  // Left Soccer Goal with Woven Net + Stitched Soccer Ball
  const gw = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.24 });
  const gg = new THREE.Group();
  gg.position.set(-7.6, 0, -5.2);
  gg.rotation.y = 0.62;
  [-2.0, 2.0].forEach((z) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 12), gw);
    post.position.set(0, 1.3, z);
    post.castShadow = true;
    gg.add(post);

    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.6, 10), gw);
    backPost.position.set(-1.35, 1.3, z);
    gg.add(backPost);

    const topArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 10), gw);
    topArm.position.set(-0.68, 2.6, z);
    topArm.rotation.z = Math.PI / 2;
    gg.add(topArm);

    const botArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.35, 10), gw);
    botArm.position.set(-0.68, 0.06, z);
    botArm.rotation.z = Math.PI / 2;
    gg.add(botArm);
  });
  const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.1, 12), gw);
  cb.position.y = 2.6;
  cb.rotation.x = Math.PI / 2;
  cb.castShadow = true;
  gg.add(cb);

  const netMat = new THREE.MeshBasicMaterial({
    map: createGoalNetTexture([6, 3.5]),
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sideNetMat = new THREE.MeshBasicMaterial({
    map: createGoalNetTexture([2.5, 3.5]),
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.6), netMat);
  backNet.position.set(-1.35, 1.3, 0);
  backNet.rotation.y = Math.PI / 2;
  gg.add(backNet);
  [-2.0, 2.0].forEach((z) => {
    const sNet = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.6), sideNetMat);
    sNet.position.set(-0.68, 1.3, z);
    gg.add(sNet);
  });
  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.35), sideNetMat);
  topNet.position.set(-0.68, 2.6, 0);
  topNet.rotation.x = Math.PI / 2;
  topNet.rotation.z = Math.PI / 2;
  gg.add(topNet);
  scene.add(gg);

  mkMesh(
    new THREE.SphereGeometry(0.54, 24, 18),
    new THREE.MeshPhysicalMaterial({ map: createBallTexture(), roughness: 0.3, clearcoat: 0.65 }),
    -6.0,
    0.54,
    -2.9
  );

  let vaultOpen = false;
  let activeCat: ShopCategory = 'sk';
  let previewTrailIdx = callbacks.getSave().tr;
  let previewEmoteIdx = callbacks.getSave().em ?? 0;
  let trailEmitTimer = 0;

  // Side Kart showcase prop (shows sleek Metallic Gold Kart by default when kt === 0)
  let kartProp: THREE.Group | null = null;
  let lastPropKtIdx = -1;
  const rebuildKartProp = (ktIdx: number) => {
    const displayKtIdx = ktIdx === 0 ? 3 : ktIdx;
    if (displayKtIdx !== lastPropKtIdx || !kartProp) {
      lastPropKtIdx = displayKtIdx;
      if (kartProp) scene.remove(kartProp);
      const kb = buildKart(KARTS[displayKtIdx]?.c ?? KARTS[3].c, displayKtIdx);
      kb.g.position.set(5.75, 0, -5.85);
      kb.g.rotation.y = -0.92;
      kb.g.scale.setScalar(1.04);
      scene.add(kb.g);
      kartProp = kb.g;
    }
    if (kartProp) kartProp.visible = !vaultOpen;
  };
  rebuildKartProp(callbacks.getSave().kt);

  // Fluffy Clouds + Lush Multi-Tier Pine Trees around Pitch Rim (right foreground cleared for nav rail)
  addClouds(scene, 14, 16, 74);
  {
    const treeCoords: Array<[number, number, number]> = [
      [-10.4, -6.8, 1.08],
      [11.4, -10.8, 0.88],
      [-13.0, -0.8, 1.18],
      [14.2, -7.8, 0.82],
      [-8.0, -12.6, 0.96],
      [8.2, -13.4, 0.88],
      [-5.6, -12.2, 0.9],
      [5.4, -13.2, 0.84],
      [-15.2, -8.5, 1.24],
      [16.2, -11.5, 0.95],
    ];
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.0, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.94, envMapIntensity: 0.04 }),
      treeCoords.length
    );
    const crownLowInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.68, 2.25, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, envMapIntensity: 0.06 }),
      treeCoords.length
    );
    const crownMidInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.32, 2.0, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e8f3e, roughness: 0.86, envMapIntensity: 0.06 }),
      treeCoords.length
    );
    const crownTopInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.92, 1.65, 12),
      new THREE.MeshStandardMaterial({ color: 0x2ec956, roughness: 0.84, envMapIntensity: 0.08 }),
      treeCoords.length
    );
    const tDum = new THREE.Object3D();
    const tCol = new THREE.Color();
    treeCoords.forEach(([tx, tz, sc], i) => {
      tDum.scale.setScalar(sc);
      tDum.position.set(tx, 0.98 * sc, tz);
      tDum.updateMatrix();
      trunkInst.setMatrixAt(i, tDum.matrix);
      tDum.position.set(tx, 2.55 * sc, tz);
      tDum.updateMatrix();
      crownLowInst.setMatrixAt(i, tDum.matrix);
      crownLowInst.setColorAt(i, tCol.setHex(i % 2 === 0 ? 0x167d34 : 0x146c2e));
      tDum.position.set(tx, 3.6 * sc, tz);
      tDum.updateMatrix();
      crownMidInst.setMatrixAt(i, tDum.matrix);
      tDum.position.set(tx, 4.55 * sc, tz);
      tDum.updateMatrix();
      crownTopInst.setMatrixAt(i, tDum.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownLowInst.instanceMatrix.needsUpdate = true;
    if (crownLowInst.instanceColor) crownLowInst.instanceColor.needsUpdate = true;
    crownMidInst.instanceMatrix.needsUpdate = true;
    crownTopInst.instanceMatrix.needsUpdate = true;
    trunkInst.castShadow = crownLowInst.castShadow = crownMidInst.castShadow = crownTopInst.castShadow = true;
    trunkInst.receiveShadow = crownLowInst.receiveShadow = crownMidInst.receiveShadow = crownTopInst.receiveShadow = true;
    scene.add(trunkInst, crownLowInst, crownMidInst, crownTopInst);
  }

  // 4-Slot Fortnite / Free Fire Squad Podium Pads (widely spaced, zero prop overlap)
  const SQUAD_SLOT_LAYOUT: Array<{ x: number; z: number; scale: number; rotY: number }> = [
    { x: 0, z: 0.45, scale: 1.66, rotY: 0 },
    { x: 2.38, z: -0.78, scale: 1.38, rotY: -0.22 },
    { x: -2.38, z: -0.78, scale: 1.38, rotY: 0.22 },
    { x: -4.25, z: -2.15, scale: 1.24, rotY: 0.32 },
  ];

  const createEmptyPadGlyphTex = (): THREE.CanvasTexture => {
    return makeCanvasTexture(
      256,
      (g, w) => {
        const bg = g.createRadialGradient(w / 2, w / 2, 16, w / 2, w / 2, w / 2);
        bg.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
        bg.addColorStop(0.68, 'rgba(14, 165, 233, 0.16)');
        bg.addColorStop(1, 'rgba(14, 165, 233, 0.0)');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, w);

        g.strokeStyle = 'rgba(186, 230, 253, 0.92)';
        g.lineWidth = 10;
        g.beginPath();
        g.arc(w / 2, w / 2, 86, 0, Math.PI * 2);
        g.stroke();

        g.strokeStyle = '#e0f2fe';
        g.lineWidth = 18;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(w / 2 - 40, w / 2);
        g.lineTo(w / 2 + 40, w / 2);
        g.moveTo(w / 2, w / 2 - 40);
        g.lineTo(w / 2, w / 2 + 40);
        g.stroke();
      },
      [1, 1]
    );
  };

  const emptyGlyphTex = createEmptyPadGlyphTex();
  const padMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d6b,
    roughness: 0.34,
    metalness: 0.72,
    envMapIntensity: 0.65,
  });
  const padTopMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c44,
    roughness: 0.42,
    metalness: 0.48,
    envMapIntensity: 0.45,
  });

  const contactShadowTex = createContactShadowTexture();
  const padContactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const footContactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  const squadPadsGroup = new THREE.Group();
  const padRings: THREE.Mesh[] = [];
  const padPlusGlyphs: THREE.Mesh[] = [];
  const footShadows: THREE.Mesh[] = [];
  SQUAD_SLOT_LAYOUT.forEach((slot, idx) => {
    const r = idx === 0 ? 1.18 : idx === 3 ? 0.88 : 0.98;

    // Grounded dark radial contact shadow disc directly beneath the podium pad on the grass
    const padShadow = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.75, r * 2.75), padContactShadowMat);
    padShadow.rotation.x = -Math.PI / 2;
    padShadow.position.set(slot.x, -0.004, slot.z + 0.04);

    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 1.12, 0.12, 36), padMetalMat);
    padBase.position.set(slot.x, 0.05, slot.z);
    padBase.receiveShadow = true;
    padBase.castShadow = true;

    const padCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.84, r * 0.88, 0.05, 36), padTopMat);
    padCap.position.set(slot.x, 0.115, slot.z);
    padCap.receiveShadow = true;

    // Soft dark contact shadow disc directly under character feet on top of the podium pad
    const feetShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(idx === 0 ? 1.52 : idx === 3 ? 1.16 : 1.32, idx === 0 ? 1.24 : 1.02),
      footContactShadowMat
    );
    feetShadow.rotation.x = -Math.PI / 2;
    feetShadow.position.set(slot.x, 0.143, slot.z + 0.04);
    feetShadow.visible = idx === 0;
    footShadows.push(feetShadow);

    const ringMat = new THREE.MeshBasicMaterial({
      color: idx === 0 ? 0xffd54f : 0x38bdf8,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.042, 10, 42), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(slot.x, 0.13, slot.z);
    padRings.push(ring);

    const glyph = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 1.12, r * 1.12),
      new THREE.MeshBasicMaterial({
        map: emptyGlyphTex,
        transparent: true,
        opacity: idx === 0 ? 0 : 0.92,
        depthWrite: false,
      })
    );
    glyph.rotation.x = -Math.PI / 2;
    glyph.position.set(slot.x, 0.145, slot.z);
    glyph.visible = idx !== 0;
    padPlusGlyphs.push(glyph);

    squadPadsGroup.add(padShadow, padBase, padCap, feetShadow, ring, glyph);
  });
  scene.add(squadPadsGroup);

  // Squadmate 3D rigs indexed by slotIndex (1..3)
  interface SquadRigSlot {
    key: string;
    mesh: THREE.Group;
    member: SquadMemberDisplay;
    vfxTimer: number;
  }
  const squadRigSlots: Array<SquadRigSlot | null> = [null, null, null, null];
  let squadMembersState: SquadMemberDisplay[] = [];

  const syncSquadRigs = (members: SquadMemberDisplay[]) => {
    squadMembersState = members;
    for (let slotIdx = 1; slotIdx <= 3; slotIdx++) {
      const m = members.find((it) => it.slotIndex === slotIdx) ?? null;
      const existing = squadRigSlots[slotIdx];
      const ringMat = padRings[slotIdx].material as THREE.MeshBasicMaterial;
      const glyph = padPlusGlyphs[slotIdx];

      if (!m) {
        if (existing) {
          scene.remove(existing.mesh);
          squadRigSlots[slotIdx] = null;
        }
        ringMat.color.setHex(0x38bdf8);
        glyph.visible = !vaultOpen;
        footShadows[slotIdx].visible = false;
        continue;
      }

      const key = `${m.uid}:${m.sk}:${m.hat}`;
      if (!existing || existing.key !== key) {
        if (existing) scene.remove(existing.mesh);
        const rigMesh = buildBean(SKINS[m.sk] ?? SKINS[0], m.hat, m.sk);
        const cfg = SQUAD_SLOT_LAYOUT[slotIdx];
        rigMesh.scale.setScalar(cfg.scale);
        rigMesh.position.set(cfg.x, 0.14, cfg.z);
        rigMesh.rotation.y = cfg.rotY;
        rigMesh.visible = !vaultOpen;
        scene.add(rigMesh);
        squadRigSlots[slotIdx] = { key, mesh: rigMesh, member: m, vfxTimer: 0 };
      } else {
        existing.member = m;
        existing.mesh.visible = !vaultOpen;
      }
      ringMat.color.setHex(m.ready ? 0x4ade80 : m.isHost ? 0xffd54f : 0x60a5fa);
      glyph.visible = false;
      footShadows[slotIdx].visible = !vaultOpen;
    }
  };

  // Clean Warm Golden Sun Disc high in the sky backdrop (zero harsh additive halo wash)
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(5.2, 28),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
  );
  sunDisc.position.set(26, 28, -90);
  scene.add(sunDisc);

  // Overhead Stage Floodlight Fixtures (clean physical fixtures, zero milky light cones)
  [-4.4, 4.4].forEach((lx) => {
    mkMesh(new THREE.BoxGeometry(0.85, 0.48, 0.58), navyDeck, lx, 8.8, -10.2).castShadow = false;
  });
  const spotlight = new THREE.SpotLight(0xfff4d4, 0.22, 28, 0.52, 0.65);
  spotlight.position.set(0, 11.5, 4);
  scene.add(spotlight);
  let specUpdateAccum = 1;

  // Subtle Festive Confetti Motes
  const cfp = new Float32Array(300);
  const cfc = new Float32Array(300);
  const tmpC = new THREE.Color();
  for (let i = 0; i < 100; i++) {
    let cx = Math.random() * 20 - 10;
    let cz = Math.random() * 11 - 9.5;
    if (Math.abs(cx) < 3.6) {
      cx = cx >= 0 ? 4.4 : -4.4;
    }
    cfp[i * 3] = cx;
    cfp[i * 3 + 1] = 1.5 + Math.random() * 7.5;
    cfp[i * 3 + 2] = cz;
    tmpC.setHSL(Math.random(), 1, 0.65);
    cfc[i * 3] = tmpC.r;
    cfc[i * 3 + 1] = tmpC.g;
    cfc[i * 3 + 2] = tmpC.b;
  }
  const cfg = new THREE.BufferGeometry();
  cfg.setAttribute('position', new THREE.BufferAttribute(cfp, 3));
  cfg.setAttribute('color', new THREE.BufferAttribute(cfc, 3));
  const cfo = new THREE.Points(cfg, new THREE.PointsMaterial({ size: 0.12, vertexColors: true }));
  cfo.frustumCulled = false;
  scene.add(cfo);

  let hero: THREE.Group | null = null;
  let pedestalKart: THREE.Group | null = null;
  let pedestalWeapon: THREE.Group | null = null;

  const clearShowcase = () => {
    if (hero) {
      scene.remove(hero);
      hero = null;
    }
    if (pedestalKart) {
      scene.remove(pedestalKart);
      pedestalKart = null;
    }
    if (pedestalWeapon) {
      scene.remove(pedestalWeapon);
      pedestalWeapon = null;
    }
  };

  const rebuildShowcase = (save: PlayerSaveData, pv?: { cat: ShopCategory; index: number } | null) => {
    clearShowcase();
    podiumGroup.visible = vaultOpen;
    squadPadsGroup.visible = !vaultOpen;
    trophyPlinth.visible = !vaultOpen;
    trophyStandRing.visible = !vaultOpen;
    trophy.visible = !vaultOpen;
    for (let slotIdx = 1; slotIdx <= 3; slotIdx++) {
      const slot = squadRigSlots[slotIdx];
      if (slot) slot.mesh.visible = !vaultOpen;
      padPlusGlyphs[slotIdx].visible = !vaultOpen && !slot;
      footShadows[slotIdx].visible = !vaultOpen && Boolean(slot);
    }
    footShadows[0].visible = !vaultOpen;

    const cat = pv ? pv.cat : vaultOpen ? activeCat : 'sk';
    const skIdx = pv && pv.cat === 'sk' ? pv.index : save.sk;
    const hatIdx = pv && pv.cat === 'hat' ? pv.index : save.hat;
    const ktIdx = pv && pv.cat === 'kt' ? pv.index : save.kt;
    const wpIdx = pv && pv.cat === 'wp' ? pv.index : save.wp;
    previewTrailIdx = pv && pv.cat === 'tr' ? pv.index : save.tr;
    previewEmoteIdx = pv && pv.cat === 'em' ? pv.index : (save.em ?? 0);

    if (vaultOpen && cat === 'kt') {
      const kb = buildKart(KARTS[ktIdx]?.c ?? KARTS[0].c, ktIdx);
      const driver = buildBean(SKINS[skIdx] ?? SKINS[0], hatIdx, skIdx, { guardMaskShape: save.guardMaskShape });
      driver.scale.setScalar(0.62);
      driver.position.set(-0.03, 0.4, -0.1);
      const rig = driver.userData as Partial<BeanRig>;
      if (rig.lL && rig.lR && rig.aL && rig.aR) {
        rig.lL.rotation.x = rig.lR.rotation.x = -1.45;
        rig.aL.rotation.x = rig.aR.rotation.x = -1.15;
        if (rig.kL && rig.kR) rig.kL.rotation.x = rig.kR.rotation.x = 1.15;
        if (rig.eL && rig.eR) rig.eL.rotation.x = rig.eR.rotation.x = -0.35;
      }
      kb.g.add(driver);
      kb.g.position.set(0, 0.94, 0);
      kb.g.scale.setScalar(1.38);
      kb.g.rotation.y = 0.36;
      scene.add(kb.g);
      pedestalKart = kb.g;
    } else if (vaultOpen && cat === 'wp') {
      const ws = WEAPON_SKINS[wpIdx] ?? WEAPON_SKINS[0];
      const wg = buildGun(0, ws, wpIdx);
      wg.scale.setScalar(3.65);
      wg.position.set(0, 1.54, 0);
      wg.rotation.y = 0.55;
      scene.add(wg);
      pedestalWeapon = wg;
    } else {
      hero = buildBean(SKINS[skIdx] ?? SKINS[0], hatIdx, skIdx, { guardMaskShape: save.guardMaskShape });
      const baseScale = vaultOpen ? 1.82 : SQUAD_SLOT_LAYOUT[0].scale;
      hero.scale.setScalar(baseScale);
      hero.position.set(0, vaultOpen ? 0.92 : 0.14, vaultOpen ? 0 : SQUAD_SLOT_LAYOUT[0].z);
      scene.add(hero);
    }

    rebuildKartProp(ktIdx);
  };
  rebuildShowcase(callbacks.getSave());

  const targetCamPos = new THREE.Vector3(-0.12, 2.08, 10.65);
  const targetCamLook = new THREE.Vector3(-0.12, 1.38, -1.2);
  const curLook = new THREE.Vector3(-0.12, 1.38, -1.2);
  camera.position.copy(targetCamPos);
  camera.lookAt(curLook);

  const updateCameraTargets = () => {
    const aspect = camera.aspect || 1;
    const isPortrait = aspect < 1;
    if (vaultOpen) {
      if (isPortrait) {
        targetCamPos.set(0, 2.55, 7.85);
        targetCamLook.set(0, 1.22, 0);
      } else {
        targetCamPos.set(1.42, 2.5, 7.55);
        targetCamLook.set(1.42, 1.98, 0);
      }
    } else if (isPortrait) {
      targetCamPos.set(-0.12, 2.85 + (1 - aspect) * 1.05, 13.0 + (1 - aspect) * 7.6);
      targetCamLook.set(-0.12, 1.48, -1.15);
    } else if (aspect >= 1.85) {
      targetCamPos.set(-0.12, 2.02, 10.8);
      targetCamLook.set(-0.12, 1.35, -1.2);
    } else {
      targetCamPos.set(-0.12, 2.08, 10.65);
      targetCamLook.set(-0.12, 1.38, -1.2);
    }
  };

  let lobbyEmoteIdx: number | null = null;
  let lobbyEmoteStartT = 0;
  let emoteVfxTimer = 0;
  let vaultEmoteKey: string | null = null;
  let lastLobbyTime = 0;

  const syncVaultEmoteAudio = (enable: boolean, emIdx: number) => {
    if (!enable) {
      if (vaultEmoteKey !== null) {
        vaultEmoteKey = null;
        if (lobbyEmoteIdx === null) sfx.stopEmoteTrack(0.12);
      }
      return;
    }
    const em = EMOTES[emIdx] ?? EMOTES[0];
    const key = `${emIdx}:${em.style}`;
    if (vaultEmoteKey !== key) {
      vaultEmoteKey = key;
      lobbyEmoteIdx = null;
      sfx.playEmoteTrack(em.style, em.audioUrl, {
        loop: true,
        volume: 0.72,
        durationSec: em.durationSec,
      });
    }
  };

  // Tap/click raycast on the center hero in Lobby to open Emote Wheel (drag > 8px rotates instead)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let downValid = false;
  const domEl = ctx.renderer.domElement;
  const onHeroPointerDown = (e: PointerEvent) => {
    if (vaultOpen) {
      downValid = false;
      return;
    }
    downX = e.clientX;
    downY = e.clientY;
    downValid = true;
  };
  const onHeroPointerUp = (e: PointerEvent) => {
    if (!downValid || vaultOpen || !hero || !callbacks.onHeroTapped) return;
    downValid = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 9) return;
    const rect = domEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(hero, true);
    if (hits.length > 0) {
      callbacks.onHeroTapped();
    }
  };
  domEl.addEventListener('pointerdown', onHeroPointerDown, { passive: true });
  domEl.addEventListener('pointerup', onHeroPointerUp, { passive: true });

  return {
    playEmote(index) {
      if (index === null || index < 0 || index >= EMOTES.length) {
        lobbyEmoteIdx = null;
        if (!vaultOpen || activeCat !== 'em') sfx.stopEmoteTrack(0.14);
        return;
      }
      const em = EMOTES[index];
      if (!em) return;
      lobbyEmoteIdx = index;
      lobbyEmoteStartT = lastLobbyTime;
      emoteVfxTimer = 0;
      input.lobbySpin = 0;
      input.lobbyInteractAt = performance.now();
      sfx.playEmoteTrack(em.style, em.audioUrl, {
        loop: Boolean(em.audioUrl),
        volume: 0.78,
        durationSec: em.durationSec,
      });
      particles.emit(0, vaultOpen ? 1.85 : 1.55, 0, em.c, 16, 4.8, 4.5, 0.75, 1.0);
    },
    setVaultOpen(open, preview) {
      const wasOpen = vaultOpen;
      vaultOpen = open;
      if (preview) activeCat = preview.cat;
      else if (!open) activeCat = 'sk';
      if (open) lobbyEmoteIdx = null;
      if (wasOpen !== open) {
        input.lobbyPitch = 0;
        input.lobbyMoveX = 0;
        input.lobbyMoveY = 0;
        input.lobbyZoom = 0;
        if (!open) input.lobbySpin = 0;
      }
      updateCameraTargets();
      rebuildShowcase(callbacks.getSave(), preview);
      if (open && activeCat === 'em') {
        syncVaultEmoteAudio(true, previewEmoteIdx);
      } else {
        syncVaultEmoteAudio(false, 0);
      }
    },
    onSaveChanged(save, preview) {
      if (preview) activeCat = preview.cat;
      rebuildShowcase(save, preview);
      if (vaultOpen && activeCat === 'em') {
        syncVaultEmoteAudio(true, previewEmoteIdx);
      }
    },
    setSquadMembers(members) {
      syncSquadRigs(members);
    },
    dispose() {
      domEl.removeEventListener('pointerdown', onHeroPointerDown);
      domEl.removeEventListener('pointerup', onHeroPointerUp);
      sfx.stopEmoteTrack(0.05);
      emptyGlyphTex.dispose();
    },
    update(dt, t) {
      updateCameraTargets();
      // Horizontal yaw rotation ONLY (never allow pitch tilt through the floor!)
      if (Math.abs(input.padJoyX) > 0.005) {
        input.lobbySpin += input.padJoyX * dt * 2.8;
      }
      input.lobbyPitch = 0;
      if (Math.abs(input.aimX) > 0.005) {
        input.lobbyMoveX = clamp(input.lobbyMoveX + input.aimX * dt * 2.2, -2.5, 2.5);
      }
      if (Math.abs(input.aimY) > 0.005) {
        input.lobbyZoom = clamp(input.lobbyZoom + input.aimY * dt * 2.8, -2.6, 2.8);
      }

      const panX = clamp(input.lobbyMoveX, -2.5, 2.5);
      const panY = clamp(input.lobbyMoveY, -1.2, 1.8);
      const zoomOffset = clamp(input.lobbyZoom, -2.6, 2.8);
      targetCamPos.x += panX;
      targetCamPos.y += panY * 0.7;
      targetCamPos.z = Math.max(3.6, targetCamPos.z + zoomOffset);
      targetCamLook.x += panX;
      targetCamLook.y += panY;

      const aspect = camera.aspect || 1;
      const desiredFov =
        !vaultOpen && aspect < 1
          ? clamp(54 + (1 - aspect) * 32, 54, 72)
          : vaultOpen && aspect < 1
            ? 52
            : 48;
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov += (desiredFov - camera.fov) * (1 - Math.exp(-12 * dt));
        camera.updateProjectionMatrix();
      }

      const k = 1 - Math.exp(-12 * dt);
      camera.position.lerp(targetCamPos, k);
      curLook.lerp(targetCamLook, k);
      camera.lookAt(curLook);

      lastLobbyTime = t;
      if (vaultOpen && activeCat !== 'em' && lobbyEmoteIdx === null && performance.now() - input.lobbyInteractAt > 2500) {
        input.lobbySpin += dt * 0.48;
      }
      // Auto-stop non-music emotes in Lobby once duration finishes; music emotes loop forever!
      if (!vaultOpen && lobbyEmoteIdx !== null) {
        const curEm = EMOTES[lobbyEmoteIdx];
        if (curEm && !curEm.audioUrl) {
          const maxDur = curEm.durationSec ?? 3.0;
          if (t - lobbyEmoteStartT >= maxDur) {
            lobbyEmoteIdx = null;
            sfx.stopEmoteTrack(0.12);
            callbacks.onEmoteAutoStop?.();
          }
        }
      }

      if (hero) {
        const runningTrail = vaultOpen && activeCat === 'tr';
        const previewingEmote = vaultOpen && activeCat === 'em';
        const activeEmoteIdx = previewingEmote ? previewEmoteIdx : lobbyEmoteIdx;
        const performingEmote = activeEmoteIdx !== null && activeEmoteIdx >= 0 && activeEmoteIdx < EMOTES.length;
        const activeEm = performingEmote ? EMOTES[activeEmoteIdx!] : null;
        const tallMove =
          activeEm?.style === 'backflip' || activeEm?.style === 'balltricks' || activeEm?.style === 'sui';
        const baseScale = performingEmote
          ? tallMove
            ? vaultOpen
              ? 1.32
              : 1.36
            : vaultOpen
              ? 1.48
              : 1.54
          : vaultOpen
            ? 1.82
            : SQUAD_SLOT_LAYOUT[0].scale;
        const baseY = vaultOpen ? 0.92 : 0.14;
        hero.position.set(
          0,
          baseY +
            (vaultOpen
              ? runningTrail
                ? Math.abs(Math.sin(t * 7)) * 0.08
                : 0
              : performingEmote
                ? 0
                : Math.max(0, Math.sin(t * 2.2)) * 0.015),
          vaultOpen ? 0 : SQUAD_SLOT_LAYOUT[0].z
        );
        hero.rotation.y = runningTrail
          ? 0.45 + Math.sin(t * 0.8) * 0.15 + input.lobbySpin
          : performingEmote
            ? (activeEm?.style === 'backflip' ? 0.42 : Math.sin(t * 1.1) * 0.14) +
              (performance.now() - input.lobbyInteractAt < 4000 ? input.lobbySpin * 0.65 : 0)
            : input.lobbySpin + (vaultOpen ? 0.34 : Math.sin(t * 0.9) * 0.14);
        hero.rotation.x = 0; // Horizontal-only rotation
        if (performingEmote && activeEm) {
          const animTime = activeEm.audioUrl
            ? sfx.getEmoteTrackTime(Math.max(0, t - lobbyEmoteStartT))
            : Math.max(0, t - (previewingEmote ? 0 : lobbyEmoteStartT));
          poseCelebrationBean(hero, activeEm.style, animTime);
          hero.scale.setScalar(baseScale);

          // Live musical / celebration sparkle VFX particles around the dancing hero
          emoteVfxTimer -= dt;
          if (emoteVfxTimer <= 0) {
            emoteVfxTimer = activeEm.audioUrl ? 0.38 : 0.62;
            const ringY = baseY + (activeEm.style === 'backflip' ? 0.35 : 0.18);
            const ang = Math.random() * Math.PI * 2;
            particles.emit(
              Math.cos(ang) * 0.95,
              ringY + 0.95 + Math.random() * 0.9,
              Math.sin(ang) * 0.65,
              activeEm.c,
              3,
              2.2,
              -1.6,
              0.78,
              0.68
            );
          }
        } else {
          animateBean(hero, runningTrail ? 1.0 : 0.08, false, runningTrail ? t * 1.15 : t);
          squashBean(hero, baseScale, runningTrail ? Math.cos(t * 7) * 5 : Math.cos(t * 2.2) * 1.4);
        }

        if (runningTrail && previewTrailIdx > 0) {
          trailEmitTimer -= dt;
          if (trailEmitTimer <= 0) {
            trailEmitTimer = 0.055;
            particles.emitTrail(
              -0.35 + (Math.random() - 0.5) * 0.4,
              1.45 + Math.random() * 0.6,
              -0.45,
              previewTrailIdx,
              1.2,
              1.2,
              1.05
            );
          }
        }
      }

      if (pedestalKart) {
        pedestalKart.rotation.y = 0.36 + input.lobbySpin;
        pedestalKart.rotation.x = 0;
        pedestalKart.position.y = 0.94 + Math.sin(t * 2.4) * 0.03;
      }
      if (pedestalWeapon) {
        pedestalWeapon.rotation.y = 0.55 + input.lobbySpin * 1.1;
        pedestalWeapon.rotation.x = 0;
        pedestalWeapon.position.y = 1.54 + Math.sin(t * 2.8) * 0.06;
      }

      // Animate live Squad Mates on podium pads (with synced activeEmote playback)
      const nowMs = Date.now();
      for (let slotIdx = 1; slotIdx <= 3; slotIdx++) {
        const slot = squadRigSlots[slotIdx];
        if (!slot || vaultOpen) continue;
        const cfg = SQUAD_SLOT_LAYOUT[slotIdx];
        const ae = slot.member.activeEmote;
        const em = ae && ae.emoteIdx >= 0 && ae.emoteIdx < EMOTES.length ? EMOTES[ae.emoteIdx] : null;
        if (em && ae) {
          const animTime = Math.max(0, (nowMs - ae.startedAtMs) / 1000);
          slot.mesh.position.set(cfg.x, 0.14, cfg.z);
          slot.mesh.rotation.y = cfg.rotY + Math.sin(t * 1.1 + slotIdx) * 0.1;
          poseCelebrationBean(slot.mesh, em.style, animTime);
          slot.mesh.scale.setScalar(cfg.scale * 0.93);
          slot.vfxTimer -= dt;
          if (slot.vfxTimer <= 0) {
            slot.vfxTimer = 0.65;
            particles.emit(cfg.x, 1.35, cfg.z, em.c, 2, 1.9, -1.5, 0.68, 0.58);
          }
        } else {
          slot.mesh.position.set(cfg.x, 0.14 + Math.max(0, Math.sin(t * 2.1 + slotIdx * 1.2)) * 0.012, cfg.z);
          slot.mesh.rotation.y = cfg.rotY + Math.sin(t * 0.8 + slotIdx) * 0.12;
          animateBean(slot.mesh, 0.09, false, t * 0.92 + slotIdx * 1.3, false);
          squashBean(slot.mesh, cfg.scale, Math.cos(t * 2.1 + slotIdx * 1.2) * 1.2);
        }
      }

      // Pulse empty pad + glyphs subtly (clean NormalBlending opacity)
      for (let slotIdx = 1; slotIdx <= 3; slotIdx++) {
        const g = padPlusGlyphs[slotIdx];
        if (g.visible) {
          (g.material as THREE.MeshBasicMaterial).opacity = 0.72 + Math.sin(t * 3.0 + slotIdx) * 0.22;
        }
      }

      // Keep leader pad ring subtly alive
      if (!vaultOpen && squadMembersState.length > 0) {
        const selfM = squadMembersState.find((m) => m.slotIndex === 0);
        if (selfM) {
          (padRings[0].material as THREE.MeshBasicMaterial).color.setHex(selfM.ready ? 0x4ade80 : 0xffd54f);
        }
      }

      specUpdateAccum += dt;
      if (specUpdateAccum >= 0.042) {
        specUpdateAccum = 0;
        for (let i = 0; i < specData.length; i++) {
          const [sx, sy, sz, ph] = specData[i];
          const hop = Math.abs(Math.sin(t * 2.2 + ph)) * 0.18;
          specDummy.position.set(sx, sy + hop, sz);
          specDummy.rotation.z = Math.sin(t * 2.0 + ph) * 0.08;
          specDummy.updateMatrix();
          specBody.setMatrixAt(i, specDummy.matrix);
          specDummy.position.set(sx, sy + 0.5 + hop, sz);
          specDummy.rotation.z = 0;
          specDummy.updateMatrix();
          specHead.setMatrixAt(i, specDummy.matrix);
        }
        specBody.instanceMatrix.needsUpdate = specHead.instanceMatrix.needsUpdate = true;
      }
      spotlight.intensity = vaultOpen ? 0.54 : 0.14;

      pring.scale.setScalar(1 + Math.sin(t * 3) * 0.025);
      pring2.scale.setScalar(1 + Math.cos(t * 3) * 0.025);
      trophy.rotation.y = t * 0.65;
      trophy.position.y = 1.92 + Math.sin(t * 2) * 0.08;

      for (let i = 0; i < 100; i++) {
        cfp[i * 3 + 1] -= dt * (0.8 + (i % 3) * 0.3);
        if (cfp[i * 3 + 1] < 0) cfp[i * 3 + 1] = 9;
      }
      cfg.attributes.position.needsUpdate = true;
    },
  };
}
