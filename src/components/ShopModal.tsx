import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  Gem,
  Gift,
  Info,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { sfx } from '../game/audio';
import { buildBean, buildGun, poseCelebrationBean } from '../game/meshes';
import {
  EMOTES,
  HATS,
  KARTS,
  RARITY,
  SKINS,
  TRAILS,
  WEAPON_SKINS,
  type PlayerSaveData,
  type RarityId,
  type ShopCategory,
} from '../game/rules';
import {
  applyShopRewardsToSave,
  canClaimCooldown,
  DAILY_FREE_COOLDOWN_MS,
  formatCountdownHMS,
  getOfferRemainingMs,
  getWheelOddsPct,
  isOfferFullyOwned,
  loadShopState,
  rollWheelReward,
  saveShopState,
  SHOP_OFFERS,
  SHOP_WHEELS,
  type ShopOfferDef,
  type ShopPersistedState,
  type ShopRewardItem,
  type ShopSectionTab,
  type ShopWheelDef,
  type ShopWheelSlice,
} from '../game/shopCatalog';
import {
  getCachedThumbnail,
  invalidateSkinThumbnail,
  invalidateThumbnail,
  prefetchCategoryThumbnails,
  prefetchSpecificThumbnails,
  releaseThumbRendererNow,
} from '../game/thumbnails';
import { onGlbSkinReady } from '../game/glbRigAdapter';
import { onGlbHatReady } from '../game/glbHatAdapter';
import { onWeaponPackReady } from '../game/glbWeaponAdapter';
import {
  getCatalogOverride,
  isItemHiddenByOverride,
  resolveItemDisplayName,
  resolveItemEffectivePricing,
  subscribeCatalogOverrides,
} from '../game/catalogOverrides';
import {
  getCustomGlbSkins,
  subscribeCustomGlbSkins,
  type CustomGlbSkinMeta,
} from '../game/customSkinsStore';
import { CoinIcon, CosmeticCardArt, GemIcon } from './GameIcons';

interface ShopModalProps {
  open: boolean;
  save: PlayerSaveData;
  onApplyPurchase: (
    updater: (prev: PlayerSaveData) => PlayerSaveData,
    bannerText: string,
    previewAfter?: { cat: ShopCategory; index: number }
  ) => void;
  onEquipFromShop: (cat: ShopCategory, index: number) => void;
  onClose: () => void;
}

const SECTION_TABS: Array<{ id: ShopSectionTab; label: string; icon: React.ReactNode }> = [
  { id: 'offers', label: 'العروض', icon: <Tag className="w-4 h-4 shrink-0" /> },
  { id: 'catalog', label: 'الكتالوج', icon: <LayoutGrid className="w-4 h-4 shrink-0" /> },
  { id: 'wheels', label: 'العجلات', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
  { id: 'bundles', label: 'الحزم', icon: <Package className="w-4 h-4 shrink-0" /> },
  { id: 'free', label: 'مجاني', icon: <Gift className="w-4 h-4 shrink-0" /> },
  { id: 'gems', label: 'الجواهر', icon: <Gem className="w-4 h-4 shrink-0" /> },
  { id: 'extras', label: 'إضافات', icon: <ShoppingBag className="w-4 h-4 shrink-0" /> },
];

const RARITY_ACCENT: Record<RarityId, string> = {
  common: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legend: '#fbbf24',
  mythic: '#67e8f9',
};

const RARITY_BADGE_CLS: Record<RarityId, string> = {
  common: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  rare: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  epic: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  legend: 'bg-amber-500/20 text-amber-300 border-amber-400/45',
  mythic: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/45',
};

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && !m.userData?.shared) m.dispose();
      });
    }
  });
}

function buildWheelConicBg(slices: ShopWheelSlice[]): string {
  const step = 360 / Math.max(1, slices.length);
  const stops = slices.map(
    (s, i) => `${s.color} ${(i * step).toFixed(1)}deg ${((i + 1) * step).toFixed(1)}deg`
  );
  return `conic-gradient(${stops.join(', ')})`;
}

/**
 * Persistent Single-Context 3D Preview Stage.
 * Creates ONE WebGLRenderer on mount and swaps only the preview model inside holderRef
 * when `target` changes — eliminates WebGL context exhaustion and white-screen glitches.
 */
