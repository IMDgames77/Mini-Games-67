import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  buildSocketAccessoryProp,
  captureRendererThumbnail,
  disposeObject3D,
  findBoneSocket,
  GlbAssetManager,
} from '../assetManager';
import { sfx } from '../audio';
import { type GlbAuditSummary, type ManifestSocketId } from '../contentManifest';
import { pushDevLog } from '../devLog';
import {
  animateBean,
  buildBean,
  poseCelebrationBean,
  poseKnockedBean,
  poseShooterBean,
  squashBean,
  type WinnerCelebrationStyle,
} from '../meshes';
import { EMOTES, SKINS } from '../rules';
import {
  type DevAnimState,
  type DevLightingPreset,
  type DevRoomApi,
  type DevRoomStats,
  type ModeBuilderContext,
  type ModeController,
} from './types';

function createMetricGridTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182234';
  ctx.fillRect(0, 0, size, size);

  // Subtle checkerboard quadrant variation
  ctx.fillStyle = '#1d293e';
  ctx.fillRect(0, 0, size / 2, size / 2);
  ctx.fillRect(size / 2, size / 2, size / 2, size / 2);

  // Sub-meter lines (0.25m divisions)
  ctx.strokeStyle = 'rgba(148,163,184,0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // 1-meter grid lines
  ctx.strokeStyle = 'rgba(56,189,248,0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = (i / 4) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Border frame + metric marker
  ctx.strokeStyle = 'rgba(56,189,248,0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.fillStyle = 'rgba(186,230,253,0.65)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('4m', 14, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTargetDummyGroup(): {
  root: THREE.Group;
  hitFlashMat: THREE.MeshStandardMaterial;
  head: THREE.Mesh;
} {
  const root = new THREE.Group();
  root.name = 'dev_target_dummy';

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.55 });
  const hitFlashMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.35,
    metalness: 0.2,
    emissive: 0x881337,
    emissiveIntensity: 0.15,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.1 });

  const sled = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.9), baseMat);
  sled.position.y = 0.11;
  sled.castShadow = sled.receiveShadow = true;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.35, 12), baseMat);
  pole.position.y = 0.85;
  pole.castShadow = true;

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.95, 14), hitFlashMat);
  torso.position.y = 1.6;
  torso.castShadow = true;

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 22), whiteMat);
  ring.position.set(0, 1.65, 0.43);

  const bull = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), whiteMat);
  bull.position.set(0, 1.65, 0.48);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), hitFlashMat);
  head.position.y = 2.42;
  head.castShadow = true;

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.14), baseMat);
  visor.position.set(0, 2.45, 0.27);

  root.add(sled, pole, torso, ring, bull, head, visor);
  return { root, hitFlashMat, head };
}

function buildTurntableGroup(): { group: THREE.Group; spinPlate: THREE.Group; ringMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.name = 'showcase_turntable';

  const outerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.65, 0.28, 36),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.65 })
  );
  outerPlinth.position.y = 0.14;
  outerPlinth.receiveShadow = true;
  outerPlinth.castShadow = true;

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.35,
  });
  const neonRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.065, 10, 48), ringMat);
  neonRing.rotation.x = Math.PI / 2;
  neonRing.position.y = 0.3;

  const spinPlate = new THREE.Group();
  spinPlate.position.y = 0.32;

  const topDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.98, 2.04, 0.1, 36),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.5 })
  );
  topDisc.position.y = -0.05;
  topDisc.receiveShadow = true;

  const tickMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.24), tickMat);
    tick.position.set(Math.sin(a) * 1.72, 0.01, Math.cos(a) * 1.72);
    tick.rotation.y = a;
    spinPlate.add(tick);
  }

  spinPlate.add(topDisc);
  group.add(outerPlinth, neonRing, spinPlate);
  return { group, spinPlate, ringMat };
}

