import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildBean,
  buildCrown,
  buildGun,
  buildKart,
  buildPirateHat,
  buildSamuraiKabuto,
  buildSpaceHelmet,
  buildValkyrieHelm,
  poseCelebrationBean,
} from './meshes';
import { getCachedGlbSkin, loadGlbSkinTemplate } from './glbRigAdapter';
import { getCachedGlbHat, loadGlbHatTemplate } from './glbHatAdapter';
import { getCachedWeaponPack } from './glbWeaponAdapter';
import {
  EMOTES,
  HATS,
  KARTS,
  SHOP_TABS,
  SKINS,
  TRAILS,
  WEAPON_SKINS,
  type GuardMaskShape,
  type ShopCategory,
} from './rules';

const THUMB_CACHE = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCam: THREE.PerspectiveCamera | null = null;
let sharedEnvMap: THREE.Texture | null = null;
let disposeTimer: number | null = null;

function getThumbContext(): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
} | null {
  if (typeof document === 'undefined') return null;
  if (disposeTimer) {
    window.clearTimeout(disposeTimer);
    disposeTimer = null;
  }
  if (sharedRenderer) {
    try {
      if (sharedRenderer.getContext().isContextLost()) {
        releaseThumbRendererNow();
      }
    } catch {
      releaseThumbRendererNow();
    }
  }
  if (!sharedRenderer) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 224;
      canvas.height = 224;
      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'default',
      });
      let isSoftGl = false;
      try {
        const gl = renderer.getContext();
        if (gl && !gl.isContextLost()) {
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param) ?? '');
          isSoftGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        }
      } catch {
        isSoftGl = true;
      }
      renderer.debug.checkShaderErrors = !isSoftGl;
      renderer.setSize(224, 224, false);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setClearColor(0x000000, 0);

      const isCoarseMobile =
        typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
      const scene = new THREE.Scene();
      if (!isCoarseMobile && !isSoftGl && !renderer.getContext().isContextLost()) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        sharedEnvMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        scene.environment = sharedEnvMap;
        scene.environmentIntensity = 0.56;
      }
      scene.add(new THREE.HemisphereLight(0xbce7ff, 0x3b608e, isCoarseMobile || isSoftGl ? 0.92 : 0.68));
      const key = new THREE.DirectionalLight(0xfff4d6, 1.48);
      key.position.set(3, 5, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x5ee0ff, 0.56);
      rim.position.set(-4, 3, -3);
      scene.add(rim);

      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        sharedEnvMap?.dispose();
        sharedEnvMap = null;
        sharedRenderer = null;
        sharedScene = null;
        sharedCam = null;
      });
      sharedRenderer = renderer;
      sharedScene = scene;
      sharedCam = camera;
    } catch {
      return null;
    }
  }
  return {
    renderer: sharedRenderer,
    scene: sharedScene!,
    camera: sharedCam!,
  };
}

/** Releases the shared offscreen thumbnail WebGL context immediately to avoid mobile WebView context exhaustion */
export function releaseThumbRendererNow(): void {
  if (disposeTimer) {
    window.clearTimeout(disposeTimer);
    disposeTimer = null;
  }
  if (sharedEnvMap) {
    sharedEnvMap.dispose();
    sharedEnvMap = null;
  }
  if (sharedRenderer) {
    try {
      sharedRenderer.dispose();
      sharedRenderer.forceContextLoss();
    } catch {
      // Ignore disposed context errors
    }
    sharedRenderer = null;
    sharedScene = null;
    sharedCam = null;
  }
}

function scheduleThumbRendererCleanup(): void {
  if (disposeTimer) window.clearTimeout(disposeTimer);
  disposeTimer = window.setTimeout(() => {
    releaseThumbRendererNow();
  }, 12000);
}

function disposeTempObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m.userData?.shared) m.dispose();
      });
    }
  });
}

function getThumbCacheKey(
  cat: ShopCategory,
  idx: number,
  opts?: { guardMaskShape?: GuardMaskShape }
): string {
  const sk = cat === 'sk' ? SKINS[idx] : undefined;
  if (sk?.tp === 'guard') {
    return `${cat}${idx}_${opts?.guardMaskShape ?? 'triangle'}`;
  }
  return `${cat}${idx}`;
}