const PersistentShopPreview3D: React.FC<{
  target: { cat: ShopCategory; index: number } | null;
  skinFallbackIdx: number;
  hatFallbackIdx: number;
  rarity: RarityId;
  poseMode: 'idle' | 'dance';
  zoom: number;
}> = ({ target, skinFallbackIdx, hatFallbackIdx, rarity, poseMode, zoom }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const holderRef = useRef<THREE.Group | null>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const heroRef = useRef<THREE.Group | null>(null);
  const trailOrbRef = useRef<THREE.Mesh | null>(null);
  const targetRef = useRef(target);
  const yawRef = useRef(0.32);
  const zoomRef = useRef(zoom);
  const poseRef = useRef(poseMode);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const contextLostRef = useRef(false);

  useEffect(() => {
    targetRef.current = target;
  }, [target]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    poseRef.current = poseMode;
  }, [poseMode]);

  useEffect(() => {
    if (ringMatRef.current) {
      ringMatRef.current.color.set(RARITY_ACCENT[rarity] ?? '#38bdf8');
    }
  }, [rarity]);

  // Play emote music only while inspecting an emote in dance mode
  useEffect(() => {
    if (target?.cat === 'em' && poseMode === 'dance') {
      const em = EMOTES[target.index];
      if (em) {
        sfx.playEmoteTrack(em.style, em.audioUrl, {
          loop: Boolean(em.audioUrl),
          volume: 0.7,
          durationSec: em.durationSec,
        });
      }
      return () => {
        sfx.stopEmoteTrack(0.12);
      };
    }
    return undefined;
  }, [target, poseMode]);

  // Initialize WebGLRenderer ONCE
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    const w0 = Math.max(1, host.clientWidth);
    const h0 = Math.max(1, host.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, w0 / h0, 0.1, 40);
    camera.position.set(0, 1.85, 5.1);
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
      contextLostRef.current = true;
    };
    const onRestored = () => {
      contextLostRef.current = false;
      renderer.setClearColor(0x000000, 0);
    };
    dom.addEventListener('webglcontextlost', onLost, false);
    dom.addEventListener('webglcontextrestored', onRestored, false);

    // Balanced 360° studio lighting rig (Hemisphere + Key + Fill + dual Rim)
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

    // Dark obsidian pedestal with subtle rarity ring
    const padGeo = new THREE.CylinderGeometry(1.36, 1.56, 0.14, 44);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.34,
      metalness: 0.65,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, -0.07, 0);
    scene.add(pad);

    const innerGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.02, 40);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x22365c,
      roughness: 0.42,
      metalness: 0.22,
      emissive: 0x0b1a36,
      emissiveIntensity: 0.45,
    });
    const innerPad = new THREE.Mesh(innerGeo, innerMat);
    innerPad.position.set(0, 0.005, 0);
    scene.add(innerPad);

    const ringGeo = new THREE.TorusGeometry(1.34, 0.032, 10, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    ringMatRef.current = ringMat;
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    scene.add(ring);

    const holder = new THREE.Group();
    holderRef.current = holder;
    scene.add(holder);

    const onResize = () => {
      if (!host || contextLostRef.current) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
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
      if (!draggingRef.current && poseRef.current === 'idle') {
        yawRef.current += 0.005;
      }
      holder.rotation.set(0, yawRef.current, 0);
      camera.position.z = Math.max(3.2, Math.min(7.2, 5.1 - zoomRef.current));
      camera.lookAt(0, 1.15, 0);

      const hero = heroRef.current;
      const curTarget = targetRef.current;
      if (hero) {
        if (poseRef.current === 'dance') {
          const emStyle =
            curTarget?.cat === 'em' ? (EMOTES[curTarget.index]?.style ?? 'festive') : 'festive';
          poseCelebrationBean(hero, emStyle, elapsed);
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
          const sway = Math.sin(elapsed * 1.5);
          hero.position.y = Math.sin(elapsed * 2.1) * 0.022;
          if (u.root) {
            u.root.position.set(0, 0, 0);
            u.root.rotation.set(0, 0, 0);
          }
          if (u.torso) u.torso.rotation.set(0, 0, 0);
          if (u.aL) u.aL.rotation.set(0.08 + sway * 0.05, 0, -0.22 - sway * 0.03);
          if (u.aR) u.aR.rotation.set(-0.08 - sway * 0.05, 0, 0.22 + sway * 0.03);
          if (u.eL) u.eL.rotation.set(-0.18, 0, 0);
          if (u.eR) u.eR.rotation.set(-0.22, 0, 0);
          if (u.lL) u.lL.rotation.set(0, 0, 0);
          if (u.lR) u.lR.rotation.set(0, 0, 0);
          if (u.kL) u.kL.rotation.set(0, 0, 0);
          if (u.kR) u.kR.rotation.set(0, 0, 0);
          if (u.head) {
            u.head.rotation.set(Math.sin(elapsed * 1.1) * 0.03, Math.sin(elapsed * 0.9) * 0.08, 0);
          }
          u.syncGlbRig?.();
        }
      }

      const trailOrb = trailOrbRef.current;
      if (trailOrb) {
        trailOrb.rotation.z = elapsed * 2.2;
        trailOrb.position.y = 0.95 + Math.sin(elapsed * 3.0) * 0.22;
      }

      try {
        if (!contextLostRef.current && !renderer.getContext().isContextLost()) {
          renderer.render(scene, camera);
        }
      } catch {
        contextLostRef.current = true;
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
      disposeObjectTree(holder);
      holder.clear();
      heroRef.current = null;
      trailOrbRef.current = null;
      ringMatRef.current = null;
      holderRef.current = null;
      padGeo.dispose();
      padMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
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

  // Swap ONLY the model inside holderRef when target/fallback changes
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;

    disposeObjectTree(holder);
    holder.clear();
    heroRef.current = null;
    trailOrbRef.current = null;

    const skIdx = target?.cat === 'sk' ? target.index : skinFallbackIdx;
    const hatIdx = target?.cat === 'hat' ? target.index : hatFallbackIdx;
    const previewSk = SKINS[skIdx] ?? SKINS[0];

    const hero = buildBean(previewSk, hatIdx, skIdx);
    hero.scale.setScalar(1.48);
    hero.position.set(0, 0, 0);
    if (target?.cat === 'wp') {
      hero.visible = false;
    }
    holder.add(hero);
    heroRef.current = hero;

    if (target?.cat === 'wp') {
      const showcaseGun = buildGun(0, WEAPON_SKINS[target.index] ?? WEAPON_SKINS[0], target.index);
      showcaseGun.scale.setScalar(WEAPON_SKINS[target.index]?.glbWeaponName ? 2.65 : 2.95);
      showcaseGun.position.set(0, 1.15, 0);
      showcaseGun.rotation.set(0.08, Math.PI * 0.45, -0.06);
      holder.add(showcaseGun);
    }

    if (target?.cat === 'tr' && TRAILS[target.index]) {
      const trailOrb = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.055, 10, 32),
        new THREE.MeshBasicMaterial({
          color: TRAILS[target.index].c,
          transparent: true,
          opacity: 0.85,
        })
      );
      trailOrb.rotation.x = Math.PI / 2;
      trailOrb.position.set(0, 0.95, 0);
      holder.add(trailOrb);
      trailOrbRef.current = trailOrb;
    }
  }, [target, skinFallbackIdx, hatFallbackIdx]);

  return (
    <div
      ref={hostRef}
      className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      aria-label="معاينة ثلاثية الأبعاد - اسحب يميناً ويساراً للتدوير"
    />
  );
};

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  save,
  onApplyPurchase,
  onEquipFromShop,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopSectionTab>('offers');
  const [shopState, setShopState] = useState<ShopPersistedState>(() => loadShopState());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [overrideTick, setOverrideTick] = useState(0);

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [inspectPose, setInspectPose] = useState<'idle' | 'dance'>('idle');
  const [inspectZoom, setInspectZoom] = useState(0);

  const [oddsWheel, setOddsWheel] = useState<ShopWheelDef | null>(null);
  const [wheelAngles, setWheelAngles] = useState<Record<string, number>>({});
  const [spinningWheelId, setSpinningWheelId] = useState<string | null>(null);
  const [wonPopup, setWonPopup] = useState<{ title: string; items: string[] } | null>(null);

  useEffect(() => subscribeCatalogOverrides(() => setOverrideTick((v) => v + 1)), []);

  useEffect(() => {
    if (!open) {
      setOddsWheel(null);
      setWonPopup(null);
      setPreviewExpanded(false);
      sfx.stopEmoteTrack(0.08);
      releaseThumbRendererNow();
      return;
    }
    setShopState(loadShopState());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      releaseThumbRendererNow();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const seed: Record<string, string> = {};
    (['sk', 'em', 'hat', 'tr'] as ShopCategory[]).forEach((cat) => {
      const listLen =
        cat === 'sk'
          ? SKINS.length
          : cat === 'em'
            ? EMOTES.length
            : cat === 'hat'
              ? HATS.length
              : TRAILS.length;
      for (let i = 0; i < listLen; i++) {
        const hit = getCachedThumbnail(cat, i);
        if (hit) seed[`${cat}${i}`] = hit;
      }
    });
    if (Object.keys(seed).length > 0) setThumbs((p) => ({ ...p, ...seed }));
    const priorityTargets = SHOP_OFFERS.filter(
      (o) => o.previewTarget && (o.section === 'offers' || o.section === 'bundles')
    ).map((o) => o.previewTarget!);
    const cancelPriority = prefetchSpecificThumbnails(priorityTargets, (b) =>
      setThumbs((p) => ({ ...p, ...b }))
    );
    const cancelSk = prefetchCategoryThumbnails('sk', (b) => setThumbs((p) => ({ ...p, ...b })));
    const cancelEm = prefetchCategoryThumbnails('em', (b) => setThumbs((p) => ({ ...p, ...b })));
    const cancelGlbThumbJobs: Array<() => void> = [];
    const cancelGlbListeners = SKINS.map((sk, idx) => {
      if (!sk.glbPath) return () => {};
      return onGlbSkinReady(sk.glbPath, () => {
        invalidateSkinThumbnail(idx);
        const c = prefetchSpecificThumbnails([{ cat: 'sk', index: idx }], (b) =>
          setThumbs((p) => ({ ...p, ...b }))
        );
        cancelGlbThumbJobs.push(c);
      });
    });
    const cancelHatListeners = HATS.map((ht, idx) => {
      if (!ht.glbPath) return () => {};
      return onGlbHatReady(ht.glbPath, () => {
        invalidateThumbnail('hat', idx);
        const c = prefetchSpecificThumbnails([{ cat: 'hat', index: idx }], (b) =>
          setThumbs((p) => ({ ...p, ...b }))
        );
        cancelGlbThumbJobs.push(c);
      });
    });
    const cancelWpListener = onWeaponPackReady(() => {
      const wpTargets = WEAPON_SKINS.map((w, idx) =>
        w.glbWeaponName ? { cat: 'wp' as ShopCategory, index: idx } : null
      ).filter(Boolean) as Array<{ cat: ShopCategory; index: number }>;
      wpTargets.forEach((t) => invalidateThumbnail('wp', t.index));
      if (wpTargets.length > 0) {
        cancelGlbThumbJobs.push(
          prefetchSpecificThumbnails(wpTargets, (b) => setThumbs((p) => ({ ...p, ...b })))
        );
      }
    });
    return () => {
      cancelPriority();
      cancelSk();
      cancelEm();
      cancelGlbListeners.forEach((fn) => fn());
      cancelHatListeners.forEach((fn) => fn());
      cancelWpListener();
      cancelGlbThumbJobs.forEach((fn) => fn());
    };
  }, [open]);

  const filteredOffers = useMemo(() => {
    void overrideTick;
    return SHOP_OFFERS.filter((o) => {
      if (o.section !== tab) return false;
      if (o.previewTarget && isItemHiddenByOverride(o.previewTarget.cat, o.previewTarget.index)) {
        return false;
      }
      return true;
    }).map((o) => {
      if (!o.previewTarget) return o;
      const ov = getCatalogOverride(o.previewTarget.cat, o.previewTarget.index);
      if (!ov) return o;
      return {
        ...o,
        title: ov.name ?? o.title,
        rarity: ov.rarity ?? o.rarity,
        priceCurrency: ov.currency === 'free' ? 'coins' : (ov.currency ?? o.priceCurrency),
        price: ov.currency === 'free' ? 0 : typeof ov.price === 'number' ? ov.price : o.price,
      };
    });
  }, [tab, overrideTick]);

  // Keep a sensible default selected offer for the persistent live 3D Preview Stage
  const activeOffer: ShopOfferDef | null = useMemo(() => {
    if (selectedOfferId) {
      const exact = filteredOffers.find((o) => o.id === selectedOfferId);
      if (exact) return exact;
      const global = SHOP_OFFERS.find((o) => o.id === selectedOfferId);
      if (global && global.previewTarget) return global;
    }
    return filteredOffers.find((o) => Boolean(o.previewTarget)) ?? filteredOffers[0] ?? null;
  }, [filteredOffers, selectedOfferId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (wonPopup) setWonPopup(null);
        else if (oddsWheel) setOddsWheel(null);
        else if (previewExpanded) setPreviewExpanded(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, wonPopup, oddsWheel, previewExpanded, onClose]);

  if (!open) return null;

  const updateShopState = (updater: (prev: ShopPersistedState) => ShopPersistedState) => {
    setShopState((prev) => {
      const next = updater(prev);
      saveShopState(next);
      return next;
    });
  };

  const canAfford = (currency: 'coins' | 'gems' | 'free', price: number) => {
    if (currency === 'free') return true;
    return currency === 'coins' ? save.coins >= price : save.gems >= price;
  };

  const handleBuyOffer = (offer: ShopOfferDef) => {
    const claimedCount = shopState.claimedOffers[offer.id] ?? 0;
    const soldOut = Boolean(offer.stockLimit && claimedCount >= offer.stockLimit) && offer.section !== 'gems';
    const fullyOwned = isOfferFullyOwned(offer, save.own);
    if (soldOut && fullyOwned) return;

    if (!canAfford(offer.priceCurrency, offer.price)) {
      sfx.error();
      onApplyPurchase(
        (p) => p,
        offer.priceCurrency === 'coins' ? 'عملاتك غير كافية!' : 'جواهرك غير كافية!'
      );
      return;
    }

    sfx.win();
    onApplyPurchase((prev) => {
      const afterCost: PlayerSaveData = {
        ...prev,
        coins: offer.priceCurrency === 'coins' ? Math.max(0, prev.coins - offer.price) : prev.coins,
        gems: offer.priceCurrency === 'gems' ? Math.max(0, prev.gems - offer.price) : prev.gems,
      };
      const res = applyShopRewardsToSave(afterCost, offer.rewards, false);
      return res.next;
    }, `تم شراء: ${offer.title}`);

    updateShopState((prev) => ({
      ...prev,
      claimedOffers: {
        ...prev.claimedOffers,
        [offer.id]: (prev.claimedOffers[offer.id] ?? 0) + 1,
      },
    }));
    setWonPopup({
      title: `تم الحصول على ${offer.title}`,
      items: offer.rewards.map((r) => r.label),
    });
  };

  const handleClaimDailyFree = () => {
    if (!canClaimCooldown(shopState.dailyFreeClaimAt, DAILY_FREE_COOLDOWN_MS, nowMs)) {
      sfx.error();
      return;
    }
    sfx.win();
    const dailyRewards: ShopRewardItem[] = [
      { kind: 'coins', amount: 150, label: '150 عملة ذهبية' },
      { kind: 'gems', amount: 2, label: '2 جواهر' },
    ];
    onApplyPurchase(
      (prev) => applyShopRewardsToSave(prev, dailyRewards).next,
      'تم استلام الهدية اليومية'
    );
    updateShopState((prev) => ({ ...prev, dailyFreeClaimAt: nowMs }));
    setWonPopup({ title: 'الهدية اليومية', items: dailyRewards.map((r) => r.label) });
  };

  const handleSpinWheel = (wheel: ShopWheelDef) => {
    if (spinningWheelId) return;
    if (wheel.costCurrency === 'free') {
      const cdMs = (wheel.cooldownHours ?? 12) * 60 * 60 * 1000;
      if (!canClaimCooldown(shopState.freeWheelClaimAt, cdMs, nowMs)) {
        sfx.error();
        return;
      }
    } else if (!canAfford(wheel.costCurrency, wheel.cost)) {
      sfx.error();
      onApplyPurchase(
        (p) => p,
        wheel.costCurrency === 'coins' ? 'عملاتك غير كافية للّف!' : 'جواهرك غير كافية للّف!'
      );
      return;
    }

    sfx.click();
    const pick = rollWheelReward(wheel);
    const stepDeg = 360 / wheel.slices.length;
    const targetSliceCenter = pick.index * stepDeg + stepDeg / 2;
    const prevAngle = wheelAngles[wheel.id] ?? 0;
    const nextAngle = prevAngle + 360 * 5 + (360 - targetSliceCenter - (prevAngle % 360));

    if (wheel.costCurrency !== 'free') {
      onApplyPurchase(
        (prev) => ({
          ...prev,
          coins: wheel.costCurrency === 'coins' ? Math.max(0, prev.coins - wheel.cost) : prev.coins,
          gems: wheel.costCurrency === 'gems' ? Math.max(0, prev.gems - wheel.cost) : prev.gems,
        }),
        `جاري لف ${wheel.title}`
      );
    } else {
      updateShopState((prev) => ({ ...prev, freeWheelClaimAt: nowMs }));
    }

    setSpinningWheelId(wheel.id);
    setWheelAngles((prev) => ({ ...prev, [wheel.id]: nextAngle }));

    window.setTimeout(() => {
      setSpinningWheelId(null);
      sfx.win();
      let finalLabel = pick.slice.reward.label;
      onApplyPurchase((prev) => {
        const res = applyShopRewardsToSave(prev, [pick.slice.reward], false);
        if (res.granted[0]) finalLabel = res.granted[0];
        return res.next;
      }, `فزت بـ ${finalLabel}`);
      updateShopState((prev) => ({
        ...prev,
        wheelSpins: {
          ...prev.wheelSpins,
          [wheel.id]: (prev.wheelSpins[wheel.id] ?? 0) + 1,
        },
      }));
      setWonPopup({ title: wheel.title, items: [finalLabel] });
    }, 2600);
  };

  const selectOffer = (offer: ShopOfferDef) => {
    sfx.click();
    setSelectedOfferId(offer.id);
    setInspectPose(offer.previewTarget?.cat === 'em' ? 'dance' : 'idle');
    setInspectZoom(0);
  };

  const renderOfferThumb = (offer: ShopOfferDef) => {
    if (offer.previewTarget) {
      const key = `${offer.previewTarget.cat}${offer.previewTarget.index}`;
      const hit = thumbs[key];
      if (hit) {
        return (
          <img
            src={hit}
            alt={offer.title}
            className="h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]"
            draggable={false}
          />
        );
      }
      return <CosmeticCardArt cat={offer.previewTarget.cat} colorHex={0x38bdf8} className="w-16 h-16" />;
    }
    if (offer.section === 'gems') {
      return <GemIcon className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-[0_8px_16px_rgba(0,0,0,0.5)]" />;
    }
    return <Gift className="w-14 h-14 sm:w-16 sm:h-16 text-amber-300 drop-shadow-[0_8px_16px_rgba(0,0,0,0.5)]" />;
  };

  const showPreviewStage = tab !== 'wheels' && tab !== 'free' && tab !== 'catalog';
  const stageOffer = activeOffer?.previewTarget ? activeOffer : null;
  const stageRarity: RarityId = stageOffer?.rarity ?? 'rare';
  const stageOwned = stageOffer ? isOfferFullyOwned(stageOffer, save.own) : false;
  const stageTarget = stageOffer?.previewTarget ?? { cat: 'sk' as ShopCategory, index: save.sk };

  return (
    <div
      data-gp-scope="shop"
      dir="rtl"
      className="shop-obsidian-bg fixed inset-0 z-50 flex flex-row overflow-hidden text-slate-100 select-none"
      style={{
        paddingTop: 'max(0px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(0px, env(safe-area-inset-bottom, 0px))',
        paddingRight: 'max(0px, env(safe-area-inset-right, 0px))',
        paddingLeft: 'max(0px, env(safe-area-inset-left, 0px))',
      }}
    >
      {/* RIGHT SIDEBAR (first child in RTL): Back button + Categories */}
      {!previewExpanded && (
        <aside className="lg-glass-strong z-20 flex flex-col w-14 lg:w-40 shrink-0 border-l border-white/10 p-1.5 lg:p-2.5 gap-1.5">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="lg-glass-btn flex items-center justify-center lg:justify-start gap-2 rounded-xl px-2 lg:px-3 py-2 lg:py-2.5 text-xs lg:text-sm font-bold text-white hover:text-amber-300 cursor-pointer shrink-0"
          >
            <ArrowRight className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">رجوع</span>
          </button>

          <div className="h-px bg-white/10 my-0.5 shrink-0" />

          <nav className="arena-scroll flex-1 min-h-0 flex flex-col gap-1 overflow-y-auto">
            {SECTION_TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    sfx.click();
                    setTab(t.id);
                    setPreviewExpanded(false);
                  }}
                  className={`flex items-center justify-center lg:justify-start gap-2.5 rounded-xl px-2 lg:px-3 py-2.5 text-xs lg:text-sm font-bold transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-amber-400/18 text-amber-300 border border-amber-300/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                      : 'text-slate-300/85 border border-transparent hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span className={active ? 'text-amber-300' : 'text-slate-400'}>{t.icon}</span>
                  <span className="hidden lg:inline truncate">{t.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>
      )}

      {/* MAIN WORKSPACE: Minimal Top Balance Bar + Split Content */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Ultra-minimal Top Balance Bar */}
        <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-white/10 bg-[#060b16]/65 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-sm sm:text-lg font-extrabold text-white tracking-tight truncate">
              {SECTION_TABS.find((t) => t.id === tab)?.label ?? 'المتجر'}
            </h2>
            <span className="hidden sm:inline text-[11px] font-semibold text-slate-400">
              متجر الساحة
            </span>
          </div>

          <div dir="ltr" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="lg-glass flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold text-fuchsia-300 tabular-nums">
              <GemIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{save.gems.toLocaleString('en-US')}</span>
            </div>
            <div className="lg-glass flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold text-amber-300 tabular-nums">
              <CoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{save.coins.toLocaleString('en-US')}</span>
            </div>
          </div>
        </header>

        {/* Body Content */}
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* OFFERS / BUNDLES / GEMS / EXTRAS: Right Grid + Left Persistent 3D Preview Stage */}
          {showPreviewStage && (
            <>
              {/* Scrollable Dark Glass Offer Grid (appears on the right in RTL) */}
              {!previewExpanded && (
                <main className="arena-scroll flex-1 min-w-0 overflow-y-auto p-2.5 sm:p-4">
                  <div
                    className={`grid gap-2.5 sm:gap-3 ${
                      tab === 'offers'
                        ? 'grid-cols-2 xl:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                    }`}
                  >
                    {filteredOffers.map((offer) => {
                      const remMs = getOfferRemainingMs(offer, shopState.cycleEpochMs, nowMs);
                      const fullyOwned = isOfferFullyOwned(offer, save.own);
                      const isSelected = activeOffer?.id === offer.id;
                      const isInspectable = Boolean(offer.previewTarget);

                      return (
                        <article
                          key={offer.id}
                          onClick={() => selectOffer(offer)}
                          className={`lg-rarity-${offer.rarity} relative flex flex-col justify-between rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer ${
                            isSelected
                              ? 'ring-2 ring-amber-300/80 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                              : 'hover:brightness-110'
                          }`}
                        >
                          {/* Top Metadata Row */}
                          <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                            <span className="flex items-center gap-1 rounded-md bg-black/45 px-1.5 py-0.5 text-slate-200 tabular-nums">
                              <Clock className="w-2.5 h-2.5 text-sky-300 shrink-0" />
                              {formatCountdownHMS(remMs)}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {offer.discountPct && (
                                <span className="rounded-md bg-rose-500/90 px-1.5 py-0.5 text-white tabular-nums">
                                  -{offer.discountPct}%
                                </span>
                              )}
                              {offer.badge && offer.badge !== `-${offer.discountPct}%` && (
                                <span className={`rounded-md border px-1.5 py-0.5 ${RARITY_BADGE_CLS[offer.rarity]}`}>
                                  {offer.badge}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Thumbnail Container */}
                          <div className="relative flex items-center justify-center h-20 sm:h-28 my-1.5">
                            {renderOfferThumb(offer)}
                          </div>

                          {/* Title & Subtitle */}
                          <div className="text-right">
                            <h3 className="font-display text-xs sm:text-sm font-extrabold text-white truncate">
                              {offer.title}
                            </h3>
                            <p className="text-[10px] sm:text-[11px] font-medium text-slate-300/85 truncate mt-0.5">
                              {offer.subtitle}
                            </p>
                          </div>

                          {/* Cohesive Action Row */}
                          <div className="mt-2 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {isInspectable && (
                              <button
                                type="button"
                                onClick={() => selectOffer(offer)}
                                className="lg-glass-btn flex h-8 items-center justify-center gap-1 rounded-lg px-2 text-[10px] font-bold text-slate-100 cursor-pointer shrink-0"
                                title="معاينة"
                              >
                                <Eye className="w-3.5 h-3.5 text-sky-300" />
                                <span className="hidden lg:inline">معاينة</span>
                              </button>
                            )}
                            {fullyOwned ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (offer.previewTarget) {
                                    onEquipFromShop(offer.previewTarget.cat, offer.previewTarget.index);
                                  }
                                }}
                                className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>مملوك</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleBuyOffer(offer)}
                                className="lg-cta-primary flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-extrabold tabular-nums cursor-pointer"
                              >
                                {offer.priceCurrency === 'coins' ? (
                                  <CoinIcon className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <GemIcon className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{offer.price}</span>
                                {offer.originalPrice && (
                                  <span className="text-[9px] line-through opacity-60">
                                    {offer.originalPrice}
                                  </span>
                                )}
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </main>
              )}

              {/* LEFT LIVE 3D PREVIEW STAGE (SINGLE PERSISTENT WebGLRenderer) */}
              <section
                className={`relative flex flex-col border-r border-white/10 bg-[radial-gradient(ellipse_at_50%_42%,rgba(56,189,248,0.12)_0%,rgba(6,11,22,0.88)_74%)] overflow-hidden shrink-0 transition-all ${
                  previewExpanded ? 'flex-1 w-full' : 'w-[32%] min-w-[210px] max-w-[260px] lg:max-w-[360px]'
                }`}
              >
                {/* Stage Top Controls */}
                <div className="relative z-10 flex items-center justify-between gap-1.5 p-2 sm:p-3">
                  <div className="flex items-center gap-1">
                    {stageOffer && (
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${RARITY_BADGE_CLS[stageRarity]}`}
                      >
                        {RARITY[stageRarity].label}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setInspectZoom((z) => Math.min(1.6, z + 0.35))}
                      aria-label="تقريب"
                      className="lg-glass-btn flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectZoom((z) => Math.max(-0.9, z - 0.35))}
                      aria-label="إبعاد"
                      className="lg-glass-btn flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewExpanded((v) => !v)}
                      aria-label={previewExpanded ? 'تصغير المعاينة' : 'توسيع المعاينة'}
                      className="lg-glass-btn flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 cursor-pointer"
                    >
                      {previewExpanded ? (
                        <Minimize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Single Reused WebGL Canvas */}
                <div className="relative flex-1 min-h-0">
                  <PersistentShopPreview3D
                    target={stageTarget}
                    skinFallbackIdx={save.sk}
                    hatFallbackIdx={save.hat}
                    rarity={stageRarity}
                    poseMode={inspectPose}
                    zoom={inspectZoom}
                  />
                </div>

                {/* Stage Footer Info & Actions */}
                <div className="relative z-10 p-2.5 sm:p-3.5 pt-2 bg-gradient-to-t from-[#050914]/92 via-[#050914]/65 to-transparent space-y-2">
                  {/* Pose switcher */}
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectPose('idle')}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer border transition-colors ${
                        inspectPose === 'idle'
                          ? 'bg-sky-400/20 text-sky-200 border-sky-400/50'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      وقوف
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectPose('dance')}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer border transition-colors ${
                        inspectPose === 'dance'
                          ? 'bg-fuchsia-400/20 text-fuchsia-200 border-fuchsia-400/50'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      رقصة
                    </button>
                  </div>

                  {activeOffer && (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                          {activeOffer.title}
                        </h3>
                        {activeOffer.discountPct && (
                          <span className="rounded bg-rose-500/85 px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0 tabular-nums">
                            -{activeOffer.discountPct}%
                          </span>
                        )}
                      </div>

                      {activeOffer.rewards.length > 1 && (
                        <div className="flex flex-wrap gap-1">
                          {activeOffer.rewards.map((rw, idx) => (
                            <span
                              key={idx}
                              className="rounded-md border border-white/12 bg-white/6 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-amber-200"
                            >
                              + {rw.label}
                            </span>
                          ))}
                        </div>
                      )}

                      {stageOwned ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (activeOffer.previewTarget) {
                              onEquipFromShop(
                                activeOffer.previewTarget.cat,
                                activeOffer.previewTarget.index
                              );
                            }
                          }}
                          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/22 text-xs sm:text-sm font-bold text-emerald-200 hover:bg-emerald-500/32 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>تجهيز الآن</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBuyOffer(activeOffer)}
                          className="lg-cta-primary flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-extrabold tabular-nums cursor-pointer"
                        >
                          {activeOffer.priceCurrency === 'coins' ? (
                            <CoinIcon className="w-4 h-4" />
                          ) : (
                            <GemIcon className="w-4 h-4" />
                          )}
                          <span>شراء · {activeOffer.price}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </>
          )}

          {/* FULL CATALOG TAB (All 110+ Items across Skins, Hats, Weapons, Karts, Trails, Emotes) */}
          {tab === 'catalog' && (
            <ShopFullCatalogView
              save={save}
              onApplyPurchase={onApplyPurchase}
              onEquipFromShop={onEquipFromShop}
            />
          )}

          {/* WHEELS TAB */}
          {tab === 'wheels' && (
            <main className="arena-scroll flex-1 overflow-y-auto p-3 sm:p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-5xl mx-auto">
                {SHOP_WHEELS.map((w) => {
                  const isFree = w.costCurrency === 'free';
                  const cdMs = (w.cooldownHours ?? 12) * 60 * 60 * 1000;
                  const freeReady = !isFree || canClaimCooldown(shopState.freeWheelClaimAt, cdMs, nowMs);
                  const freeLeftMs =
                    isFree && !freeReady
                      ? Math.max(0, cdMs - (nowMs - shopState.freeWheelClaimAt))
                      : 0;
                  const isSpinning = spinningWheelId === w.id;
                  const deg = wheelAngles[w.id] ?? 0;

                  return (
                    <article
                      key={w.id}
                      className="lg-glass-strong relative flex flex-col items-center rounded-2xl p-3.5 sm:p-4 text-center"
                    >
                      {/* Clean non-overlapping header row */}
                      <div className="w-full flex items-center justify-between gap-2 mb-2">
                        <span className="rounded-md border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 truncate">
                          {w.badge ?? 'عجلة الحظ'}
                        </span>
                        <button
                          type="button"
                          aria-label={`احتمالات ${w.title}`}
                          onClick={() => setOddsWheel(w)}
                          className="lg-glass-btn flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 hover:text-sky-300 cursor-pointer shrink-0"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h3 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                        {w.title}
                      </h3>
                      <p className="text-[11px] font-medium text-slate-300/80 mt-0.5 mb-3">
                        {w.subtitle}
                      </p>

                      {/* Crisp Conic Wheel with rim ticks & sharp top pointer */}
                      <div className="relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40 my-1">
                        <div
                          className="w-full h-full rounded-full border-[5px] border-slate-900 shadow-[0_0_0_2px_rgba(255,255,255,0.22),0_12px_28px_rgba(0,0,0,0.58)] relative"
                          style={{
                            background: buildWheelConicBg(w.slices),
                            transform: `rotate(${deg}deg)`,
                            transition: isSpinning
                              ? 'transform 2.55s cubic-bezier(0.14, 0.85, 0.22, 1)'
                              : 'none',
                          }}
                        >
                          {w.slices.map((_, idx) => {
                            const angle = (360 / w.slices.length) * idx;
                            return (
                              <span
                                key={idx}
                                aria-hidden="true"
                                className="absolute left-1/2 top-0 h-1/2 w-[2px] -translate-x-1/2 origin-bottom bg-slate-950/55"
                                style={{ transform: `rotate(${angle}deg)` }}
                              />
                            );
                          })}
                        </div>
                        {/* Sharp top amber pointer */}
                        <div
                          aria-hidden="true"
                          className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[9px] border-r-[9px] border-t-[16px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
                        />
                        {/* Obsidian center hub */}
                        <div className="absolute w-11 h-11 rounded-full border-2 border-white/30 bg-[#0b1326] flex items-center justify-center shadow-xl">
                          <RotateCcw
                            className={`w-4 h-4 text-amber-300 ${isSpinning ? 'animate-spin' : ''}`}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(spinningWheelId) || (isFree && !freeReady)}
                        onClick={() => handleSpinWheel(w)}
                        className={`mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                          isFree
                            ? 'border border-emerald-400/50 bg-emerald-500/22 text-emerald-200 hover:bg-emerald-500/32'
                            : 'lg-cta-primary'
                        }`}
                      >
                        {isFree ? (
                          freeReady ? (
                            <span>لف مجاناً</span>
                          ) : (
                            <>
                              <Clock className="w-4 h-4" />
                              <span className="tabular-nums">{formatCountdownHMS(freeLeftMs)}</span>
                            </>
                          )
                        ) : (
                          <>
                            {w.costCurrency === 'coins' ? (
                              <CoinIcon className="w-4 h-4" />
                            ) : (
                              <GemIcon className="w-4 h-4" />
                            )}
                            <span>لف ({w.cost})</span>
                          </>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            </main>
          )}

          {/* FREE TAB */}
          {tab === 'free' &&
            (() => {
              const ready = canClaimCooldown(shopState.dailyFreeClaimAt, DAILY_FREE_COOLDOWN_MS, nowMs);
              const leftMs = ready
                ? 0
                : Math.max(0, DAILY_FREE_COOLDOWN_MS - (nowMs - shopState.dailyFreeClaimAt));
              return (
                <main className="arena-scroll flex-1 overflow-y-auto p-3 sm:p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl mx-auto">
                    <article className="lg-rarity-common flex flex-col items-center rounded-2xl p-5 text-center">
                      <span className="rounded-md border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 mb-3">
                        مكافأة يومية
                      </span>
                      <Gift className="w-16 h-16 text-emerald-300 drop-shadow mb-3" />
                      <h3 className="font-display text-xl font-extrabold text-white">
                        صندوق اليوم المجاني
                      </h3>
                      <p className="text-xs font-medium text-slate-300 mt-1">
                        150 عملة ذهبية + 2 جواهر كل 24 ساعة
                      </p>
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={handleClaimDailyFree}
                        className="lg-cta-primary mt-5 h-10 w-full max-w-xs rounded-xl text-sm font-extrabold cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed tabular-nums"
                      >
                        {ready ? 'استلام الآن' : `متاح بعد ${formatCountdownHMS(leftMs)}`}
                      </button>
                    </article>

                    <article className="lg-rarity-rare flex flex-col items-center rounded-2xl p-5 text-center">
                      <span className="rounded-md border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold text-sky-300 mb-3">
                        سحب مجاني
                      </span>
                      <Sparkles className="w-16 h-16 text-amber-300 drop-shadow mb-3" />
                      <h3 className="font-display text-xl font-extrabold text-white">
                        العجلة المحظوظة
                      </h3>
                      <p className="text-xs font-medium text-slate-300 mt-1">
                        لفة مجانية كل 12 ساعة للفوز بالعملات والجواهر
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('wheels')}
                        className="lg-glass-btn mt-5 h-10 w-full max-w-xs rounded-xl text-sm font-bold text-white cursor-pointer"
                      >
                        الانتقال للعجلات
                      </button>
                    </article>
                  </div>
                </main>
              );
            })()}
        </div>
      </div>

      {/* Odds Breakdown Modal */}
      {oddsWheel && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setOddsWheel(null)}
        >
          <div
            className="lg-glass-strong w-full max-w-sm rounded-2xl p-4 sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-display text-lg font-extrabold text-white">
                احتمالات {oddsWheel.title}
              </h4>
              <button
                type="button"
                onClick={() => setOddsWheel(null)}
                aria-label="إغلاق"
                className="lg-glass-btn flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {getWheelOddsPct(oddsWheel).map(({ slice, pct }) => (
                <div
                  key={slice.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-xs font-bold"
                >
                  <span className="flex items-center gap-2 text-slate-100">
                    <span
                      className="h-3 w-3 rounded-full border border-white/60"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span>{slice.label}</span>
                  </span>
                  <span className="text-amber-300 tabular-nums">{pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Reward Claimed Popup */}
      {wonPopup && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/72 backdrop-blur-sm p-4"
          onClick={() => setWonPopup(null)}
        >
          <div
            className="lg-glass-strong w-full max-w-xs rounded-2xl border border-amber-300/40 p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/40 bg-amber-400/15 text-amber-300">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="font-display text-lg font-extrabold text-white">{wonPopup.title}</h4>
            <div className="my-3 space-y-1.5">
              {wonPopup.items.map((txt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/12 bg-white/6 px-3 py-2 text-xs font-bold text-amber-200"
                >
                  {txt}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setWonPopup(null)}
              className="lg-cta-primary h-10 w-full rounded-xl text-sm font-extrabold cursor-pointer"
            >
              متابعة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface CatalogEntry {
  key: string;
  cat: ShopCategory;
  index: number;
  name: string;
  rarity: RarityId;
  color: number;
  coinPrice: number;
  gemPrice: number;
  owned: boolean;
  equipped: boolean;
  isCustomGlb?: boolean;
  customMeta?: CustomGlbSkinMeta;
}

const CATALOG_CATEGORIES: Array<{ id: ShopCategory; label: string }> = [
  { id: 'sk', label: 'السكنات' },
  { id: 'hat', label: 'القبعات' },
  { id: 'wp', label: 'الأسلحة' },
  { id: 'kt', label: 'الكارتات' },
  { id: 'em', label: 'الرقصات' },
  { id: 'tr', label: 'الآثار' },
];

function ShopFullCatalogView({
  save,
  onApplyPurchase,
  onEquipFromShop,
}: {
  save: PlayerSaveData;
  onApplyPurchase: ShopModalProps['onApplyPurchase'];
  onEquipFromShop: ShopModalProps['onEquipFromShop'];
}) {
  const [cat, setCat] = useState<ShopCategory>('sk');
  const [rarity, setRarity] = useState<'all' | RarityId>('all');
  const [query, setQuery] = useState('');
  const [overrideTick, setOverrideTick] = useState(0);
  const [customSkins, setCustomSkins] = useState<CustomGlbSkinMeta[]>(() => getCustomGlbSkins());
  const [thumbTick, setThumbTick] = useState(0);

  useEffect(() => {
    const unsubOv = subscribeCatalogOverrides(() => setOverrideTick((t) => t + 1));
    const unsubCustom = subscribeCustomGlbSkins((list) => setCustomSkins(list));
    return () => {
      unsubOv();
      unsubCustom();
    };
  }, []);

  useEffect(() => {
    let active = true;
    prefetchCategoryThumbnails(cat, () => {
      if (active) setThumbTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [cat]);

  const items = useMemo<CatalogEntry[]>(() => {
    void overrideTick;
    const rawList =
      cat === 'sk'
        ? SKINS
        : cat === 'hat'
          ? HATS
          : cat === 'wp'
            ? WEAPON_SKINS
            : cat === 'kt'
              ? KARTS
              : cat === 'em'
                ? EMOTES
                : TRAILS;

    const list: CatalogEntry[] = [];
    for (let i = 0; i < rawList.length; i++) {
      if (isItemHiddenByOverride(cat, i)) continue;
      const base = rawList[i];
      const ov = getCatalogOverride(cat, i);
      const effRarity: RarityId = ov?.rarity ?? base.r;
      const pricing = resolveItemEffectivePricing(cat, i, base.p, base.gemPrice ?? 0);
      const coinPrice = pricing.currency === 'coins' ? pricing.price : 0;
      const gemPrice = pricing.currency === 'gems' ? pricing.price : 0;
      const key = `${cat}${i}`;
      list.push({
        key,
        cat,
        index: i,
        name: resolveItemDisplayName(cat, i, base.n),
        rarity: effRarity,
        color: base.c,
        coinPrice,
        gemPrice,
        owned: save.own.includes(key),
        equipped: save[cat] === i,
      });
    }

    if (cat === 'sk' && customSkins.length > 0) {
      customSkins.forEach((cs, idx) => {
        const key = `custom_sk_${cs.id}`;
        list.push({
          key,
          cat: 'sk',
          index: SKINS.length + idx,
          name: cs.name,
          rarity: cs.rarity,
          color: cs.colorHex,
          coinPrice: cs.coinPrice,
          gemPrice: cs.gemPrice,
          owned: save.own.includes(key),
          equipped: false,
          isCustomGlb: true,
          customMeta: cs,
        });
      });
    }

    const q = query.trim().toLowerCase();
    return list.filter((entry) => {
      if (rarity !== 'all' && entry.rarity !== rarity) return false;
      if (q && !entry.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cat, rarity, query, save, overrideTick, customSkins]);

  const handleBuyOrEquip = (entry: CatalogEntry) => {
    if (entry.isCustomGlb) {
      if (entry.owned) {
        onApplyPurchase(
          (prev) => prev,
          `سكن مخصص "${entry.name}" جاهز في المتجر والخزنة!`
        );
        return;
      }
      if (entry.gemPrice > 0) {
        if (save.gems < entry.gemPrice) {
          sfx.tone(180, 0.14, 'sawtooth', 0.08, -40);
          onApplyPurchase((prev) => prev, 'الجواهر غير كافية لشراء هذا السكن');
          return;
        }
        sfx.pickup();
        onApplyPurchase(
          (prev) => ({
            ...prev,
            gems: prev.gems - entry.gemPrice,
            own: prev.own.includes(entry.key) ? prev.own : [...prev.own, entry.key],
          }),
          `تم فتح السكن المخصص "${entry.name}"!`
        );
        return;
      }
      if (save.coins < entry.coinPrice) {
        sfx.tone(180, 0.14, 'sawtooth', 0.08, -40);
        onApplyPurchase((prev) => prev, 'العملات غير كافية لشراء هذا السكن');
        return;
      }
      sfx.pickup();
      onApplyPurchase(
        (prev) => ({
          ...prev,
          coins: prev.coins - entry.coinPrice,
          own: prev.own.includes(entry.key) ? prev.own : [...prev.own, entry.key],
        }),
        `تم فتح السكن المخصص "${entry.name}"!`
      );
      return;
    }

    if (entry.owned) {
      onEquipFromShop(entry.cat, entry.index);
      return;
    }

    if (entry.gemPrice > 0) {
      if (save.gems < entry.gemPrice) {
        sfx.tone(180, 0.14, 'sawtooth', 0.08, -40);
        onApplyPurchase((prev) => prev, 'الجواهر غير كافية لإتمام الشراء');
        return;
      }
      sfx.pickup();
      onApplyPurchase(
        (prev) => ({
          ...prev,
          gems: prev.gems - entry.gemPrice,
          [entry.cat]: entry.index,
          own: prev.own.includes(entry.key) ? prev.own : [...prev.own, entry.key],
        }),
        `تم شراء وتجهيز "${entry.name}"!`,
        { cat: entry.cat, index: entry.index }
      );
      return;
    }

    if (save.coins < entry.coinPrice) {
      sfx.tone(180, 0.14, 'sawtooth', 0.08, -40);
      onApplyPurchase((prev) => prev, 'العملات غير كافية لإتمام الشراء');
      return;
    }
    sfx.pickup();
    onApplyPurchase(
      (prev) => ({
        ...prev,
        coins: prev.coins - entry.coinPrice,
        [entry.cat]: entry.index,
        own: prev.own.includes(entry.key) ? prev.own : [...prev.own, entry.key],
      }),
      `تم شراء وتجهيز "${entry.name}"!`,
      { cat: entry.cat, index: entry.index }
    );
  };

  void thumbTick;

  return (
    <main className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
      {/* Category + Search + Rarity bar */}
      <div className="shrink-0 lg-glass rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="arena-scroll flex items-center gap-1 overflow-x-auto">
          {CATALOG_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                sfx.click();
                setCat(c.id);
              }}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold border transition-colors cursor-pointer ${
                cat === c.id
                  ? 'bg-amber-400/22 border-amber-300/60 text-amber-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-none justify-end">
          <div className="relative flex-1 sm:w-44">
            <Search className="pointer-events-none w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في الكتالوج..."
              className="w-full h-8 rounded-lg border border-white/12 bg-black/40 pr-8 pl-2 text-xs font-semibold text-white placeholder:text-slate-500"
            />
          </div>
          <select
            aria-label="تصفية الندرة"
            value={rarity}
            onChange={(e) => setRarity(e.target.value as 'all' | RarityId)}
            className="h-8 rounded-lg border border-white/12 bg-[#0b1326] px-2 text-xs font-bold text-white"
          >
            <option value="all">كل الندرات</option>
            {(['common', 'rare', 'epic', 'legend', 'mythic'] as RarityId[]).map((r) => (
              <option key={r} value={r}>
                {RARITY[r].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable full catalog grid */}
      <div className="arena-scroll flex-1 min-h-0 overflow-y-auto pr-0.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 pb-4">
          {items.map((entry) => {
            const thumb = !entry.isCustomGlb ? getCachedThumbnail(entry.cat, entry.index) : null;
            const accent = RARITY_ACCENT[entry.rarity];
            return (
              <article
                key={entry.key}
                className="lg-glass-strong flex flex-col justify-between rounded-2xl p-2.5 border transition-transform hover:-translate-y-0.5"
                style={{ borderColor: `${accent}55` }}
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${RARITY_BADGE_CLS[entry.rarity]}`}
                  >
                    {RARITY[entry.rarity].label}
                  </span>
                  {entry.isCustomGlb && (
                    <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold text-cyan-200">
                      GLB
                    </span>
                  )}
                </div>

                <div className="h-24 w-full flex items-center justify-center rounded-xl bg-black/25 mb-2 overflow-hidden">
                  {thumb ? (
                    <img src={thumb} alt={entry.name} className="h-full w-full object-contain" />
                  ) : (
                    <CosmeticCardArt cat={entry.cat} colorHex={entry.color} />
                  )}
                </div>

                <div className="text-xs font-extrabold text-white truncate mb-2 text-center">
                  {entry.name}
                </div>

                {entry.equipped ? (
                  <button
                    type="button"
                    disabled
                    className="flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 text-[11px] font-bold text-sky-200"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>مجهز</span>
                  </button>
                ) : entry.owned ? (
                  <button
                    type="button"
                    onClick={() => handleBuyOrEquip(entry)}
                    className="flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/32 cursor-pointer"
                  >
                    <span>تجهيز</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBuyOrEquip(entry)}
                    className="lg-cta-primary flex h-8 w-full items-center justify-center gap-1 rounded-lg text-[11px] font-extrabold tabular-nums cursor-pointer"
                  >
                    {entry.gemPrice > 0 ? (
                      <>
                        <GemIcon className="w-3.5 h-3.5" />
                        <span>{entry.gemPrice}</span>
                      </>
                    ) : entry.coinPrice > 0 ? (
                      <>
                        <CoinIcon className="w-3.5 h-3.5" />
                        <span>{entry.coinPrice.toLocaleString('en-US')}</span>
                      </>
                    ) : (
                      <span>مجاني</span>
                    )}
                  </button>
                )}
              </article>
            );
          })}
        </div>
        {items.length === 0 && (
          <div className="py-12 text-center text-sm font-bold text-slate-400">
            لا توجد عناصر مطابقة للبحث.
          </div>
        )}
      </div>
    </main>
  );
}

