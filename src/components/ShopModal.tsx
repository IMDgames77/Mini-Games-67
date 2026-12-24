import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Gem,
  Gift,
  Info,
  Package,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { sfx } from '../game/audio';
import { buildBean, buildCrown, buildPirateHat, buildSamuraiKabuto, buildSpaceHelmet, buildValkyrieHelm, poseCelebrationBean } from '../game/meshes';
import {
  EMOTES,
  HATS,
  RARITY,
  SKINS,
  TRAILS,
  type PlayerSaveData,
  type ShopCategory,
} from '../game/rules';
import {
  applyShopRewardsToSave,
  canClaimCooldown,
  DAILY_FREE_COOLDOWN_MS,
  formatCountdownHMS,
  FREE_WHEEL_COOLDOWN_MS,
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
import { getCachedThumbnail, prefetchCategoryThumbnails, prefetchSpecificThumbnails } from '../game/thumbnails';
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
  { id: 'offers', label: 'العروض', icon: <Tag className="w-4 h-4" /> },
  { id: 'wheels', label: 'العجلات', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'bundles', label: 'الحزم', icon: <Package className="w-4 h-4" /> },
  { id: 'free', label: 'مجاني', icon: <Gift className="w-4 h-4" /> },
  { id: 'gems', label: 'الجواهر', icon: <Gem className="w-4 h-4" /> },
  { id: 'extras', label: 'إضافات', icon: <ShoppingBag className="w-4 h-4" /> },
];

const STRIPE_BY_THEME: Record<string, string> = {
  orange: 'shop-stripe-orange',
  cyan: 'shop-stripe-cyan',
  purple: 'shop-stripe-purple',
  gold: 'shop-stripe-gold',
  emerald: 'shop-stripe-emerald',
  pink: 'shop-stripe-pink',
  blue: 'shop-stripe-cyan',
};

