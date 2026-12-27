import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  Cloud,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../firebase/config';
import { saveCatalogOverridesToCloud } from '../firebase/catalogCloud';
import {
  importCatalogOverridesJson,
  loadCatalogOverrides,
  makeOverrideKey,
  OBTAIN_METHOD_LABELS,
  sanitizeOverride,
  WEAPON_EFFECT_LABELS,
  type CatalogItemOverride,
  type CatalogOverrideCategory,
  type HatFitModeId,
  type HatSkinOffset,
  type ObtainMethodId,
  type WeaponEffectId,
} from '../game/catalogOverrides';
import { GLB_HAT_URLS } from '../game/glbHatAdapter';
import { GLB_SKIN_URLS } from '../game/glbRigAdapter';
import { WEAPON_PACK_MODELS } from '../game/glbWeaponAdapter';
import { buildBean, buildGun, poseCelebrationBean } from '../game/meshes';
import type { DevRoomApi } from '../game/modes/types';
import {
  EMOTES,
  HATS,
  KARTS,
  RARITY,
  SKINS,
  TRAILS,
  WEAPON_SKINS,
  type RarityId,
} from '../game/rules';
import { invalidateAllThumbnails, invalidateThumbnail } from '../game/thumbnails';

interface DevCatalogCustomizerProps {
  api: DevRoomApi | null;
  onNotify: (msg: string) => void;
  onClose?: () => void;
}

interface CatalogBaseItem {
  idx: number;
  name: string;
  rarity: RarityId;
  price: number;
  gemPrice?: number;
  glbPath?: string;
  weaponModelName?: string;
  colorHex: string;
  fitMode?: HatFitModeId;
  effect?: WeaponEffectId;
}

const CAT_OPTIONS: Array<{ id: CatalogOverrideCategory; label: string }> = [
  { id: 'sk', label: 'السكنات' },
  { id: 'hat', label: 'القبعات' },
  { id: 'wp', label: 'الأسلحة' },
  { id: 'kt', label: 'الكارتات' },
  { id: 'em', label: 'الرقصات' },
  { id: 'tr', label: 'الآثار' },
];

const RARITY_OPTIONS: RarityId[] = ['common', 'rare', 'epic', 'legend', 'mythic'];
const OBTAIN_OPTIONS: ObtainMethodId[] = ['shop', 'free', 'wheel', 'quest', 'event', 'locked'];
const HAT_MODE_OPTIONS: Array<{ id: HatFitModeId; label: string }> = [
  { id: 'cap', label: 'قبعة عادية' },
  { id: 'crown', label: 'تاج' },
  { id: 'wizard', label: 'ساحر واسعة' },
  { id: 'fullMask', label: 'ماسك وجه كامل' },
];
const EFFECT_OPTIONS: WeaponEffectId[] = ['none', 'glow', 'neon', 'fire', 'ice', 'gold'];