function renderSingleThumbnail(
  cat: ShopCategory,
  idx: number,
  opts?: { guardMaskShape?: GuardMaskShape }
): string | null {
  const key = getThumbCacheKey(cat, idx, opts);
  const cached = THUMB_CACHE.get(key);
  if (cached) return cached;

  const ctx = getThumbContext();
  if (!ctx) return null;
  const { renderer, scene, camera } = ctx;

  const holder = new THREE.Group();
  let lookY = 1.05;

  let canCache = true;
  if (cat === 'sk') {
    const sk = SKINS[idx] ?? SKINS[0];
    if (sk.glbPath && !getCachedGlbSkin(sk.glbPath)) {
      canCache = false;
      void loadGlbSkinTemplate(sk.glbPath);
    }
    const bean = buildBean(sk, 0, idx, { guardMaskShape: opts?.guardMaskShape });
    bean.rotation.y = 0.26;
    // Hide ground shadow plane in card portrait so silhouette floats crisply
    bean.children.forEach((ch) => {
      if ((ch as THREE.Mesh).isMesh && ch.position.y < 0.03) ch.visible = false;
    });
    holder.add(bean);
    if (bean.userData.isGlb) {
      camera.position.set(0.16, 0.92, 3.25);
      lookY = 0.72;
    } else {
      camera.position.set(0.18, 1.18, 3.65);
      lookY = 0.9;
    }
  } else if (cat === 'hat') {
    if (idx === 0) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.09, 10, 24),
        new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.4 })
      );
      const slash = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.1, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xef5350 })
      );
      slash.rotation.z = Math.PI / 4;
      holder.add(ring, slash);
      camera.position.set(0, 0, 2.5);
      lookY = 0;
    } else if (idx === 1) {
      const c = buildCrown();
      c.scale.setScalar(1.3);
      c.rotation.set(0.2, 0.35, 0);
      holder.add(c);
      camera.position.set(0, 0.5, 2.65);
      lookY = 0.36;
    } else if (idx === 5) {
      const ph = buildPirateHat();
      ph.scale.setScalar(0.95);
      ph.rotation.set(0.18, 0.4, 0);
      holder.add(ph);
      camera.position.set(0, 0.42, 3.05);
      lookY = 0.22;
    } else if (idx === 6) {
      const vh = buildValkyrieHelm();
      vh.scale.setScalar(0.98);
      vh.rotation.set(0.18, 0.4, 0);
      holder.add(vh);
      camera.position.set(0, 0.42, 3.05);
      lookY = 0.25;
    } else if (idx === 7) {
      const sh = buildSpaceHelmet();
      sh.scale.setScalar(1.0);
      sh.rotation.set(0.14, 0.36, 0);
      holder.add(sh);
      camera.position.set(0, 0.14, 2.75);
      lookY = 0.04;
    } else if (idx === 8) {
      const kb = buildSamuraiKabuto();
      kb.scale.setScalar(0.96);
      kb.rotation.set(0.16, 0.38, 0);
      holder.add(kb);
      camera.position.set(0, 0.38, 2.85);
      lookY = 0.22;
    } else {
      const hatItem = HATS[idx];
      if (hatItem?.glbPath && !getCachedGlbHat(hatItem.glbPath)) {
        canCache = false;
      }
      const mannequin = buildBean(SKINS[1], idx);
      mannequin.rotation.y = 0.24;
      mannequin.children.forEach((ch) => {
        if ((ch as THREE.Mesh).isMesh && ch.position.y < 0.03) ch.visible = false;
      });
      holder.add(mannequin);
      if (hatItem?.fitMode === 'fullMask') {
        camera.position.set(0.24, 1.38, 2.38);
        lookY = 1.24;
      } else if (hatItem?.fitMode === 'wizard') {
        camera.position.set(0.22, 1.56, 2.65);
        lookY = 1.32;
      } else {
        camera.position.set(0.18, 1.48, 2.24);
        lookY = 1.28;
      }
    }
  } else if (cat === 'kt') {
    const kItem = KARTS[idx] ?? KARTS[0];
    const kb = buildKart(kItem.c, idx);
    kb.g.rotation.y = 0.62;
    holder.add(kb.g);
    camera.position.set(0.2, 1.9, 4.7);
    lookY = 0.55;
  } else if (cat === 'wp') {
    const ws = WEAPON_SKINS[idx] ?? WEAPON_SKINS[0];
    if (ws.glbWeaponName && !getCachedWeaponPack()) {
      canCache = false;
    }
    const gun = buildGun(0, ws, idx);
    gun.scale.setScalar(ws.glbWeaponName ? 2.1 : 2.6);
    gun.rotation.set(0.12, Math.PI * 0.42, -0.08);
    holder.add(gun);
    camera.position.set(0, 0.25, ws.glbWeaponName ? 2.35 : 2.75);
    lookY = 0.02;
  } else if (cat === 'em') {
    const em = EMOTES[idx] ?? EMOTES[0];
    const actor = buildBean(SKINS[0], 0, 0, opts);
    actor.scale.setScalar(em.style === 'backflip' ? 0.94 : 1.06);
    const poseTime =
      em.style === 'balltricks'
        ? 1.1
        : em.style === 'backflip'
          ? 0.68
          : em.style === 'hype'
            ? 0.55
            : em.style === 'swag'
              ? 2.4
              : em.style === 'captain'
                ? 5.95
                : em.style === 'groove'
                  ? 10.2
                  : em.style === 'boogie'
                    ? 8.4
                    : 1.15;
    poseCelebrationBean(actor, em.style, poseTime);
    if (em.style === 'backflip') actor.rotation.y = 0.72;
    holder.add(actor);
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.045, 8, 28),
      new THREE.MeshBasicMaterial({ color: em.c, transparent: true, opacity: 0.72 })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.08;
    holder.add(glowRing);
    if (em.style === 'backflip') {
      camera.position.set(0.55, 1.55, 4.15);
      lookY = 1.25;
    } else if (em.style === 'balltricks') {
      camera.position.set(0.45, 1.2, 3.75);
      lookY = 0.95;
    } else {
      camera.position.set(0.35, 1.35, 3.6);
      lookY = 0.92;
    }
  } else {
    // Trails ('tr') with diverse geometric shapes & secondary accents
    const tr = TRAILS[idx];
    const col = tr?.c ?? 0x90a4ae;
    const sec = tr?.secondary ?? col;
    const shape = tr?.shape ?? 'ember';
    if (idx === 0 || shape === 'none') {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: 0xb0bec5, wireframe: true })
      );
      holder.add(orb);
    } else if (shape === 'rainbow') {
      const rainCols = [0xff4081, 0xffd740, 0x00e5ff];
      [
        [-0.36, -0.32, 0.19],
        [-0.06, -0.04, 0.28],
        [0.26, 0.28, 0.4],
      ].forEach(([px, py, r], kIdx) => {
        const gCol = rainCols[kIdx % rainCols.length];
        const s = new THREE.Mesh(
          new THREE.OctahedronGeometry(r, 0),
          new THREE.MeshPhysicalMaterial({ color: gCol, emissive: gCol, emissiveIntensity: 0.65, roughness: 0.1, clearcoat: 1 })
        );
        s.position.set(px, py, 0);
        holder.add(s);
      });
    } else if (shape === 'ring') {
      [
        [-0.34, -0.28, 0.18, col],
        [-0.04, -0.02, 0.28, sec],
        [0.26, 0.26, 0.36, col],
      ].forEach(([px, py, r, c]) => {
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(r as number, 0.065, 10, 22),
          new THREE.MeshPhysicalMaterial({ color: c as number, emissive: c as number, emissiveIntensity: 0.72, roughness: 0.15 })
        );
        torus.position.set(px as number, py as number, 0);
        torus.rotation.set(0.35, -0.3, 0.2);
        holder.add(torus);
      });
    } else if (shape === 'heart' || shape === 'sakura') {
      [
        [-0.34, -0.3, 0.16, sec],
        [-0.04, -0.04, 0.24, col],
        [0.28, 0.24, 0.32, col],
      ].forEach(([px, py, r, c]) => {
        const g = new THREE.Group();
        const mat = new THREE.MeshPhysicalMaterial({ color: c as number, emissive: c as number, emissiveIntensity: 0.55, roughness: 0.2, clearcoat: 0.9 });
        const rr = r as number;
        const p1 = new THREE.Mesh(new THREE.SphereGeometry(rr * 0.65, 12, 10), mat);
        p1.position.set(-rr * 0.38, rr * 0.25, 0);
        const p2 = new THREE.Mesh(new THREE.SphereGeometry(rr * 0.65, 12, 10), mat);
        p2.position.set(rr * 0.38, rr * 0.25, 0);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.85, rr * 1.15, 10), mat);
        tip.rotation.x = Math.PI;
        tip.position.set(0, -rr * 0.28, 0);
        g.add(p1, p2, tip);
        if (shape === 'sakura') g.rotation.z = 0.5;
        g.position.set(px as number, py as number, 0);
        holder.add(g);
      });
    } else if (shape === 'diamond' || shape === 'bolt' || shape === 'star') {
      [
        [-0.36, -0.32, 0.19, sec],
        [-0.05, -0.03, 0.29, col],
        [0.28, 0.28, 0.38, sec],
      ].forEach(([px, py, r, c]) => {
        const geo =
          shape === 'bolt'
            ? new THREE.ConeGeometry((r as number) * 0.65, (r as number) * 1.9, 4)
            : new THREE.OctahedronGeometry(r as number, 0);
        const m = new THREE.Mesh(
          geo,
          new THREE.MeshPhysicalMaterial({ color: c as number, emissive: c as number, emissiveIntensity: 0.68, roughness: 0.08, clearcoat: 1 })
        );
        m.position.set(px as number, py as number, 0);
        if (shape === 'bolt') m.rotation.z = -0.45;
        holder.add(m);
      });
    } else if (shape === 'bubble') {
      [
        [-0.34, -0.28, 0.19, col],
        [-0.02, -0.04, 0.28, sec],
        [0.26, 0.26, 0.38, col],
      ].forEach(([px, py, r, c]) => {
        const bub = new THREE.Mesh(
          new THREE.SphereGeometry(r as number, 18, 14),
          new THREE.MeshPhysicalMaterial({ color: c as number, emissive: c as number, emissiveIntensity: 0.42, transparent: true, opacity: 0.72, roughness: 0.04, clearcoat: 1 })
        );
        bub.position.set(px as number, py as number, 0);
        holder.add(bub);
      });
    } else {
      [
        [-0.36, -0.32, 0.18],
        [-0.08, -0.05, 0.28],
        [0.26, 0.28, 0.42],
      ].forEach(([px, py, r], kIdx) => {
        const c = kIdx === 1 ? sec : col;
        const gemMat = new THREE.MeshPhysicalMaterial({
          color: c,
          emissive: c,
          emissiveIntensity: 0.58,
          roughness: 0.14,
          clearcoat: 1,
        });
        const s = new THREE.Mesh(
          shape === 'nebula' || shape === 'crystal' ? new THREE.OctahedronGeometry(r, 0) : new THREE.SphereGeometry(r, 14, 10),
          gemMat
        );
        s.position.set(px, py, 0);
        holder.add(s);
      });
    }
    camera.position.set(0, 0, 2.6);
    lookY = 0;
  }

  scene.add(holder);
  camera.lookAt(0, lookY, 0);
  let dataUrl: string | null = null;
  if (!renderer.getContext().isContextLost()) {
    try {
      renderer.render(scene, camera);
      dataUrl = renderer.domElement.toDataURL('image/png');
      if (canCache) {
        THUMB_CACHE.set(key, dataUrl);
      }
    } catch {
      dataUrl = null;
    }
  }

  scene.remove(holder);
  disposeTempObject(holder);
  scheduleThumbRendererCleanup();
  return dataUrl;
}