/** Single reusable WebGL 3D Inspect Preview Canvas (horizontal-only 360° drag rotation + zoom + full dispose) */
const InspectCanvas3D: React.FC<{
  target: { cat: ShopCategory; index: number };
  skinFallbackIdx: number;
  hatFallbackIdx: number;
  poseMode: 'idle' | 'dance';
  zoom: number;
  onRotateStart?: () => void;
}> = ({ target, skinFallbackIdx, hatFallbackIdx, poseMode, zoom }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef(0.28);
  const zoomRef = useRef(zoom);
  const poseRef = useRef(poseMode);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    poseRef.current = poseMode;
  }, [poseMode]);

  // Play emote music track while inspecting an emote in dance mode
  useEffect(() => {
    if (target.cat === 'em' && poseMode === 'dance') {
      const em = EMOTES[target.index];
      if (em) {
        sfx.playEmoteTrack(em.style, em.audioUrl, {
          loop: Boolean(em.audioUrl),
          volume: 0.72,
          durationSec: em.durationSec,
        });
      }
      return () => {
        sfx.stopEmoteTrack(0.12);
      };
    }
    return undefined;
  }, [target, poseMode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), 0.1, 40);
    camera.position.set(0, 1.85, 5.2);
    camera.lookAt(0, 1.15, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || 320, host.clientHeight || 320, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    // Balanced 360° studio lighting rig (Hemisphere + Key + Fill + dual Rim prevents sudden face dimming during drag)
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.12));
    const key = new THREE.DirectionalLight(0xfff7e6, 1.25);
    key.position.set(2.8, 4.8, 4.4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.92);
    fill.position.set(-3.4, 2.8, 3.8);
    scene.add(fill);
    const rimLeft = new THREE.DirectionalLight(0x7dd3fc, 0.78);
    rimLeft.position.set(-4.0, 3.0, -3.5);
    scene.add(rimLeft);
    const rimRight = new THREE.DirectionalLight(0xfde68a, 0.56);
    rimRight.position.set(4.0, 2.8, -3.2);
    scene.add(rimRight);

    // Circular Fortnite-style inspect platform
    const padGeo = new THREE.CylinderGeometry(1.38, 1.56, 0.16, 40);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x162b58, roughness: 0.38, metalness: 0.55 });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, -0.08, 0);
    scene.add(pad);

    const ringGeo = new THREE.TorusGeometry(1.36, 0.045, 10, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.01, 0);
    scene.add(ring);

    const holder = new THREE.Group();
    scene.add(holder);

    const skIdx = target.cat === 'sk' ? target.index : skinFallbackIdx;
    const hatIdx = target.cat === 'hat' ? target.index : hatFallbackIdx;
    const previewSk = SKINS[skIdx] ?? SKINS[0];
    const hero = buildBean(previewSk, target.cat === 'hat' ? 0 : hatIdx, skIdx);
    hero.scale.setScalar(1.48);
    hero.position.set(0, 0, 0);
    holder.add(hero);

    if (target.cat === 'hat' && target.index > 0) {
      let extraHat: THREE.Group | null = null;
      if (target.index === 1) extraHat = buildCrown();
      else if (target.index === 5) extraHat = buildPirateHat();
      else if (target.index === 6) extraHat = buildValkyrieHelm();
      else if (target.index === 7) extraHat = buildSpaceHelmet();
      else if (target.index === 8) extraHat = buildSamuraiKabuto();
      if (extraHat) {
        extraHat.position.set(0, 1.66, 0);
        extraHat.scale.setScalar(0.68);
        hero.add(extraHat);
      }
    }

    const trailOrb =
      target.cat === 'tr' && TRAILS[target.index]
        ? new THREE.Mesh(
            new THREE.TorusGeometry(0.95, 0.06, 10, 32),
            new THREE.MeshBasicMaterial({ color: TRAILS[target.index].c, transparent: true, opacity: 0.78 })
          )
        : null;
    if (trailOrb) {
      trailOrb.rotation.x = Math.PI / 2;
      trailOrb.position.set(0, 0.9, 0);
      scene.add(trailOrb);
    }

    const onResize = () => {
      if (!host) return;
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
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    let raf = 0;
    const startMs = performance.now();
    const tick = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      if (!draggingRef.current && poseRef.current === 'idle') {
        yawRef.current += 0.0055;
      }
      // Horizontal yaw rotation ONLY (never tilts through floor!)
      holder.rotation.set(0, yawRef.current, 0);
      camera.position.z = Math.max(3.2, Math.min(7.2, 5.2 - zoomRef.current));
      camera.lookAt(0, 1.15, 0);

      if (poseRef.current === 'dance') {
        const emStyle = target.cat === 'em' ? (EMOTES[target.index]?.style ?? 'festive') : 'festive';
        poseCelebrationBean(hero, emStyle, elapsed);
      } else {
        // Natural relaxed showcase stance (avoids repetitive permanently-raised arm)
        const u = hero.userData as {
          aL?: THREE.Object3D;
          aR?: THREE.Object3D;
          eL?: THREE.Object3D;
          eR?: THREE.Object3D;
          head?: THREE.Object3D;
        };
        const sway = Math.sin(elapsed * 1.6);
        hero.position.y = Math.sin(elapsed * 2.2) * 0.025;
        if (u.aL) u.aL.rotation.set(0.08 + sway * 0.06, 0, -0.22 - sway * 0.04);
        if (u.aR) u.aR.rotation.set(-0.08 - sway * 0.06, 0, 0.22 + sway * 0.04);
        if (u.eL) u.eL.rotation.set(-0.18, 0, 0);
        if (u.eR) u.eR.rotation.set(-0.22, 0, 0);
        if (u.head) u.head.rotation.set(Math.sin(elapsed * 1.1) * 0.03, Math.sin(elapsed * 0.9) * 0.09, 0);
      }
      if (trailOrb) {
        trailOrb.rotation.z = elapsed * 2.2;
        trailOrb.position.y = 0.9 + Math.sin(elapsed * 3.0) * 0.25;
      }
      renderer.render(scene, camera);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !mesh.geometry.userData?.shared) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m.userData?.shared) m.dispose();
          });
        }
      });
      renderer.dispose();
      if (dom.parentNode === host) host.removeChild(dom);
    };
  }, [target, skinFallbackIdx, hatFallbackIdx]);

  return (
    <div
      ref={hostRef}
      className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      aria-label="معاينة ثلاثية الأبعاد - اسحب يميناً ويساراً للتدوير"
    />
  );
};