export function buildDevRoomMode(ctx: ModeBuilderContext): ModeController {
  const { scene, camera, renderer, particles, input, callbacks, isSoftwareGl } = ctx;
  const assetMgr = new GlbAssetManager();

  // OrbitControls for studio inspection
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.35, 0);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.0;
  controls.maxDistance = 24;
  controls.maxPolarAngle = Math.PI * 0.49;
  camera.position.set(3.4, 3.0, 6.2);
  controls.update();

  // Replace default engine lights with controlled switchable lighting rig
  scene.children
    .filter((o) => (o as THREE.Light).isLight)
    .forEach((l) => scene.remove(l));

  const isMobileTouch =
    typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
  const hemiLight = new THREE.HemisphereLight(0xbce7ff, 0x1e293b, isMobileTouch ? 0.92 : 0.75);
  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.65);
  keyLight.position.set(8, 12, 7);
  keyLight.castShadow = !isSoftwareGl && !isMobileTouch;
  keyLight.shadow.mapSize.set(512, 512);
  keyLight.shadow.camera.left = keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.camera.right = keyLight.shadow.camera.top = 16;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
  rimLight.position.set(-8, 6, -9);
  const flatAmbient = new THREE.AmbientLight(0xffffff, 0);
  scene.add(hemiLight, keyLight, rimLight, flatAmbient);

  // Metric Calibrated Grid Floor (64m x 64m)
  const gridTex = createMetricGridTexture();
  gridTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const floorMat = new THREE.MeshStandardMaterial({
    map: gridTex,
    roughness: 0.72,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 64, 16, 16), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Scale reference pillars (1m, 2m, 4m) along back-left axis
  const pillarGroup = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.3 });
  [1, 2, 4].forEach((h, i) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), pillarMat);
    p.position.set(-6.5 + i * 0.9, h / 2, -6.2);
    p.castShadow = p.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), capMat);
    cap.position.set(-6.5 + i * 0.9, h + 0.04, -6.2);
    pillarGroup.add(p, cap);
  });
  scene.add(pillarGroup);

  // Showcase Turntable Pedestal at origin
  const turntable = buildTurntableGroup();
  scene.add(turntable.group);

  // Soft contact shadow directly under showcase model
  const shadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  turntable.spinPlate.add(contactShadow);

  // Moving Target Dummy on calibrated rail track
  const railBar = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 0.12, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 })
  );
  railBar.position.set(0, 0.06, -5.0);
  scene.add(railBar);
  const dummy = buildTargetDummyGroup();
  dummy.root.position.set(0, 0, -5.0);
  scene.add(dummy.root);

  // Interactive Sandbox Test Hero (WASD + Space) beside turntable
  let runnerSkinIdx = callbacks.getSave().sk ?? 0;
  let previewHatIdx = callbacks.getSave().hat ?? 0;
  let runnerMesh = buildBean(SKINS[runnerSkinIdx] ?? SKINS[0], previewHatIdx, runnerSkinIdx, {
    guardMaskShape: callbacks.getSave().guardMaskShape,
  });
  runnerMesh.position.set(-4.6, 0, -1.6);
  runnerMesh.rotation.y = 0.65;
  scene.add(runnerMesh);
  let runnerVy = 0;
  let runnerOnGround = true;
  let runnerLandAmt = 0;
  const physicsCfg = { speed: 7.5, jumpForce: 10.5, gravity: 24 };

  // Showcase Model State (Built-in procedural Bean OR custom loaded GLB)
  let currentShowcaseRoot: THREE.Object3D | null = null;
  let currentBean: THREE.Group | null = null;
  let isCustomGlb = false;
  let activeMixer: THREE.AnimationMixer | null = null;
  let activeAction: THREE.AnimationAction | null = null;
  let loadedClips: THREE.AnimationClip[] = [];
  let crossFadeSec = 0.25;
  let animState: DevAnimState = 'idle';
  let activeEmoteIdx: number | null = null;
  let emoteTimer = 0;
  let turntableSpin = true;
  let wireframeEnabled = false;
  let boundsEnabled = false;
  let skeletonEnabled = false;
  let socketsCfg = { back: false, head: false, hand: false };
  const activeSocketProps: Partial<Record<Exclude<ManifestSocketId, 'none'>, THREE.Object3D>> = {};
  let boxHelper: THREE.BoxHelper | null = null;
  let skeletonHelper: THREE.SkeletonHelper | null = null;
  let lastDisposed: DevRoomStats['lastDisposed'] = null;
  let dummyHitTimer = 0;
  let fpsSmooth = 60;
  let lastFpsSampleMs = performance.now();
  let frameCounter = 0;

  const rebuildHelpers = () => {
    if (boxHelper) {
      scene.remove(boxHelper);
      boxHelper.dispose();
      boxHelper = null;
    }
    if (skeletonHelper) {
      scene.remove(skeletonHelper);
      skeletonHelper.dispose();
      skeletonHelper = null;
    }
    if (boundsEnabled && currentShowcaseRoot) {
      boxHelper = new THREE.BoxHelper(currentShowcaseRoot, 0x38bdf8);
      scene.add(boxHelper);
    }
    if (skeletonEnabled && currentShowcaseRoot) {
      let hasBone = false;
      currentShowcaseRoot.traverse((o) => {
        if ((o as THREE.Bone).isBone) hasBone = true;
      });
      if (hasBone) {
        skeletonHelper = new THREE.SkeletonHelper(currentShowcaseRoot);
        scene.add(skeletonHelper);
      }
    }
  };

  const applyWireframeToTarget = (root: THREE.Object3D | null) => {
    if (!root) return;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if ('wireframe' in mat) {
          (mat as THREE.MeshStandardMaterial).wireframe = wireframeEnabled;
        }
      });
    });
  };

  const clearSocketProps = () => {
    (['back', 'head', 'hand'] as const).forEach((s) => {
      const prop = activeSocketProps[s];
      if (prop) {
        disposeObject3D(prop);
        delete activeSocketProps[s];
      }
    });
  };

  const attachEnabledSockets = () => {
    clearSocketProps();
    if (!currentShowcaseRoot) return;
    (['back', 'head', 'hand'] as const).forEach((socket) => {
      if (!socketsCfg[socket]) return;
      const prop = buildSocketAccessoryProp(socket);
      const bone = isCustomGlb ? findBoneSocket(currentShowcaseRoot!, socket) : null;
      if (bone) {
        prop.position.set(0, 0, 0);
        bone.add(prop);
      } else {
        currentShowcaseRoot!.add(prop);
      }
      activeSocketProps[socket] = prop;
    });
    applyWireframeToTarget(currentShowcaseRoot);
  };

  const disposeCurrentShowcase = () => {
    clearSocketProps();
    if (activeMixer && currentShowcaseRoot) {
      activeMixer.stopAllAction();
      activeMixer.uncacheRoot(currentShowcaseRoot);
    }
    activeMixer = null;
    activeAction = null;
    loadedClips = [];
    if (boxHelper) {
      scene.remove(boxHelper);
      boxHelper.dispose();
      boxHelper = null;
    }
    if (skeletonHelper) {
      scene.remove(skeletonHelper);
      skeletonHelper.dispose();
      skeletonHelper = null;
    }
    if (currentShowcaseRoot) {
      const stats = disposeObject3D(currentShowcaseRoot);
      lastDisposed = stats;
      currentShowcaseRoot = null;
      currentBean = null;
      isCustomGlb = false;
      pushDevLog(
        'info',
        'Dispose',
        `تم تحرير ${stats.geometries} هندسة، ${stats.materials} مادة، ${stats.textures} خامة من الذاكرة.`
      );
      return stats;
    }
    return { geometries: 0, materials: 0, textures: 0 };
  };

  const mountBuiltInSkin = (skinIdx: number) => {
    disposeCurrentShowcase();
    const safeIdx = Math.max(0, Math.min(SKINS.length - 1, skinIdx));
    runnerSkinIdx = safeIdx;
    const bean = buildBean(SKINS[safeIdx], previewHatIdx, safeIdx, {
      guardMaskShape: callbacks.getSave().guardMaskShape,
    });
    bean.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = !isMobileTouch && !isSoftwareGl;
        o.receiveShadow = !isMobileTouch && !isSoftwareGl;
      }
    });
    turntable.spinPlate.add(bean);
    currentShowcaseRoot = bean;
    currentBean = bean;
    isCustomGlb = false;
    attachEnabledSockets();
    applyWireframeToTarget(bean);
    rebuildHelpers();
  };

  const mountGlbAsset = (root: THREE.Group, animations: THREE.AnimationClip[]) => {
    disposeCurrentShowcase();
    turntable.spinPlate.add(root);
    currentShowcaseRoot = root;
    currentBean = null;
    isCustomGlb = true;
    loadedClips = animations;
    if (animations.length > 0) {
      activeMixer = new THREE.AnimationMixer(root);
      const action = activeMixer.clipAction(animations[0]);
      action.play();
      activeAction = action;
    }
    attachEnabledSockets();
    applyWireframeToTarget(root);
    rebuildHelpers();
  };

  const playGlbClip = (clipName: string) => {
    if (!activeMixer || loadedClips.length === 0) return;
    const clip =
      THREE.AnimationClip.findByName(loadedClips, clipName) ??
      loadedClips.find((c) => c.name.toLowerCase().includes(clipName.toLowerCase()));
    if (!clip) {
      pushDevLog('warn', 'AnimMixer', `المقطع غير موجود: ${clipName}`);
      return;
    }
    const nextAction = activeMixer.clipAction(clip);
    nextAction.reset();
    nextAction.play();
    if (activeAction && activeAction !== nextAction) {
      activeAction.crossFadeTo(nextAction, Math.max(0.05, crossFadeSec), true);
    }
    activeAction = nextAction;
    pushDevLog('info', 'AnimMixer', `تشغيل الحركة: ${clip.name} (crossFade ${crossFadeSec.toFixed(2)}s)`);
  };

  const setLighting = (preset: DevLightingPreset) => {
    if (preset === 'studio') {
      scene.background = new THREE.Color(0x162032);
      scene.fog = new THREE.Fog(0x162032, 22, 62);
      hemiLight.color.setHex(0xbce7ff);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.78;
      keyLight.color.setHex(0xfff4d6);
      keyLight.intensity = 1.65;
      keyLight.position.set(8, 12, 7);
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 0.72;
      flatAmbient.intensity = 0;
      turntable.ringMat.color.setHex(0x38bdf8);
      turntable.ringMat.emissive.setHex(0x0284c7);
    } else if (preset === 'sunset') {
      scene.background = new THREE.Color(0x2a1d28);
      scene.fog = new THREE.Fog(0x2a1d28, 20, 58);
      hemiLight.color.setHex(0xfdba74);
      hemiLight.groundColor.setHex(0x3b1d33);
      hemiLight.intensity = 0.65;
      keyLight.color.setHex(0xffb74d);
      keyLight.intensity = 2.1;
      keyLight.position.set(-10, 6, 8);
      rimLight.color.setHex(0xf43f5e);
      rimLight.intensity = 0.85;
      flatAmbient.intensity = 0;
      turntable.ringMat.color.setHex(0xfbbf24);
      turntable.ringMat.emissive.setHex(0xd97706);
    } else if (preset === 'night') {
      scene.background = new THREE.Color(0x050a18);
      scene.fog = new THREE.Fog(0x050a18, 18, 52);
      hemiLight.color.setHex(0x38bdf8);
      hemiLight.groundColor.setHex(0x020617);
      hemiLight.intensity = 0.36;
      keyLight.color.setHex(0xe0f2fe);
      keyLight.intensity = 0.95;
      keyLight.position.set(6, 10, 6);
      rimLight.color.setHex(0xa855f7);
      rimLight.intensity = 1.4;
      flatAmbient.intensity = 0;
      turntable.ringMat.color.setHex(0xa855f7);
      turntable.ringMat.emissive.setHex(0x7e22ce);
    } else {
      scene.background = new THREE.Color(0x334155);
      scene.fog = null;
      hemiLight.intensity = 0.1;
      keyLight.intensity = 0.25;
      rimLight.intensity = 0.1;
      flatAmbient.intensity = 1.65;
      turntable.ringMat.color.setHex(0xe2e8f0);
      turntable.ringMat.emissive.setHex(0x64748b);
    }
    pushDevLog('info', 'Lighting', `تم التبديل إلى إضاءة: ${preset}`);
  };

  const spawnParticleBurst = () => {
    particles.emit(0, 1.45, 0, 0x38bdf8, 18, 6.2);
    particles.emit(0, 1.85, 0, 0xfacc15, 14, 5.2);
    dummyHitTimer = 0.35;
    particles.emit(dummy.root.position.x, 1.8, dummy.root.position.z, 0xf43f5e, 14, 5.5);
    particles.spawnShockwave(dummy.root.position.x, 1.15, dummy.root.position.z, 0xf43f5e, 1.6, 0.32);
    sfx.click();
    pushDevLog('info', 'Particles', 'تم تشغيل دفعة جزيئات الاختبار + إصابة الدمية.');
  };

  // Start with player's current equipped skin on turntable
  mountBuiltInSkin(runnerSkinIdx);
  setLighting('studio');
  pushDevLog('info', 'DevRoom', 'غرفة المطور جاهزة — اسحب للتدوير أو استخدم WASD + Space لاختبار الشخصية.');

  const api: DevRoomApi = {
    setLighting,
    setWireframe: (enabled) => {
      wireframeEnabled = enabled;
      applyWireframeToTarget(currentShowcaseRoot);
      floorMat.wireframe = enabled;
      applyWireframeToTarget(dummy.root);
      applyWireframeToTarget(runnerMesh);
    },
    setShowBounds: (enabled) => {
      boundsEnabled = enabled;
      rebuildHelpers();
    },
    setShowSkeleton: (enabled) => {
      skeletonEnabled = enabled;
      rebuildHelpers();
    },
    setTurntableSpin: (enabled) => {
      turntableSpin = enabled;
    },
    setSockets: (sockets) => {
      socketsCfg = { ...sockets };
      attachEnabledSockets();
      rebuildHelpers();
    },
    setPhysics: (cfg) => {
      physicsCfg.speed = Math.max(2, Math.min(20, cfg.speed));
      physicsCfg.jumpForce = Math.max(4, Math.min(22, cfg.jumpForce));
      physicsCfg.gravity = Math.max(8, Math.min(50, cfg.gravity));
    },
    setAnimState: (state) => {
      animState = state;
      if (state !== 'emote') {
        activeEmoteIdx = null;
        sfx.stopEmoteTrack(0.08);
      }
      if (isCustomGlb && loadedClips.length > 0) {
        const keywords: Record<DevAnimState, string[]> = {
          idle: ['idle', 'stand'],
          run: ['run', 'walk', 'sprint'],
          jump: ['jump', 'air'],
          aim: ['aim', 'shoot', 'idle'],
          fall: ['fall', 'land'],
          celebrate: ['dance', 'win', 'celebrate', 'victory'],
          emote: ['emote', 'dance'],
        };
        const match = loadedClips.find((c) =>
          keywords[state].some((k) => c.name.toLowerCase().includes(k))
        );
        if (match) playGlbClip(match.name);
      }
    },
    setCrossFadeSec: (sec) => {
      crossFadeSec = Math.max(0.05, Math.min(1.5, sec));
    },
    playGlbClip,
    playEmoteIndex: (idx) => {
      activeEmoteIdx = idx;
      emoteTimer = 0;
      if (idx === null) {
        animState = 'idle';
        sfx.stopEmoteTrack(0.08);
        return;
      }
      animState = 'emote';
      const em = EMOTES[idx];
      if (em?.audioUrl) {
        sfx.playEmoteTrack(em.style, em.audioUrl, { loop: true, volume: 0.72 });
      } else {
        sfx.stopEmoteTrack(0.08);
      }
      particles.emit(0, 1.2, 0, em?.c ?? 0x38bdf8, 16, 4.5);
    },
    previewSkinIndex: (idx) => {
      mountBuiltInSkin(idx);
      pushDevLog('info', 'Vault', `معاينة السكن: ${SKINS[idx]?.n ?? idx}`);
    },
    previewHatIndex: (hatIdx) => {
      previewHatIdx = Math.max(0, hatIdx);
      mountBuiltInSkin(runnerSkinIdx);
      pushDevLog('info', 'Vault', `معاينة القبعة/الماسك: #${previewHatIdx}`);
    },
    loadGlbFile: async (file) => {
      const loaded = await assetMgr.loadFromFile(file);
      mountGlbAsset(loaded.scene, loaded.animations);
      return { clips: loaded.animations.map((c) => c.name || 'clip'), audit: loaded.audit };
    },
    loadGlbUrl: async (url, label) => {
      const loaded = await assetMgr.loadFromUrl(url);
      mountGlbAsset(loaded.scene, loaded.animations);
      pushDevLog('info', 'GLTFLoader', `تم تحميل ${label ?? url}`);
      return { clips: loaded.animations.map((c) => c.name || 'clip'), audit: loaded.audit };
    },
    disposeCustomModel: () => {
      const res = disposeCurrentShowcase();
      mountBuiltInSkin(runnerSkinIdx);
      return res;
    },
    spawnParticleBurst,
    captureThumbnail: () => {
      const shot = captureRendererThumbnail(renderer, scene, camera);
      if (shot) pushDevLog('info', 'Thumbnail', 'تم التقاط صورة معاينة WebP بنجاح.');
      return shot;
    },
    resetRunner: () => {
      runnerMesh.position.set(-4.6, 0, -1.6);
      runnerMesh.rotation.y = 0.65;
      runnerVy = 0;
      runnerOnGround = true;
    },
    setPixelRatioOverride: (dpr) => {
      if (isSoftwareGl) return;
      const target = dpr === null ? Math.min(window.devicePixelRatio || 1, 1.75) : Math.max(1, Math.min(2, dpr));
      renderer.setPixelRatio(target);
      pushDevLog('info', 'Emulator', `تم ضبط DPR على ${target.toFixed(2)}x`);
    },
    getStats: (): DevRoomStats => {
      const perfMem = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory;
      const jsHeapMb = perfMem?.usedJSHeapSize
        ? Math.round((perfMem.usedJSHeapSize / (1024 * 1024)) * 10) / 10
        : null;
      return {
        fps: Math.round(fpsSmooth),
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        jsHeapMb,
        pixelRatio: renderer.getPixelRatio(),
        isSoftwareGl,
        lastDisposed,
      };
    },
  };

  ctx.onDevRoomReady?.(api);

  return {
    update: (dt, elapsed) => {
      frameCounter++;
      const now = performance.now();
      if (now - lastFpsSampleMs >= 450) {
        const inst = (frameCounter * 1000) / Math.max(1, now - lastFpsSampleMs);
        fpsSmooth = fpsSmooth * 0.65 + inst * 0.35;
        frameCounter = 0;
        lastFpsSampleMs = now;
      }

      controls.update();

      if (turntableSpin) {
        turntable.spinPlate.rotation.y += dt * 0.62;
      }

      // Moving Target Dummy along calibrated track
      dummy.root.position.x = Math.sin(elapsed * 1.45) * 4.8;
      dummy.head.rotation.y = Math.sin(elapsed * 2.2) * 0.35;
      if (dummyHitTimer > 0) {
        dummyHitTimer = Math.max(0, dummyHitTimer - dt);
        dummy.hitFlashMat.emissiveIntensity = 0.25 + dummyHitTimer * 3.8;
      } else {
        dummy.hitFlashMat.emissiveIntensity = 0.14;
      }

      // Update GLB AnimationMixer or procedural BeanRig animation
      if (activeMixer) {
        activeMixer.update(dt);
      } else if (currentBean) {
        if (animState === 'emote' && activeEmoteIdx !== null) {
          emoteTimer += dt;
          const style = (EMOTES[activeEmoteIdx]?.style ?? 'wave') as WinnerCelebrationStyle;
          poseCelebrationBean(currentBean, style, emoteTimer);
        } else if (animState === 'celebrate') {
          poseCelebrationBean(currentBean, 'sui', elapsed);
        } else if (animState === 'run') {
          animateBean(currentBean, 1.0, false, elapsed * 1.35);
        } else if (animState === 'jump') {
          animateBean(currentBean, 0.2, true, elapsed);
          squashBean(currentBean, 1, 5.5, 0);
        } else if (animState === 'aim') {
          poseShooterBean(currentBean, null, 0, false, elapsed, 0, false);
        } else if (animState === 'fall') {
          poseKnockedBean(currentBean, null, elapsed, 0.4);
        } else {
          animateBean(currentBean, 0.0, false, elapsed * 0.6);
        }
      }

      if (boxHelper) boxHelper.update();

      // Interactive Sandbox Runner (WASD / Arrow keys + Space jump)
      const k = input.keys;
      const moveX = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      const moveZ = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
      const mag = Math.hypot(moveX, moveZ);
      if (mag > 0.05) {
        const nx = moveX / mag;
        const nz = moveZ / mag;
        runnerMesh.position.x = Math.max(-14, Math.min(14, runnerMesh.position.x + nx * physicsCfg.speed * dt));
        runnerMesh.position.z = Math.max(-14, Math.min(14, runnerMesh.position.z + nz * physicsCfg.speed * dt));
        runnerMesh.rotation.y = Math.atan2(nx, nz);
      }

      if (k.Space && runnerOnGround) {
        runnerVy = physicsCfg.jumpForce;
        runnerOnGround = false;
      }
      if (!runnerOnGround || runnerMesh.position.y > 0) {
        runnerVy -= physicsCfg.gravity * dt;
        runnerMesh.position.y += runnerVy * dt;
        if (runnerMesh.position.y <= 0) {
          runnerMesh.position.y = 0;
          runnerVy = 0;
          runnerOnGround = true;
          runnerLandAmt = 1;
        }
      }
      runnerLandAmt = Math.max(0, runnerLandAmt - dt * 5);
      animateBean(runnerMesh, mag > 0.05 ? 1 : 0, !runnerOnGround, elapsed * 1.1);
      squashBean(runnerMesh, 1, runnerVy, runnerLandAmt);
    },
    onSaveChanged: (save) => {
      if (save.sk !== runnerSkinIdx && !isCustomGlb) {
        mountBuiltInSkin(save.sk);
      }
    },
    playEmote: (idx) => {
      api.playEmoteIndex(idx);
    },
    dispose: () => {
      ctx.onDevRoomReady?.(null);
      sfx.stopEmoteTrack(0.05);
      controls.dispose();
      disposeCurrentShowcase();
      disposeObject3D(runnerMesh);
      disposeObject3D(dummy.root);
      disposeObject3D(turntable.group);
      disposeObject3D(pillarGroup);
      gridTex.dispose();
      shadowTex.dispose();
      assetMgr.dispose();
    },
  };
}