function numToHex(c: number): string {
  return `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
}

function getBaseList(cat: CatalogOverrideCategory): CatalogBaseItem[] {
  if (cat === 'sk') {
    return SKINS.map((s, idx) => ({
      idx,
      name: s.n,
      rarity: s.r,
      price: s.p,
      gemPrice: s.gemPrice,
      glbPath: s.glbPath,
      colorHex: numToHex(s.c),
    }));
  }
  if (cat === 'hat') {
    return HATS.map((h, idx) => ({
      idx,
      name: h.n,
      rarity: h.r,
      price: h.p,
      gemPrice: h.gemPrice,
      glbPath: h.glbPath,
      colorHex: numToHex(h.c),
      fitMode: h.fitMode,
    }));
  }
  if (cat === 'wp') {
    return WEAPON_SKINS.map((w, idx) => ({
      idx,
      name: w.n,
      rarity: w.r,
      price: w.p,
      gemPrice: w.gemPrice,
      weaponModelName: w.glbWeaponName,
      colorHex: numToHex(w.c),
      effect: w.effect,
    }));
  }
  if (cat === 'kt') {
    return KARTS.map((k, idx) => ({
      idx,
      name: k.n,
      rarity: k.r,
      price: k.p,
      gemPrice: k.gemPrice,
      colorHex: numToHex(k.c),
    }));
  }
  if (cat === 'em') {
    return EMOTES.map((e, idx) => ({
      idx,
      name: e.n,
      rarity: e.r,
      price: e.p,
      gemPrice: e.gemPrice,
      colorHex: numToHex(e.c),
    }));
  }
  return TRAILS.map((t, idx) => ({
    idx,
    name: t.n,
    rarity: t.r,
    price: t.p,
    gemPrice: t.gemPrice,
    colorHex: numToHex(t.c),
  }));
}

function stableStringifyMap(map: Record<string, CatalogItemOverride>): string {
  const keys = Object.keys(map).sort();
  const normalized: Record<string, unknown> = {};
  for (const k of keys) {
    const ov = map[k];
    if (!ov) continue;
    const copy: Record<string, unknown> = {};
    for (const fk of Object.keys(ov).sort()) {
      if (fk === 'updatedAt') continue;
      const val = (ov as Record<string, unknown>)[fk];
      if (val !== undefined) copy[fk] = val;
    }
    if (Object.keys(copy).length > 0) normalized[k] = copy;
  }
  return JSON.stringify(normalized);
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && !m.userData?.shared) m.dispose();
      });
    }
  });
}

function countDiffKeys(
  a: Record<string, CatalogItemOverride>,
  b: Record<string, CatalogItemOverride>
): number {
  const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let diff = 0;
  allKeys.forEach((k) => {
    const sA = a[k] ? stableStringifyMap({ [k]: a[k] }) : '{}';
    const sB = b[k] ? stableStringifyMap({ [k]: b[k] }) : '{}';
    if (sA !== sB) diff++;
  });
  return diff;
}

/** Single Persistent Reused WebGL 3D Studio Preview Canvas */
const StudioPreview3D: React.FC<{
  cat: CatalogOverrideCategory;
  itemIdx: number;
  previewSkinIdx: number;
  draftOv: CatalogItemOverride | null;
  danceMode: boolean;
}> = ({ cat, itemIdx, previewSkinIdx, draftOv, danceMode }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const holderRef = useRef<THREE.Group | null>(null);
  const heroRef = useRef<THREE.Group | null>(null);
  const hatBaselineRef = useRef<
    Map<THREE.Object3D, { scale: THREE.Vector3; pos: THREE.Vector3; rot: THREE.Euler }>
  >(new Map());
  const yawRef = useRef(0.32);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const danceRef = useRef(danceMode);
  const catRef = useRef(cat);
  const itemIdxRef = useRef(itemIdx);
  const previewSkinIdxRef = useRef(previewSkinIdx);
  const draftRef = useRef(draftOv);
  const lostRef = useRef(false);

  useEffect(() => {
    danceRef.current = danceMode;
  }, [danceMode]);
  useEffect(() => {
    catRef.current = cat;
  }, [cat]);
  useEffect(() => {
    itemIdxRef.current = itemIdx;
  }, [itemIdx]);
  useEffect(() => {
    previewSkinIdxRef.current = previewSkinIdx;
  }, [previewSkinIdx]);
  useEffect(() => {
    draftRef.current = draftOv;
  }, [draftOv]);

  // Apply live draft hat transforms (global + per-skin offset + rotation) directly without rebuilding renderer
  const applyDraftHatTransform = (root: THREE.Object3D | null, ov: CatalogItemOverride | null) => {
    if (!root || catRef.current !== 'hat') return;
    const per = ov?.perSkinOffsets?.[String(previewSkinIdxRef.current)];
    const sc = (ov?.hatScale ?? 1) * (per?.scale ?? 1);
    const dx = (ov?.hatOffsetX ?? 0) + (per?.x ?? 0);
    const dy = (ov?.hatOffsetY ?? 0) + (per?.y ?? 0);
    const dz = (ov?.hatOffsetZ ?? 0) + (per?.z ?? 0);
    const rx = per?.rotX ?? 0;
    const ry = per?.rotY ?? 0;
    const rz = per?.rotZ ?? 0;
    root.traverse((obj) => {
      if (obj.userData?.isGlbHat || obj.userData?.isProcHatOnGlb) {
        let base = hatBaselineRef.current.get(obj);
        if (!base) {
          base = { scale: obj.scale.clone(), pos: obj.position.clone(), rot: obj.rotation.clone() };
          hatBaselineRef.current.set(obj, base);
        }
        obj.scale.copy(base.scale).multiplyScalar(sc);
        obj.position.set(base.pos.x + dx, base.pos.y + dy, base.pos.z + dz);
        obj.rotation.set(base.rot.x + rx, base.rot.y + ry, base.rot.z + rz);
      }
    });
  };

  // Single WebGLRenderer created ONCE
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    const w0 = Math.max(1, host.clientWidth);
    const h0 = Math.max(1, host.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, w0 / h0, 0.1, 40);
    camera.position.set(0, 1.85, 5.0);
    camera.lookAt(0, 1.15, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w0, h0, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const dom = renderer.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      lostRef.current = true;
    };
    const onRestored = () => {
      lostRef.current = false;
      renderer.setClearColor(0x000000, 0);
    };
    dom.addEventListener('webglcontextlost', onLost, false);
    dom.addEventListener('webglcontextrestored', onRestored, false);

    // Balanced 360° studio lighting
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15));
    const key = new THREE.DirectionalLight(0xfff7e6, 1.25);
    key.position.set(2.8, 4.8, 4.4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    fill.position.set(-3.4, 2.8, 3.8);
    scene.add(fill);
    const rimLeft = new THREE.DirectionalLight(0x7dd3fc, 0.8);
    rimLeft.position.set(-4.0, 3.0, -3.5);
    scene.add(rimLeft);
    const rimRight = new THREE.DirectionalLight(0xfde68a, 0.6);
    rimRight.position.set(4.0, 2.8, -3.2);
    scene.add(rimRight);

    const padGeo = new THREE.CylinderGeometry(1.36, 1.56, 0.14, 40);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.34,
      metalness: 0.65,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, -0.07, 0);
    scene.add(pad);

    const ringGeo = new THREE.TorusGeometry(1.35, 0.03, 10, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    scene.add(ring);

    const holder = new THREE.Group();
    holderRef.current = holder;
    scene.add(holder);

    const ro = new ResizeObserver(() => {
      if (!host || lostRef.current) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(host);

    const onDown = (e: PointerEvent) => {
      draggingRef.current = true;
      lastXRef.current = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      yawRef.current += dx * 0.012;
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    dom.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    let raf = 0;
    const startMs = performance.now();
    const tick = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      if (!draggingRef.current && !danceRef.current) {
        yawRef.current += 0.004;
      }
      holder.rotation.set(0, yawRef.current, 0);
      const hero = heroRef.current;
      if (hero) {
        if (danceRef.current || catRef.current === 'em') {
          const style =
            catRef.current === 'em'
              ? (EMOTES[itemIdxRef.current]?.style ?? 'festive')
              : 'festive';
          poseCelebrationBean(hero, style, elapsed);
        } else {
          const u = hero.userData as {
            root?: THREE.Object3D;
            torso?: THREE.Object3D;
            aL?: THREE.Object3D;
            aR?: THREE.Object3D;
            eL?: THREE.Object3D;
            eR?: THREE.Object3D;
            lL?: THREE.Object3D;
            lR?: THREE.Object3D;
            kL?: THREE.Object3D;
            kR?: THREE.Object3D;
            head?: THREE.Object3D;
            syncGlbRig?: () => void;
          };
          const sway = Math.sin(elapsed * 1.4);
          hero.position.y = Math.sin(elapsed * 2.0) * 0.02;
          if (u.root) {
            u.root.position.set(0, 0, 0);
            u.root.rotation.set(0, 0, 0);
          }
          if (u.torso) u.torso.rotation.set(0, 0, 0);
          if (u.aL) u.aL.rotation.set(0.06 + sway * 0.04, 0, -0.2);
          if (u.aR) u.aR.rotation.set(-0.06 - sway * 0.04, 0, 0.2);
          if (u.eL) u.eL.rotation.set(-0.16, 0, 0);
          if (u.eR) u.eR.rotation.set(-0.18, 0, 0);
          if (u.lL) u.lL.rotation.set(0, 0, 0);
          if (u.lR) u.lR.rotation.set(0, 0, 0);
          if (u.kL) u.kL.rotation.set(0, 0, 0);
          if (u.kR) u.kR.rotation.set(0, 0, 0);
          if (u.head) u.head.rotation.set(0, Math.sin(elapsed * 0.8) * 0.06, 0);
          u.syncGlbRig?.();
        }
        // Keep draft hat tuning applied even after async GLB hat loads
        applyDraftHatTransform(hero, draftRef.current);
      }

      try {
        if (!lostRef.current && !renderer.getContext().isContextLost()) {
          renderer.render(scene, camera);
        }
      } catch {
        lostRef.current = true;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('webglcontextlost', onLost);
      dom.removeEventListener('webglcontextrestored', onRestored);
      disposeTree(holder);
      holder.clear();
      heroRef.current = null;
      holderRef.current = null;
      padGeo.dispose();
      padMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch {
        // Ignore already-lost context
      }
      if (dom.parentNode === host) host.removeChild(dom);
    };
  }, []);

  // Swap model inside holderRef when item or previewSkin changes
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    disposeTree(holder);
    holder.clear();
    heroRef.current = null;
    hatBaselineRef.current.clear();

    if (cat === 'wp') {
      const wpDef = WEAPON_SKINS[itemIdx] ?? WEAPON_SKINS[0];
      const gun = buildGun(0, wpDef, itemIdx);
      gun.scale.setScalar(wpDef.glbWeaponName ? 2.65 : 2.9);
      gun.position.set(0, 1.18, 0);
      gun.rotation.set(0.08, Math.PI * 0.42, -0.05);
      holder.add(gun);
      return;
    }

    const skIdx = cat === 'sk' ? itemIdx : previewSkinIdx;
    const hatIdx = cat === 'hat' ? itemIdx : 0;
    const skDef = SKINS[skIdx] ?? SKINS[0];
    const hero = buildBean(skDef, hatIdx, skIdx);
    hero.scale.setScalar(1.48);
    holder.add(hero);
    heroRef.current = hero;

    if (cat === 'tr' && TRAILS[itemIdx]) {
      const orb = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.055, 10, 32),
        new THREE.MeshBasicMaterial({
          color: TRAILS[itemIdx].c,
          transparent: true,
          opacity: 0.85,
        })
      );
      orb.rotation.x = Math.PI / 2;
      orb.position.set(0, 0.95, 0);
      holder.add(orb);
    }
  }, [cat, itemIdx, previewSkinIdx]);

  // Apply live draft color tint to weapon preview
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder || cat !== 'wp') return;
    const colHex = draftOv?.weaponColorHex;
    const emHex = draftOv?.weaponEmissiveHex;
    if (!colHex && !emHex) return;
    holder.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (colHex) m.color.set(colHex);
          if (emHex) {
            m.emissive.set(emHex);
            m.emissiveIntensity = 0.35;
          }
        }
      });
    });
  }, [cat, draftOv?.weaponColorHex, draftOv?.weaponEmissiveHex]);

  return (
    <div
      ref={hostRef}
      className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      aria-label="معاينة الاستوديو ثلاثية الأبعاد"
    />
  );
};

export const DevCatalogCustomizer: React.FC<DevCatalogCustomizerProps> = ({
  api,
  onNotify,
  onClose,
}) => {
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, CatalogItemOverride>>(() => ({
    ...loadCatalogOverrides().items,
  }));
  const [draftItems, setDraftItems] = useState<Record<string, CatalogItemOverride>>(() => ({
    ...loadCatalogOverrides().items,
  }));

  const [cat, setCat] = useState<CatalogOverrideCategory>('hat');
  const [selectedIdx, setSelectedIdx] = useState<number>(16); // Doge mask default
  const [previewSkinIdx, setPreviewSkinIdx] = useState<number>(28); // winter_girl default for hat testing
  const [danceMode, setDanceMode] = useState(false);
  const [search, setSearch] = useState('');
  const [showHidden, setShowHidden] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    onNotify(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  const dirtyCount = useMemo(
    () => countDiffKeys(draftItems, savedSnapshot),
    [draftItems, savedSnapshot]
  );
  const isDirty = dirtyCount > 0;

  const baseList = useMemo(() => getBaseList(cat), [cat]);
  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseList.filter((item) => {
      const key = makeOverrideKey(cat, item.idx);
      const itemOv = draftItems[key];
      if (!showHidden && itemOv?.deleted) return false;
      if (!q) return true;
      const disp = (itemOv?.name ?? item.name).toLowerCase();
      return disp.includes(q) || item.name.toLowerCase().includes(q) || String(item.idx).includes(q);
    });
  }, [baseList, cat, search, showHidden, draftItems]);

  const activeItem = baseList[selectedIdx] ?? baseList[0];
  const activeKey = activeItem ? makeOverrideKey(cat, activeItem.idx) : '';
  const draftOv: CatalogItemOverride | null = activeKey ? (draftItems[activeKey] ?? null) : null;

  const builtInGlbOptions = useMemo(() => {
    if (cat === 'sk') return Object.entries(GLB_SKIN_URLS).map(([k, url]) => ({ label: k, url }));
    if (cat === 'hat') return Object.entries(GLB_HAT_URLS).map(([k, url]) => ({ label: k, url }));
    return [];
  }, [cat]);

  const updateDraftPatch = (patch: CatalogItemOverride) => {
    if (!activeItem) return;
    const key = makeOverrideKey(cat, activeItem.idx);
    setDraftItems((prev) => {
      const merged = sanitizeOverride({
        ...(prev[key] ?? {}),
        ...patch,
      });
      const next = { ...prev };
      if (merged) next[key] = merged;
      else delete next[key];
      return next;
    });
  };

  const handleResetActiveItem = () => {
    if (!activeItem) return;
    const key = makeOverrideKey(cat, activeItem.idx);
    setDraftItems((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    showToast('تمت إعادة ضبط العنصر في المسودة.');
  };

  const handleResetAllDraft = () => {
    setDraftItems({});
    showToast('تم مسح جميع التعديلات في المسودة — اضغط حفظ للتطبيق.');
  };

  const handleDiscard = () => {
    setDraftItems({ ...savedSnapshot });
    showToast('تم التراجع عن التعديلات غير المحفوظة.');
  };

  const handleSave = () => {
    const payload = JSON.stringify({ version: 1, items: draftItems });
    const res = importCatalogOverridesJson(payload);
    if (!res.ok) {
      showToast(`تعذر الحفظ: ${res.error ?? 'خطأ غير معروف'}`);
      return;
    }
    const fresh = { ...loadCatalogOverrides().items };
    setSavedSnapshot(fresh);
    setDraftItems(fresh);
    invalidateAllThumbnails();
    if (activeItem) {
      invalidateThumbnail(cat, activeItem.idx);
      if (cat === 'sk') api?.previewSkinIndex(activeItem.idx);
      if (cat === 'hat') api?.previewHatIndex?.(activeItem.idx);
    }
    showToast('تم حفظ التعديلات محلياً — اضغط نشر للجميع للمزامنة السحابية');
  };

  const handlePublishCloud = async () => {
    handleSave();
    if (!auth.currentUser) {
      showToast('تم الحفظ محلياً — سجّل الدخول بحساب المالك في لوحة الحسابات للنشر للجميع');
      return;
    }
    showToast('جارٍ النشر للجميع عبر السحابة...');
    const res = await saveCatalogOverridesToCloud({ version: 1, items: draftItems });
    if (res.ok) {
      showToast(`تم نشر ${res.count} تعديل لجميع اللاعبين بنجاح`);
    } else {
      showToast(`تعذر النشر السحابي: ${res.error ?? 'خطأ غير معروف'}`);
    }
  };

  const activeSkinKey = String(previewSkinIdx);
  const activePerSkin: HatSkinOffset = draftOv?.perSkinOffsets?.[activeSkinKey] ?? {};

  const updatePerSkinHatOffset = (patch: Partial<HatSkinOffset>) => {
    if (!activeItem) return;
    const nextPerMap: Record<string, HatSkinOffset> = {
      ...(draftOv?.perSkinOffsets ?? {}),
      [activeSkinKey]: {
        ...activePerSkin,
        ...patch,
      },
    };
    updateDraftPatch({ perSkinOffsets: nextPerMap });
  };

  const resetPerSkinHatOffset = () => {
    if (!activeItem || !draftOv?.perSkinOffsets?.[activeSkinKey]) return;
    const nextPerMap = { ...draftOv.perSkinOffsets };
    delete nextPerMap[activeSkinKey];
    const key = makeOverrideKey(cat, activeItem.idx);
    setDraftItems((prev) => {
      const base = { ...(prev[key] ?? {}) };
      if (Object.keys(nextPerMap).length > 0) base.perSkinOffsets = nextPerMap;
      else delete base.perSkinOffsets;
      const merged = sanitizeOverride(base);
      const next = { ...prev };
      if (merged) next[key] = merged;
      else delete next[key];
      return next;
    });
    showToast(`تمت إعادة ضبط موضع القبعة لسكن #${previewSkinIdx}`);
  };

  const handleExport = () => {
    const json = JSON.stringify({ version: 1, items: draftItems }, null, 2);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hero-arena-catalog-overrides.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('تم تصدير ملف التعديلات (JSON).');
    } catch {
      void navigator.clipboard?.writeText(json);
      showToast('تم نسخ JSON إلى الحافظة.');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { items?: Record<string, unknown> };
      if (!parsed || !parsed.items || typeof parsed.items !== 'object') {
        showToast('ملف JSON غير صالح.');
        return;
      }
      const next: Record<string, CatalogItemOverride> = {};
      for (const [k, v] of Object.entries(parsed.items)) {
        if (!/^(sk|hat|wp|kt|em|tr):\d+$/.test(k)) continue;
        const clean = sanitizeOverride(v);
        if (clean) next[k] = clean;
      }
      setDraftItems(next);
      showToast(`تم تحميل ${Object.keys(next).length} تعديل للمراجعة — اضغط حفظ للتطبيق.`);
    } catch {
      showToast('تعذرت قراءة ملف JSON.');
    }
  };

  const effectiveCurrency: 'coins' | 'gems' | 'free' =
    draftOv?.currency ?? (activeItem?.gemPrice ? 'gems' : activeItem?.price === 0 ? 'free' : 'coins');
  const effectivePrice =
    draftOv?.price ??
    (effectiveCurrency === 'gems' ? (activeItem?.gemPrice ?? 0) : (activeItem?.price ?? 0));
  const effectiveObtain: ObtainMethodId =
    draftOv?.obtainMethod ?? (effectiveCurrency === 'free' ? 'free' : 'shop');
  const effectiveRarity: RarityId = draftOv?.rarity ?? activeItem?.rarity ?? 'common';

  return (
    <div
      dir="rtl"
      className="shop-obsidian-bg safe-studio fixed inset-0 z-50 flex flex-col overflow-hidden text-slate-100 select-none"
    >
      {/* Top Studio Header Bar */}
      <header className="lg-glass-strong shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الاستوديو"
              className="lg-glass-btn flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-slate-200 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">إغلاق</span>
            </button>
          )}
          <h2 className="font-display text-sm sm:text-lg font-extrabold text-white truncate">
            استوديو تخصيص الكتالوج
          </h2>
          {isDirty && (
            <span className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 whitespace-nowrap">
              تعديلات غير محفوظة ({dirtyCount})
            </span>
          )}
        </div>

        {/* Save / Discard / Import / Export / Reset All */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="lg-glass-btn flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-emerald-300 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">تصدير JSON</span>
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="lg-glass-btn flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-sky-300 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">استيراد</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleImport(e)}
          />
          <button
            type="button"
            onClick={handleResetAllDraft}
            className="lg-glass-btn flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-rose-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">إعادة ضبط الكل</span>
          </button>
          {isDirty && (
            <button
              type="button"
              onClick={handleDiscard}
              className="lg-glass-btn flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>تراجع</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!isDirty}
            className={`flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold cursor-pointer transition-opacity ${
              isDirty
                ? 'lg-cta-primary'
                : 'border border-white/12 bg-white/8 text-white/40 cursor-not-allowed'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>حفظ التعديلات</span>
          </button>
          <button
            type="button"
            onClick={() => void handlePublishCloud()}
            className="lg-glass-btn flex h-9 items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-extrabold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span>نشر للجميع</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Responsive Studio Layout */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-2 overflow-hidden">
        {/* Pane 1: Categories + Searchable Item List */}
        <section className="lg-glass md:col-span-3 flex flex-col min-h-0 rounded-2xl p-2 gap-2 overflow-hidden max-h-[30vh] md:max-h-none">
          <div className="arena-scroll flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
            {CAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCat(opt.id);
                  setSelectedIdx(0);
                }}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer border transition-colors ${
                  cat === opt.id
                    ? 'bg-sky-400/22 text-sky-200 border-sky-400/55'
                    : 'bg-white/5 text-slate-300 border-transparent hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم أو الرقم..."
                className="w-full h-9 rounded-xl border border-white/12 bg-black/40 pr-8 pl-2 text-xs font-semibold text-white placeholder:text-slate-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowHidden((v) => !v)}
              title={showHidden ? 'إخفاء المخفية' : 'إظهار المخفية'}
              className={`lg-glass-btn flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer shrink-0 ${
                showHidden ? 'text-amber-300' : 'text-slate-500'
              }`}
            >
              {showHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>

          <div className="arena-scroll flex-1 min-h-0 overflow-y-auto space-y-1">
            {filteredList.map((item) => {
              const key = makeOverrideKey(cat, item.idx);
              const itemOv = draftItems[key];
              const savedOv = savedSnapshot[key];
              const itemDirty =
                (itemOv ? stableStringifyMap({ [key]: itemOv }) : '{}') !==
                (savedOv ? stableStringifyMap({ [key]: savedOv }) : '{}');
              const active = activeItem?.idx === item.idx;
              const isDeleted = Boolean(itemOv?.deleted);
              return (
                <button
                  key={item.idx}
                  type="button"
                  onClick={() => setSelectedIdx(item.idx)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-right text-xs font-bold cursor-pointer border transition-colors ${
                    active
                      ? 'bg-sky-500/25 border-sky-400/55 text-white'
                      : isDeleted
                        ? 'bg-rose-950/45 border-rose-500/30 text-rose-300 line-through'
                        : 'bg-white/4 border-transparent text-slate-200 hover:bg-white/8'
                  }`}
                >
                  <span className="truncate">
                    #{item.idx} · {itemOv?.name ?? item.name}
                  </span>
                  <span className="shrink-0 flex items-center gap-1.5">
                    {itemDirty && (
                      <span
                        title="تعديل غير محفوظ"
                        className="h-2 w-2 rounded-full bg-amber-400"
                      />
                    )}
                    {!itemDirty && itemOv && (
                      <span
                        title="معدل محفوظ"
                        className="h-2 w-2 rounded-full bg-emerald-400"
                      />
                    )}
                    {isDeleted && <span className="text-[10px]">مخفي</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Pane 2: Touch-Friendly Properties Form */}
        <section className="arena-scroll lg-glass md:col-span-5 overflow-y-auto rounded-2xl p-3 space-y-3 min-h-0">
          {activeItem ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                    #{activeItem.idx} · {draftOv?.name ?? activeItem.name}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    {draftOv?.deleted ? 'الحالة: مخفي من المتجر والخزنة' : 'الحالة: ظاهر للاعبين'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateDraftPatch({ deleted: !draftOv?.deleted })}
                    className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold cursor-pointer ${
                      draftOv?.deleted
                        ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                        : 'border-rose-400/45 bg-rose-500/18 text-rose-200'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{draftOv?.deleted ? 'استعادة' : 'إخفاء'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetActiveItem}
                    className="lg-glass-btn flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>تصفير</span>
                  </button>
                </div>
              </div>

              {/* Name / Rarity / Obtain */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-300">الاسم</span>
                  <input
                    type="text"
                    value={draftOv?.name ?? activeItem.name}
                    onChange={(e) => updateDraftPatch({ name: e.target.value })}
                    className="w-full h-10 rounded-xl border border-white/14 bg-black/40 px-2.5 text-xs font-bold text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-300">الندرة</span>
                  <select
                    value={effectiveRarity}
                    onChange={(e) => updateDraftPatch({ rarity: e.target.value as RarityId })}
                    className="w-full h-10 rounded-xl border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                  >
                    {RARITY_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {RARITY[r].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-300">طريقة الحصول</span>
                  <select
                    value={effectiveObtain}
                    onChange={(e) =>
                      updateDraftPatch({ obtainMethod: e.target.value as ObtainMethodId })
                    }
                    className="w-full h-10 rounded-xl border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                  >
                    {OBTAIN_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {OBTAIN_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Currency & Price */}
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-300">العملة</span>
                  <select
                    value={effectiveCurrency}
                    onChange={(e) =>
                      updateDraftPatch({
                        currency: e.target.value as 'coins' | 'gems' | 'free',
                        price: e.target.value === 'free' ? 0 : effectivePrice,
                      })
                    }
                    className="w-full h-10 rounded-xl border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                  >
                    <option value="coins">عملات ذهبية</option>
                    <option value="gems">جواهر</option>
                    <option value="free">مجاني</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-300">السعر</span>
                  <input
                    type="number"
                    min={0}
                    max={999999}
                    disabled={effectiveCurrency === 'free'}
                    value={effectivePrice}
                    onChange={(e) =>
                      updateDraftPatch({ price: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full h-10 rounded-xl border border-white/14 bg-black/40 px-2.5 text-xs font-bold text-white tabular-nums disabled:opacity-45"
                  />
                </label>
              </div>

              {/* GLB Replacement for Skins / Hats */}
              {(cat === 'sk' || cat === 'hat') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="block text-[11px] font-bold text-slate-300">
                      مسار GLB مخصص
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      value={draftOv?.customGlbUrl ?? activeItem.glbPath ?? ''}
                      placeholder="/models/..."
                      onChange={(e) => updateDraftPatch({ customGlbUrl: e.target.value })}
                      className="w-full h-10 rounded-xl border border-white/14 bg-black/40 px-2.5 text-[11px] font-mono text-white"
                    />
                  </label>
                  {builtInGlbOptions.length > 0 && (
                    <label className="space-y-1">
                      <span className="block text-[11px] font-bold text-slate-300">
                        أو اختر GLB مدمج
                      </span>
                      <select
                        value={draftOv?.customGlbUrl ?? activeItem.glbPath ?? ''}
                        onChange={(e) =>
                          updateDraftPatch({ customGlbUrl: e.target.value || undefined })
                        }
                        className="w-full h-10 rounded-xl border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                      >
                        <option value="">— الافتراضي —</option>
                        {builtInGlbOptions.map((g) => (
                          <option key={g.url} value={g.url}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              {/* Hat / Mask Fit Sliders */}
              {cat === 'hat' && (
                <div className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-300">
                      ضبط المقاس على الرأس (معاينة فورية)
                    </span>
                    <select
                      value={draftOv?.hatFitMode ?? activeItem.fitMode ?? 'cap'}
                      onChange={(e) =>
                        updateDraftPatch({ hatFitMode: e.target.value as HatFitModeId })
                      }
                      className="h-9 rounded-lg border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                    >
                      {HAT_MODE_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className="flex justify-between text-xs font-bold text-slate-200">
                        <span>الحجم</span>
                        <span className="tabular-nums text-sky-300">
                          {(draftOv?.hatScale ?? 1).toFixed(2)}x
                        </span>
                      </span>
                      <input
                        type="range"
                        min="0.5"
                        max="2.2"
                        step="0.02"
                        value={draftOv?.hatScale ?? 1}
                        onChange={(e) => updateDraftPatch({ hatScale: Number(e.target.value) })}
                        className="w-full h-7 accent-sky-400 cursor-pointer"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-xs font-bold text-slate-200">
                        <span>يمين / يسار X</span>
                        <span className="tabular-nums text-sky-300">
                          {(draftOv?.hatOffsetX ?? 0).toFixed(2)}
                        </span>
                      </span>
                      <input
                        type="range"
                        min="-0.5"
                        max="0.5"
                        step="0.02"
                        value={draftOv?.hatOffsetX ?? 0}
                        onChange={(e) => updateDraftPatch({ hatOffsetX: Number(e.target.value) })}
                        className="w-full h-7 accent-sky-400 cursor-pointer"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-xs font-bold text-slate-200">
                        <span>الارتفاع Y</span>
                        <span className="tabular-nums text-sky-300">
                          {(draftOv?.hatOffsetY ?? 0).toFixed(2)}
                        </span>
                      </span>
                      <input
                        type="range"
                        min="-0.5"
                        max="0.5"
                        step="0.02"
                        value={draftOv?.hatOffsetY ?? 0}
                        onChange={(e) => updateDraftPatch({ hatOffsetY: Number(e.target.value) })}
                        className="w-full h-7 accent-sky-400 cursor-pointer"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-xs font-bold text-slate-200">
                        <span>العمق Z</span>
                        <span className="tabular-nums text-sky-300">
                          {(draftOv?.hatOffsetZ ?? 0).toFixed(2)}
                        </span>
                      </span>
                      <input
                        type="range"
                        min="-0.4"
                        max="0.4"
                        step="0.02"
                        value={draftOv?.hatOffsetZ ?? 0}
                        onChange={(e) => updateDraftPatch({ hatOffsetZ: Number(e.target.value) })}
                        className="w-full h-7 accent-sky-400 cursor-pointer"
                      />
                    </label>
                  </div>

                  {/* Per-Skin Custom Offset & Rotation Anchor */}
                  <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-cyan-300">
                        موضع مخصص للسكن الحالي: #{previewSkinIdx} · {SKINS[previewSkinIdx]?.n ?? 'سكن'}
                      </span>
                      <button
                        type="button"
                        onClick={resetPerSkinHatOffset}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
                      >
                        تصفير هذا السكن
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                      <label className="block space-y-0.5">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>حجم للسكن</span>
                          <span className="tabular-nums text-cyan-300">{(activePerSkin.scale ?? 1).toFixed(2)}x</span>
                        </span>
                        <input
                          type="range"
                          min="0.4"
                          max="2.2"
                          step="0.02"
                          value={activePerSkin.scale ?? 1}
                          onChange={(e) => updatePerSkinHatOffset({ scale: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>إزاحة X</span>
                          <span className="tabular-nums text-cyan-300">{(activePerSkin.x ?? 0).toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min="-0.5"
                          max="0.5"
                          step="0.02"
                          value={activePerSkin.x ?? 0}
                          onChange={(e) => updatePerSkinHatOffset({ x: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>إزاحة Y</span>
                          <span className="tabular-nums text-cyan-300">{(activePerSkin.y ?? 0).toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min="-0.6"
                          max="0.6"
                          step="0.02"
                          value={activePerSkin.y ?? 0}
                          onChange={(e) => updatePerSkinHatOffset({ y: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>إزاحة Z</span>
                          <span className="tabular-nums text-cyan-300">{(activePerSkin.z ?? 0).toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min="-0.5"
                          max="0.5"
                          step="0.02"
                          value={activePerSkin.z ?? 0}
                          onChange={(e) => updatePerSkinHatOffset({ z: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>دوران X</span>
                          <span className="tabular-nums text-cyan-300">{((activePerSkin.rotX ?? 0) * 180 / Math.PI).toFixed(0)}°</span>
                        </span>
                        <input
                          type="range"
                          min={-1.57}
                          max={1.57}
                          step={0.03}
                          value={activePerSkin.rotX ?? 0}
                          onChange={(e) => updatePerSkinHatOffset({ rotX: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>دوران Y</span>
                          <span className="tabular-nums text-cyan-300">{((activePerSkin.rotY ?? 0) * 180 / Math.PI).toFixed(0)}°</span>
                        </span>
                        <input
                          type="range"
                          min={-3.14}
                          max={3.14}
                          step={0.05}
                          value={activePerSkin.rotY ?? 0}
                          onChange={(e) => updatePerSkinHatOffset({ rotY: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-0.5 sm:col-span-2">
                        <span className="flex justify-between text-[10px] font-bold text-slate-300">
                          <span>دوران Z</span>
                          <span className="tabular-nums text-cyan-300">{((activePerSkin.rotZ ?? 0) * 180 / Math.PI).toFixed(0)}°</span>
                        </span>
                        <input
                          type="range"
                          min={-1.57}
                          max={1.57}
                          step={0.03}
                          value={activePerSkin.rotZ ?? 0}
                          onChange={(e) => updatePerSkinHatOffset({ rotZ: Number(e.target.value) })}
                          className="w-full h-6 accent-cyan-400 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Weapon Controls */}
              {cat === 'wp' && (
                <div className="rounded-xl border border-white/10 bg-black/30 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="block text-[11px] font-bold text-slate-300">مجسم السلاح</span>
                    <select
                      value={draftOv?.weaponModelName ?? activeItem.weaponModelName ?? ''}
                      onChange={(e) =>
                        updateDraftPatch({ weaponModelName: e.target.value || undefined })
                      }
                      className="w-full h-10 rounded-xl border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                    >
                      <option value="">— إجرائي —</option>
                      {WEAPON_PACK_MODELS.map((m) => (
                        <option key={m.name} value={m.name}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[11px] font-bold text-slate-300">المؤثر البصري</span>
                    <select
                      value={draftOv?.weaponEffect ?? activeItem.effect ?? 'none'}
                      onChange={(e) =>
                        updateDraftPatch({ weaponEffect: e.target.value as WeaponEffectId })
                      }
                      className="w-full h-10 rounded-xl border border-white/14 bg-[#0b1326] px-2.5 text-xs font-bold text-white"
                    >
                      {EFFECT_OPTIONS.map((ef) => (
                        <option key={ef} value={ef}>
                          {WEAPON_EFFECT_LABELS[ef]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[11px] font-bold text-slate-300">اللون الأساسي</span>
                    <input
                      type="color"
                      value={draftOv?.weaponColorHex ?? activeItem.colorHex}
                      onChange={(e) => updateDraftPatch({ weaponColorHex: e.target.value })}
                      className="h-10 w-full cursor-pointer rounded-xl border border-white/14 bg-transparent p-0.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[11px] font-bold text-slate-300">لون التوهج</span>
                    <input
                      type="color"
                      value={
                        draftOv?.weaponEmissiveHex ?? draftOv?.weaponColorHex ?? activeItem.colorHex
                      }
                      onChange={(e) => updateDraftPatch({ weaponEmissiveHex: e.target.value })}
                      className="h-10 w-full cursor-pointer rounded-xl border border-white/14 bg-transparent p-0.5"
                    />
                  </label>
                </div>
              )}
            </>
          ) : (
            <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
              اختر عنصراً من القائمة للتعديل.
            </div>
          )}
        </section>

        {/* Pane 3: Embedded Single Reused 3D Studio Preview */}
        <section className="lg-glass md:col-span-4 flex flex-col min-h-[180px] rounded-2xl overflow-hidden bg-[radial-gradient(ellipse_at_50%_40%,rgba(56,189,248,0.14)_0%,rgba(6,11,22,0.92)_74%)]">
          <div className="shrink-0 flex items-center justify-between gap-2 p-2.5 border-b border-white/10">
            <span className="text-[11px] font-bold text-slate-200">معاينة مباشرة</span>
            <div className="flex items-center gap-1.5">
              {cat === 'hat' && (
                <select
                  aria-label="اختيار سكن المعاينة"
                  value={previewSkinIdx}
                  onChange={(e) => setPreviewSkinIdx(Number(e.target.value))}
                  className="h-8 rounded-lg border border-white/14 bg-[#0b1326] px-2 text-[10px] font-bold text-white max-w-[140px]"
                >
                  {SKINS.map((s, idx) => (
                    <option key={idx} value={idx}>
                      #{idx} · {s.n}
                    </option>
                  ))}
                </select>
              )}
              {cat !== 'wp' && (
                <button
                  type="button"
                  onClick={() => setDanceMode((v) => !v)}
                  className={`h-8 rounded-lg border px-2.5 text-[10px] font-bold cursor-pointer ${
                    danceMode
                      ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200'
                      : 'border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  {danceMode ? 'إيقاف' : 'رقصة'}
                </button>
              )}
            </div>
          </div>
          <div className="relative flex-1 min-h-0">
            {activeItem && (
              <StudioPreview3D
                cat={cat}
                itemIdx={activeItem.idx}
                previewSkinIdx={previewSkinIdx}
                draftOv={draftOv}
                danceMode={danceMode}
              />
            )}
          </div>
        </section>
      </div>

      {/* Toast Confirmation */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-60 flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-[#0b1a18]/95 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-200 shadow-2xl"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