function buildWheelConicBg(slices: ShopWheelSlice[]): string {
  const step = 360 / Math.max(1, slices.length);
  const stops = slices.map((s, i) => `${s.color} ${(i * step).toFixed(1)}deg ${((i + 1) * step).toFixed(1)}deg`);
  return `conic-gradient(${stops.join(', ')})`;
}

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

  // Inspect view state
  const [inspectOffer, setInspectOffer] = useState<ShopOfferDef | null>(null);
  const [inspectPose, setInspectPose] = useState<'idle' | 'dance'>('idle');
  const [inspectZoom, setInspectZoom] = useState(0);
  const [inspectHideUi, setInspectHideUi] = useState(false);

  // Lucky Wheel modal / spin state
  const [oddsWheel, setOddsWheel] = useState<ShopWheelDef | null>(null);
  const [wheelAngles, setWheelAngles] = useState<Record<string, number>>({});
  const [spinningWheelId, setSpinningWheelId] = useState<string | null>(null);
  const [wonPopup, setWonPopup] = useState<{ title: string; items: string[] } | null>(null);

  useEffect(() => {
    if (!open) {
      setInspectOffer(null);
      setOddsWheel(null);
      setWonPopup(null);
      sfx.stopEmoteTrack(0.08);
      return;
    }
    setShopState(loadShopState());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const seed: Record<string, string> = {};
    (['sk', 'em', 'hat', 'tr'] as ShopCategory[]).forEach((cat) => {
      const listLen = cat === 'sk' ? SKINS.length : cat === 'em' ? EMOTES.length : cat === 'hat' ? HATS.length : TRAILS.length;
      for (let i = 0; i < listLen; i++) {
        const hit = getCachedThumbnail(cat, i);
        if (hit) seed[`${cat}${i}`] = hit;
      }
    });
    if (Object.keys(seed).length > 0) setThumbs((p) => ({ ...p, ...seed }));
    const priorityTargets = SHOP_OFFERS
      .filter((o) => o.previewTarget && (o.section === 'offers' || o.section === 'bundles'))
      .map((o) => o.previewTarget!);
    const cancelPriority = prefetchSpecificThumbnails(priorityTargets, (b) =>
      setThumbs((p) => ({ ...p, ...b }))
    );
    const cancelSk = prefetchCategoryThumbnails('sk', (b) => setThumbs((p) => ({ ...p, ...b })));
    const cancelEm = prefetchCategoryThumbnails('em', (b) => setThumbs((p) => ({ ...p, ...b })));
    return () => {
      cancelPriority();
      cancelSk();
      cancelEm();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (wonPopup) setWonPopup(null);
        else if (oddsWheel) setOddsWheel(null);
        else if (inspectOffer) setInspectOffer(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, wonPopup, oddsWheel, inspectOffer, onClose]);

  const filteredOffers = useMemo(
    () => SHOP_OFFERS.filter((o) => o.section === tab),
    [tab]
  );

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
      onApplyPurchase((p) => p, offer.priceCurrency === 'coins' ? 'عملاتك غير كافية!' : 'جواهرك غير كافية!');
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
    }, `تم شراء: ${offer.title}!`);

    updateShopState((prev) => ({
      ...prev,
      claimedOffers: {
        ...prev.claimedOffers,
        [offer.id]: (prev.claimedOffers[offer.id] ?? 0) + 1,
      },
    }));
    setWonPopup({
      title: `مبروك! ${offer.title}`,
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
    onApplyPurchase((prev) => applyShopRewardsToSave(prev, dailyRewards).next, 'تم استلام الهدية اليومية!');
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
      onApplyPurchase((p) => p, wheel.costCurrency === 'coins' ? 'عملاتك غير كافية للّف!' : 'جواهرك غير كافية للّف!');
      return;
    }

    sfx.click();
    const pick = rollWheelReward(wheel);
    const stepDeg = 360 / wheel.slices.length;
    const targetSliceCenter = pick.index * stepDeg + stepDeg / 2;
    const prevAngle = wheelAngles[wheel.id] ?? 0;
    const nextAngle = prevAngle + 360 * 5 + (360 - targetSliceCenter - (prevAngle % 360));

    // Deduct cost up front for paid wheels
    if (wheel.costCurrency !== 'free') {
      onApplyPurchase((prev) => ({
        ...prev,
        coins: wheel.costCurrency === 'coins' ? Math.max(0, prev.coins - wheel.cost) : prev.coins,
        gems: wheel.costCurrency === 'gems' ? Math.max(0, prev.gems - wheel.cost) : prev.gems,
      }), `جاري لف ${wheel.title}...`);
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
      }, `فزت بـ ${finalLabel}!`);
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

  const openInspect = (offer: ShopOfferDef) => {
    sfx.click();
    setInspectOffer(offer);
    setInspectPose(offer.previewTarget?.cat === 'em' ? 'dance' : 'idle');
    setInspectZoom(0);
    setInspectHideUi(false);
  };

  const renderOfferThumb = (offer: ShopOfferDef) => {
    if (offer.previewTarget) {
      const key = `${offer.previewTarget.cat}${offer.previewTarget.index}`;
      const hit = thumbs[key];
      if (hit) {
        return <img src={hit} alt={offer.title} className="h-28 sm:h-32 w-28 sm:w-32 object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.45)]" draggable={false} />;
      }
      return <CosmeticCardArt cat={offer.previewTarget.cat} colorHex={0xffd54f} className="w-20 h-20" />;
    }
    if (offer.section === 'gems') return <GemIcon className="w-20 h-20 drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]" />;
    return <Gift className="w-20 h-20 text-[#ffe047] drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]" />;
  };

  // Fortnite-Style Full-Bleed 3D Inspect View when clicking a wearable offer/bundle
  if (inspectOffer && inspectOffer.previewTarget) {
    const ownedAll = isOfferFullyOwned(inspectOffer, save.own);
    const balanceBefore = inspectOffer.priceCurrency === 'coins' ? save.coins : save.gems;
    const balanceAfter = balanceBefore - inspectOffer.price;
    const rar = RARITY[inspectOffer.rarity];

    return (
      <div
        data-gp-scope="shop"
        dir="rtl"
        className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${STRIPE_BY_THEME[inspectOffer.theme] ?? 'shop-stripe-cyan'}`}
      >
        {/* Subtle dark radial vignette for 3D legibility */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,255,255,0.12)_0%,rgba(6,16,40,0.68)_78%)]" />

        {/* Full-screen single reusable 3D Inspect Canvas */}
        <div className="absolute inset-0">
          <InspectCanvas3D
            target={inspectOffer.previewTarget}
            skinFallbackIdx={save.sk}
            hatFallbackIdx={save.hat}
            poseMode={inspectPose}
            zoom={inspectZoom}
          />
        </div>

        {/* Hide/Show UI Toggle (always visible) */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-3">
          {!inspectHideUi ? (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setInspectOffer(null);
              }}
              className="flex items-center gap-1.5 rounded-2xl border-[3px] border-[#081229] bg-[#132c63]/95 px-3.5 py-2 text-xs sm:text-sm font-black text-white shadow-[0_4px_0_#081229] hover:bg-[#1e40af] cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع للمتجر</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {!inspectHideUi && (
              <div className="flex items-center gap-2 rounded-2xl border-[3px] border-[#081229] bg-[#081739]/90 px-3 py-1.5 shadow-[0_4px_0_#081229]">
                <span className="flex items-center gap-1 text-xs sm:text-sm font-black text-[#ffe047]">
                  <CoinIcon className="w-4 h-4" />
                  {save.coins.toLocaleString('en-US')}
                </span>
                <span className="h-4 w-0.5 bg-white/20" />
                <span className="flex items-center gap-1 text-xs sm:text-sm font-black text-[#e879f9]">
                  <GemIcon className="w-4 h-4" />
                  {save.gems.toLocaleString('en-US')}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setInspectHideUi((v) => !v)}
              className="flex items-center gap-1 rounded-2xl border-[3px] border-[#081229] bg-[#081739]/90 px-3 py-2 text-xs font-black text-white shadow-[0_4px_0_#081229] cursor-pointer"
            >
              {inspectHideUi ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{inspectHideUi ? 'إظهار الواجهة' : 'إخفاء الواجهة'}</span>
            </button>
          </div>
        </div>

        {/* Inspect Info Card & Actions */}
        {!inspectHideUi && (
          <>
            <div className="relative z-20 mt-auto flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3 p-4">
              {/* Details Card */}
              <div className="max-w-sm rounded-3xl border-[3.5px] border-[#081229] bg-[#09183b]/92 p-4 text-white shadow-[0_8px_0_#081229]">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="rounded-full border-2 border-[#081229] px-2.5 py-0.5 text-[11px] font-black text-[#081229]"
                    style={{ backgroundColor: rar.color }}
                  >
                    {rar.label}
                  </span>
                  {inspectOffer.badge && (
                    <span className="rounded-full border-2 border-[#081229] bg-[#ffe047] px-2 py-0.5 text-[11px] font-black text-[#1f1300]">
                      {inspectOffer.badge}
                    </span>
                  )}
                </div>
                <h3 className="sg-title font-display text-2xl sm:text-3xl font-black text-white leading-tight">
                  {inspectOffer.title}
                </h3>
                <p className="mt-1 text-xs font-bold text-[#cbd5e1] leading-relaxed">
                  {inspectOffer.description}
                </p>

                {/* Contents list for bundles */}
                {inspectOffer.rewards.length > 1 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {inspectOffer.rewards.map((rw, idx) => (
                      <span
                        key={idx}
                        className="rounded-xl border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-black text-[#ffe047]"
                      >
                        + {rw.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* Balance Preview Before -> After */}
                {!ownedAll && (
                  <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/15 bg-[#050d21]/75 px-3 py-1.5 text-xs font-black">
                    <span className="text-[#94a3b8]">الرصيد بعد الشراء:</span>
                    <span dir="ltr" className={`tabular-nums ${balanceAfter >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>
                      {balanceBefore.toLocaleString('en-US')} → {balanceAfter.toLocaleString('en-US')}
                    </span>
                  </div>
                )}

                {/* Primary CTA */}
                <div className="mt-3 flex gap-2">
                  {ownedAll ? (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onEquipFromShop(inspectOffer.previewTarget!.cat, inspectOffer.previewTarget!.index);
                        setInspectOffer(null);
                      }}
                      className="sg-btn-green flex flex-1 items-center justify-center gap-2 rounded-2xl py-2.5 text-sm sm:text-base font-black cursor-pointer"
                    >
                      <Check className="w-5 h-5 stroke-[3]" />
                      <span>تجهيز الآن</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuyOffer(inspectOffer)}
                      className="sg-btn-yellow flex flex-1 items-center justify-center gap-2 rounded-2xl py-2.5 text-sm sm:text-base font-black cursor-pointer"
                    >
                      {inspectOffer.priceCurrency === 'coins' ? (
                        <CoinIcon className="w-5 h-5" />
                      ) : (
                        <GemIcon className="w-5 h-5" />
                      )}
                      <span>شراء الآن · {inspectOffer.price}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Pose & Zoom Bar below hero */}
              <div className="flex flex-wrap items-center justify-center gap-2 self-center sm:self-end rounded-2xl border-[3px] border-[#081229] bg-[#09183b]/90 p-1.5 shadow-[0_5px_0_#081229]">
                <button
                  type="button"
                  onClick={() => setInspectPose('idle')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer ${
                    inspectPose === 'idle' ? 'bg-[#38bdf8] text-[#061c2e]' : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  وضعية الوقوف
                </button>
                <button
                  type="button"
                  onClick={() => setInspectPose('dance')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer ${
                    inspectPose === 'dance' ? 'bg-[#f472b6] text-[#280717]' : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  رقصة
                </button>
                <button
                  type="button"
                  aria-label="تقريب"
                  onClick={() => setInspectZoom((z) => Math.min(1.6, z + 0.4))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="إبعاد"
                  onClick={() => setInspectZoom((z) => Math.max(-1.0, z - 0.4))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      data-gp-scope="shop"
      dir="rtl"
      className="shop-arcade-bg fixed inset-0 z-50 flex flex-col overflow-hidden text-white"
    >
      {/* Arcade Header */}
      <header className="shop-header-pad flex items-center justify-between gap-2 border-b-[3px] border-[#081229] bg-[#0a1c45]/95 px-3 py-2.5 sm:px-6 shrink-0 shadow-lg">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-2xl border-[3px] border-[#081229] bg-[#e53935] px-3 py-1.5 text-xs sm:text-sm font-black text-white shadow-[0_4px_0_#081229] hover:brightness-110 active:translate-y-0.5 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 stroke-[3]" />
            <span className="hidden sm:inline">رجوع</span>
          </button>
          <h2 className="sg-title font-display text-2xl sm:text-3xl font-black text-[#ffe047]">
            المتجر
          </h2>
        </div>

        {/* Currency Bar */}
        <div className="flex items-center gap-2 rounded-2xl border-[3px] border-[#081229] bg-[#050f29] px-3 py-1.5 shadow-[0_4px_0_#081229]">
          <span className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#ffe047] tabular-nums">
            <CoinIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            {save.coins.toLocaleString('en-US')}
          </span>
          <span className="h-4 w-0.5 bg-white/20" />
          <span className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#e879f9] tabular-nums">
            <GemIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            {save.gems.toLocaleString('en-US')}
          </span>
        </div>
      </header>

      {/* Main Layout: Left/Top Tabs + Scrollable Offers Grid */}
      <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
        <nav className="flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-y-auto border-b-[3px] sm:border-b-0 sm:border-l-[3px] border-[#081229] bg-[#081636]/90 p-2 sm:w-44 shrink-0">
          {SECTION_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setTab(t.id);
                }}
                className={`flex items-center justify-center sm:justify-start gap-2 rounded-2xl border-[2.5px] border-[#081229] px-3.5 py-2 text-xs sm:text-sm font-black whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-[#ffe047] to-[#f59e0b] text-[#1f0e00] shadow-[0_4px_0_#081229]'
                    : 'bg-[#132c63] text-white/90 hover:bg-[#1b3c82] shadow-[0_3px_0_#081229]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        <main className="arena-scroll flex-1 overflow-y-auto p-3 sm:p-5">
          {/* WHEELS TAB */}
          {tab === 'wheels' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
              {SHOP_WHEELS.map((w) => {
                const isFree = w.costCurrency === 'free';
                const cdMs = (w.cooldownHours ?? 12) * 60 * 60 * 1000;
                const freeReady = !isFree || canClaimCooldown(shopState.freeWheelClaimAt, cdMs, nowMs);
                const freeLeftMs = isFree && !freeReady ? Math.max(0, cdMs - (nowMs - shopState.freeWheelClaimAt)) : 0;
                const isSpinning = spinningWheelId === w.id;
                const deg = wheelAngles[w.id] ?? 0;

                return (
                  <div
                    key={w.id}
                    className={`shop-card-double ${STRIPE_BY_THEME[w.theme]} relative flex flex-col items-center rounded-3xl p-4 text-center`}
                  >
                    {w.badge && (
                      <span className="shop-badge-pop absolute -top-2.5 right-3 rounded-full bg-[#ffe047] px-2.5 py-0.5 text-[11px] font-black text-[#1f0e00]">
                        {w.badge}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`احتمالات ${w.title}`}
                      onClick={() => setOddsWheel(w)}
                      className="absolute top-3 left-3 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#081229] bg-white text-[#081229] shadow hover:scale-105 cursor-pointer"
                    >
                      <Info className="w-4 h-4 stroke-[2.8]" />
                    </button>

                    <h3 className="sg-title font-display text-xl font-black text-white mt-1">{w.title}</h3>
                    <p className="text-[11px] font-extrabold text-white/90 mb-3">{w.subtitle}</p>

                    {/* Animated Conic Wheel */}
                    <div className="relative flex items-center justify-center w-40 h-40 my-1">
                      <div
                        className="w-full h-full rounded-full border-[5px] border-white shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
                        style={{
                          background: buildWheelConicBg(w.slices),
                          transform: `rotate(${deg}deg)`,
                          transition: isSpinning ? 'transform 2.55s cubic-bezier(0.14, 0.85, 0.22, 1)' : 'none',
                        }}
                      />
                      <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-[#ffe047] drop-shadow" />
                      <div className="absolute w-11 h-11 rounded-full border-[3px] border-[#081229] bg-white flex items-center justify-center shadow">
                        <RotateCcw className={`w-5 h-5 text-[#081229] ${isSpinning ? 'animate-spin' : ''}`} />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(spinningWheelId) || (isFree && !freeReady)}
                      onClick={() => handleSpinWheel(w)}
                      className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm sm:text-base font-black cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                        isFree ? 'sg-btn-green' : 'sg-btn-yellow'
                      }`}
                    >
                      {isFree ? (
                        freeReady ? (
                          <span>لف مجاناً!</span>
                        ) : (
                          <>
                            <Clock className="w-4 h-4" />
                            <span className="tabular-nums">{formatCountdownHMS(freeLeftMs)}</span>
                          </>
                        )
                      ) : (
                        <>
                          {w.costCurrency === 'coins' ? <CoinIcon className="w-5 h-5" /> : <GemIcon className="w-5 h-5" />}
                          <span>لف ({w.cost})</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* FREE TAB */}
          {tab === 'free' && (() => {
            const ready = canClaimCooldown(shopState.dailyFreeClaimAt, DAILY_FREE_COOLDOWN_MS, nowMs);
            const leftMs = ready ? 0 : Math.max(0, DAILY_FREE_COOLDOWN_MS - (nowMs - shopState.dailyFreeClaimAt));
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
                <div className="shop-card-double shop-stripe-emerald flex flex-col items-center rounded-3xl p-5 text-center">
                  <span className="shop-badge-pop rounded-full bg-[#ffe047] px-3 py-0.5 text-xs font-black text-[#1f0e00] mb-2">
                    هدية يومية
                  </span>
                  <Gift className="w-24 h-24 text-white drop-shadow-[0_10px_18px_rgba(0,0,0,0.4)] my-2" />
                  <h3 className="sg-title font-display text-2xl font-black text-white">صندوق اليوم المجاني</h3>
                  <p className="text-sm font-black text-white/95 mt-1">150 عملة ذهبية + 2 جواهر</p>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={handleClaimDailyFree}
                    className="sg-btn-yellow mt-4 w-full max-w-xs rounded-2xl py-2.5 text-base font-black cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
                  >
                    {ready ? 'استلم مجاناً!' : `متاح بعد ${formatCountdownHMS(leftMs)}`}
                  </button>
                </div>

                <div className="shop-card-double shop-stripe-cyan flex flex-col items-center rounded-3xl p-5 text-center">
                  <span className="shop-badge-pop rounded-full bg-white px-3 py-0.5 text-xs font-black text-[#081229] mb-2">
                    عجلة مجانية
                  </span>
                  <Sparkles className="w-24 h-24 text-[#ffe047] drop-shadow-[0_10px_18px_rgba(0,0,0,0.4)] my-2" />
                  <h3 className="sg-title font-display text-2xl font-black text-white">العجلة المحظوظة</h3>
                  <p className="text-sm font-black text-white/95 mt-1">فرصة مجانية كل 12 ساعة للفوز بالعملات والجواهر!</p>
                  <button
                    type="button"
                    onClick={() => setTab('wheels')}
                    className="sg-btn-yellow mt-4 w-full max-w-xs rounded-2xl py-2.5 text-base font-black cursor-pointer"
                  >
                    افتح العجلات
                  </button>
                </div>
              </div>
            );
          })()}

          {/* OFFERS / BUNDLES / GEMS / EXTRAS TABS */}
          {tab !== 'wheels' && tab !== 'free' && (
            <div
              className={`grid gap-4 max-w-6xl mx-auto ${
                tab === 'offers' ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {filteredOffers.map((offer) => {
                const remMs = getOfferRemainingMs(offer, shopState.cycleEpochMs, nowMs);
                const fullyOwned = isOfferFullyOwned(offer, save.own);
                const isInspectable = Boolean(offer.previewTarget);

                return (
                  <div
                    key={offer.id}
                    onClick={() => {
                      if (isInspectable) openInspect(offer);
                    }}
                    className={`shop-card-double ${STRIPE_BY_THEME[offer.theme]} relative flex flex-col rounded-3xl p-4 text-center transition-transform hover:scale-[1.02] ${
                      isInspectable ? 'cursor-pointer' : ''
                    }`}
                  >
                    {/* Badges */}
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="shop-badge-pop rounded-full bg-[#081229]/85 px-2.5 py-0.5 text-[10px] font-black text-[#80e5ff] flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {formatCountdownHMS(remMs)}
                      </span>
                      <div className="flex items-center gap-1">
                        {offer.discountPct && (
                          <span className="shop-badge-pop rounded-full bg-[#ef4444] px-2 py-0.5 text-[10px] font-black text-white">
                            -{offer.discountPct}%
                          </span>
                        )}
                        {offer.badge && offer.badge !== `-${offer.discountPct}%` && (
                          <span className="shop-badge-pop rounded-full bg-[#ffe047] px-2 py-0.5 text-[10px] font-black text-[#1f0e00]">
                            {offer.badge}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Preview Thumbnail */}
                    <div className="flex items-center justify-center h-32 my-1">
                      {renderOfferThumb(offer)}
                    </div>

                    <h3 className="sg-title font-display text-xl font-black text-white leading-tight">
                      {offer.title}
                    </h3>
                    <p className="text-[11px] font-extrabold text-white/90 mt-0.5">
                      {offer.subtitle}
                    </p>

                    {offer.rewards.length > 1 && (
                      <div className="mt-2 flex flex-wrap justify-center gap-1">
                        {offer.rewards.map((rw, idx) => (
                          <span key={idx} className="rounded-lg bg-[#081229]/45 px-2 py-0.5 text-[10px] font-black text-[#ffe047]">
                            + {rw.label}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                      {isInspectable && (
                        <button
                          type="button"
                          onClick={() => openInspect(offer)}
                          className="rounded-2xl border-2 border-[#081229] bg-white/90 px-3 py-2 text-xs font-black text-[#081229] shadow-[0_3px_0_#081229] hover:bg-white cursor-pointer"
                        >
                          معاينة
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
                          className="sg-btn-green flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2 text-xs sm:text-sm font-black cursor-pointer"
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>مملوك</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBuyOffer(offer)}
                          className="sg-btn-yellow flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2 text-xs sm:text-sm font-black cursor-pointer"
                        >
                          {offer.priceCurrency === 'coins' ? (
                            <CoinIcon className="w-4 h-4" />
                          ) : (
                            <GemIcon className="w-4 h-4" />
                          )}
                          <span>{offer.price}</span>
                          {offer.originalPrice && (
                            <span className="text-[10px] line-through opacity-65">{offer.originalPrice}</span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Odds Breakdown Modal (i) */}
      {oddsWheel && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setOddsWheel(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border-[3.5px] border-[#081229] bg-[#0e2252] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h4 className="sg-title font-display text-xl font-black text-[#ffe047]">
                احتمالات {oddsWheel.title}
              </h4>
              <button
                type="button"
                onClick={() => setOddsWheel(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ef4444] text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {getWheelOddsPct(oddsWheel).map(({ slice, pct }) => (
                <div
                  key={slice.id}
                  className="flex items-center justify-between rounded-xl border border-white/15 bg-[#081430] px-3 py-2 text-xs font-black"
                >
                  <span className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full border border-white" style={{ backgroundColor: slice.color }} />
                    <span>{slice.label}</span>
                  </span>
                  <span className="text-[#ffe047] tabular-nums">{pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Reward Claimed Celebration Popup */}
      {wonPopup && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setWonPopup(null)}
        >
          <div
            className="shop-card-double shop-stripe-gold w-full max-w-xs rounded-3xl p-5 text-center text-[#1f0e00]"
            onClick={(e) => e.stopPropagation()}
          >
            <Sparkles className="w-12 h-12 mx-auto text-white drop-shadow mb-2" />
            <h4 className="font-display text-2xl font-black">{wonPopup.title}</h4>
            <div className="my-3 space-y-1.5">
              {wonPopup.items.map((txt, idx) => (
                <div key={idx} className="rounded-xl border-2 border-[#081229] bg-white px-3 py-1.5 text-sm font-black text-[#081229]">
                  {txt}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setWonPopup(null)}
              className="sg-btn-green w-full rounded-2xl py-2.5 text-base font-black cursor-pointer"
            >
              رائع!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