export function invalidateSkinThumbnail(idx: number): void {
  THUMB_CACHE.delete(`sk${idx}`);
  THUMB_CACHE.delete(`avatar_sk${idx}`);
}

export function invalidateThumbnail(cat: ShopCategory, idx: number): void {
  THUMB_CACHE.delete(`${cat}${idx}`);
  if (cat === 'sk') THUMB_CACHE.delete(`avatar_sk${idx}`);
}

export function invalidateAllThumbnails(): void {
  THUMB_CACHE.clear();
}

export function getCachedThumbnail(
  cat: ShopCategory,
  idx: number,
  opts?: { guardMaskShape?: GuardMaskShape }
): string | undefined {
  return THUMB_CACHE.get(getThumbCacheKey(cat, idx, opts));
}

export function prefetchCategoryThumbnails(
  cat: ShopCategory,
  onBatchReady: (updates: Record<string, string>) => void,
  opts?: { guardMaskShape?: GuardMaskShape }
): () => void {
  const tab = SHOP_TABS.find((t) => t.cat === cat);
  if (!tab) return () => {};

  let cancelled = false;
  let cursor = 0;
  let rafId: number | null = null;
  let timerId: number | null = null;

  const scheduleNext = () => {
    if (cancelled || cursor >= tab.items.length) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(step);
    } else {
      timerId = window.setTimeout(step, 16);
    }
  };

  const step = () => {
    rafId = null;
    timerId = null;
    if (cancelled) return;
    const updates: Record<string, string> = {};
    let rendered = 0;
    while (cursor < tab.items.length && rendered < 1) {
      const idx = cursor++;
      const uiKey = `${cat}${idx}`;
      const cacheKey = getThumbCacheKey(cat, idx, opts);
      if (THUMB_CACHE.has(cacheKey)) {
        updates[uiKey] = THUMB_CACHE.get(cacheKey)!;
        continue;
      }
      const url = renderSingleThumbnail(cat, idx, opts);
      if (url) {
        updates[uiKey] = url;
      }
      rendered++;
    }
    if (Object.keys(updates).length > 0) {
      onBatchReady(updates);
    }
    if (cursor < tab.items.length) {
      scheduleNext();
    }
  };

  step();
  return () => {
    cancelled = true;
    if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
    }
    if (timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerId);
    }
  };
}

export function prefetchSpecificThumbnails(
  targets: Array<{ cat: ShopCategory; index: number }>,
  onBatchReady: (updates: Record<string, string>) => void,
  opts?: { guardMaskShape?: GuardMaskShape }
): () => void {
  const unique: Array<{ cat: ShopCategory; index: number }> = [];
  const seen = new Set<string>();
  for (const t of targets) {
    const key = `${t.cat}${t.index}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(t);
    }
  }
  if (unique.length === 0) return () => {};

  let cancelled = false;
  let cursor = 0;
  let rafId: number | null = null;
  let timerId: number | null = null;

  const scheduleNext = () => {
    if (cancelled || cursor >= unique.length) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(step);
    } else {
      timerId = window.setTimeout(step, 16);
    }
  };

  const step = () => {
    rafId = null;
    timerId = null;
    if (cancelled) return;
    const updates: Record<string, string> = {};
    let rendered = 0;
    while (cursor < unique.length && rendered < 1) {
      const { cat, index } = unique[cursor++];
      const uiKey = `${cat}${index}`;
      const cacheKey = getThumbCacheKey(cat, index, opts);
      if (THUMB_CACHE.has(cacheKey)) {
        updates[uiKey] = THUMB_CACHE.get(cacheKey)!;
        continue;
      }
      const url = renderSingleThumbnail(cat, index, opts);
      if (url) {
        updates[uiKey] = url;
      }
      rendered++;
    }
    if (Object.keys(updates).length > 0) {
      onBatchReady(updates);
    }
    if (cursor < unique.length) {
      scheduleNext();
    }
  };

  step();
  return () => {
    cancelled = true;
    if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
    }
    if (timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerId);
    }
  };
}

function renderSkinAvatarPortrait(
  skIdx: number,
  opts?: { guardMaskShape?: GuardMaskShape; hat?: number }
): string | null {
  const sk = SKINS[skIdx] ?? SKINS[0];
  const hatIdx = Math.max(0, Math.min(30, Math.floor(opts?.hat ?? 0)));
  const maskSuffix = sk.tp === 'guard' ? `_${opts?.guardMaskShape ?? 'triangle'}` : '';
  const hatSuffix = hatIdx > 0 ? `_h${hatIdx}` : '';
  const key = `avatar_sk${skIdx}${maskSuffix}${hatSuffix}`;
  const cached = THUMB_CACHE.get(key);
  if (cached) return cached;

  const ctx = getThumbContext();
  if (!ctx) return null;
  const { renderer, scene, camera } = ctx;

  const holder = new THREE.Group();
  const bean = buildBean(sk, hatIdx, skIdx, { guardMaskShape: opts?.guardMaskShape });
  bean.rotation.y = 0.22;
  bean.children.forEach((ch) => {
    if ((ch as THREE.Mesh).isMesh && ch.position.y < 0.03) ch.visible = false;
  });
  holder.add(bean);
  holder.updateMatrixWorld(true);

  const glbReady = !sk.glbPath || Boolean(getCachedGlbSkin(sk.glbPath));
  if (sk.glbPath && !glbReady) {
    void loadGlbSkinTemplate(sk.glbPath);
  }
  const hatItem = hatIdx > 0 ? HATS[hatIdx] : undefined;
  if (hatItem?.glbPath && !getCachedGlbHat(hatItem.glbPath)) {
    void loadGlbHatTemplate(hatItem.glbPath);
  }
  if (sk.glbPath && glbReady) {
    // Frame GLB skins dynamically using their actual bounding box (head & upper torso + hat)
    const box = new THREE.Box3().setFromObject(bean);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const headY = box.max.y - size.y * (hatIdx > 0 ? 0.34 : 0.28);
    const span = Math.max(0.75, Math.min(2.6, size.y * (hatIdx > 0 ? 0.62 : 0.52)));
    const dist = Math.max(1.55, span * 1.45);
    camera.position.set(center.x + 0.14, headY + size.y * 0.06, center.z + dist);
    camera.lookAt(center.x, headY - size.y * 0.04, center.z);
  } else {
    // Tight head-and-shoulders framing so hair, hat, eyes, and collar fill the avatar cleanly
    const hatLift = hatIdx > 0 ? 0.14 : 0;
    camera.position.set(0.14, 1.46 + hatLift, 2.02 + hatLift * 1.5);
    camera.lookAt(0, 1.24 + hatLift * 0.5, 0);
  }

  const hatReady = !hatItem?.glbPath || Boolean(getCachedGlbHat(hatItem.glbPath));
  scene.add(holder);
  let dataUrl: string | null = null;
  try {
    if (!renderer.getContext().isContextLost()) {
      renderer.render(scene, camera);
      dataUrl = renderer.domElement.toDataURL('image/png');
      if (glbReady && hatReady) {
        THUMB_CACHE.set(key, dataUrl);
      }
    }
  } catch {
    dataUrl = null;
  }

  scene.remove(holder);
  disposeTempObject(holder);
  scheduleThumbRendererCleanup();
  return dataUrl;
}

/**
 * Returns a crisp close-up head-and-shoulders portrait data URL cached under `avatar_sk{idx}[_h{hat}]`
 * via the shared offscreen WebGL renderer (reusing THUMB_CACHE so zero extra contexts spawn).
 */
export function getSkinAvatar(
  skIdx: number,
  opts?: { guardMaskShape?: GuardMaskShape; hat?: number }
): string | null {
  const safeIdx = Math.max(0, Math.min(SKINS.length - 1, Math.trunc(skIdx || 0)));
  const rendered = renderSkinAvatarPortrait(safeIdx, opts);
  if (rendered) return rendered;
  return getCachedThumbnail('sk', safeIdx, opts) ?? renderSingleThumbnail('sk', safeIdx, opts);
}

