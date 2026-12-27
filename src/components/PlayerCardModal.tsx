import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Award,
  BarChart3,
  Clock,
  Crosshair,
  Eye,
  Heart,
  History,
  Package,
  Save,
  Settings,
  Shield,
  Swords,
  ThumbsUp,
  Trophy,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { fetchPlayerLikesCount, hasLikedPlayer, togglePlayerLike } from '../firebase/social';
import { subscribeAnyGlbHatReady } from '../game/glbHatAdapter';
import { subscribeAnyGlbSkinReady } from '../game/glbRigAdapter';
import { buildBean, animateBean } from '../game/meshes';
import {
  getLevelInfo,
  HATS,
  KARTS,
  SKINS,
  WEAPON_SKINS,
  type PlayerSaveData,
} from '../game/rules';
import { getSkinAvatar, invalidateAllThumbnails } from '../game/thumbnails';
import { CoinIcon, GemIcon } from './GameIcons';
import { type InspectedPlayerTarget } from './LeaderboardModal';

export interface ProfileUIData {
  displayName?: string;
  level?: number;
  wins?: number;
  matches?: number;
  eliminations?: number;
  likes?: number;
}

interface PlayerCardModalProps {
  open: boolean;
  save: PlayerSaveData;
  myUid?: string;
  inspectedPlayer?: InspectedPlayerTarget | null;
  isFriend?: boolean;
  onUpdateName: (displayName: string) => void;
  onSendFriendRequest?: (target: InspectedPlayerTarget) => void;
  onInvitePlayer?: (target: InspectedPlayerTarget) => void;
  onOpenSettings?: () => void;
  onClose: () => void;
}

type ProfileTab = 'profile' | 'overview' | 'history' | 'achievements' | 'collectibles' | 'favorites';

const PROFILE_TABS: Array<{ id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'profile', label: 'الملف الشخصي', icon: UserIcon },
  { id: 'overview', label: 'نظرة عامة', icon: Eye },
  { id: 'history', label: 'سجل المباريات', icon: History },
  { id: 'achievements', label: 'الإنجازات', icon: Award },
  { id: 'collectibles', label: 'المقتنيات', icon: Package },
  { id: 'favorites', label: 'المفضلة', icon: Heart },
];

function computeStablePlayerId(name: string, xp: number): string {
  let hash = 2166136261;
  const seed = `${name}#${Math.floor(xp / 10)}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = (hash >>> 0) % 90000000 + 10000000;
  return String(num);
}

export const PlayerCardModal: React.FC<PlayerCardModalProps> = ({
  open,
  save,
  myUid,
  inspectedPlayer,
  isFriend = false,
  onUpdateName,
  onSendFriendRequest,
  onInvitePlayer,
  onOpenSettings,
  onClose,
}) => {
  const isOther = Boolean(inspectedPlayer && myUid && inspectedPlayer.uid !== myUid);
  const viewSk = isOther && inspectedPlayer ? inspectedPlayer.sk : save.sk;
  const viewHat = isOther && inspectedPlayer ? inspectedPlayer.hat : save.hat;
  const viewUid = isOther && inspectedPlayer ? inspectedPlayer.uid : myUid || '';

  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(save.displayName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [overrideData, setOverrideData] = useState<ProfileUIData | null>(null);
  const [likesCount, setLikesCount] = useState<number>(0);
  const [likedByMe, setLikedByMe] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ active: false, lastX: 0, yaw: 0 });

  useEffect(() => {
    setNameInput(save.displayName);
  }, [save.displayName, open]);

  useEffect(() => {
    if (!open) return;
    dragRef.current.yaw = 0;
    setEditingName(false);
    setActiveTab('profile');
  }, [open, viewUid]);

  useEffect(() => {
    if (!open || !viewUid) {
      setLikesCount(0);
      setLikedByMe(false);
      return;
    }
    let cancelled = false;
    void Promise.all([
      fetchPlayerLikesCount(viewUid),
      isOther && myUid ? hasLikedPlayer(viewUid, myUid) : Promise.resolve(false),
    ]).then(([cnt, liked]) => {
      if (cancelled) return;
      setLikesCount(cnt);
      setLikedByMe(liked);
    });
    return () => {
      cancelled = true;
    };
  }, [open, viewUid, isOther, myUid]);

  // Expose helper `updateProfileUI(data)` on window for live script/debug updates
  useEffect(() => {
    if (!open) return;
    const w = window as unknown as { updateProfileUI?: (data: ProfileUIData) => void };
    w.updateProfileUI = (data: ProfileUIData) => {
      setOverrideData((prev) => ({ ...(prev ?? {}), ...data }));
    };
    return () => {
      delete w.updateProfileUI;
      setOverrideData(null);
    };
  }, [open]);

  // Live 3D Character Viewport inside Center Column (single WebGLRenderer cleanly disposed)
  useEffect(() => {
    if (!open || !stageRef.current) return;
    const host = stageRef.current;
    const w = Math.max(180, host.clientWidth || 340);
    const h = Math.max(240, host.clientHeight || 420);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(0, 1.55, 5.2);
    camera.lookAt(0, 1.08, 0);

    // Balanced arena lighting
    scene.add(new THREE.HemisphereLight(0xa5d8ff, 0x1e1b4b, 1.15));
    const key = new THREE.DirectionalLight(0xfff1dc, 1.35);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-4, 3, -4);
    scene.add(rim);
    const warmRim = new THREE.PointLight(0xfbbf24, 1.4, 8);
    warmRim.position.set(2.2, 2.2, -1.8);
    scene.add(warmRim);

    // Glowing dark metallic podium base
    const padBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.36, 0.18, 42),
      new THREE.MeshStandardMaterial({ color: 0x162038, metalness: 0.78, roughness: 0.34 })
    );
    padBase.position.y = -0.09;
    const padTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.1, 0.04, 42),
      new THREE.MeshStandardMaterial({ color: 0x0d1527, metalness: 0.6, roughness: 0.36 })
    );
    padTop.position.y = 0.01;
    const ringGold = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.032, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    ringGold.rotation.x = Math.PI / 2;
    ringGold.position.y = 0.02;
    const ringCyan = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.024, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ringCyan.rotation.x = Math.PI / 2;
    ringCyan.position.y = -0.05;
    scene.add(padBase, padTop, ringGold, ringCyan);

    const hero = buildBean(SKINS[viewSk] ?? SKINS[0], viewHat, viewSk, {
      guardMaskShape: save.guardMaskShape,
    });
    hero.scale.setScalar(1.38);
    hero.position.set(0, 0.03, 0);
    scene.add(hero);

    const onResize = () => {
      if (!host) return;
      const nw = Math.max(180, host.clientWidth || 340);
      const nh = Math.max(240, host.clientHeight || 420);
      renderer.setSize(nw, nh, false);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    let raf = 0;
    const startMs = performance.now();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = (performance.now() - startMs) / 1000;
      hero.rotation.y = dragRef.current.yaw;
      if (hero.userData?.aL) {
        animateBean(hero, 0.06, false, t);
      }
      try {
        if (!renderer.getContext().isContextLost()) {
          renderer.render(scene, camera);
        }
      } catch {
        // Ignore transient context loss
      }
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !m.geometry.userData?.shared) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (!mat.userData?.shared) mat.dispose();
          });
        }
      });
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch {
        // Ignore already-lost context
      }
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [open, viewSk, viewHat, save.guardMaskShape]);

  const [glbRev, setGlbRev] = useState(0);
  useEffect(() => {
    if (!open) return;
    const bump = () => {
      invalidateAllThumbnails();
      setGlbRev((r) => r + 1);
    };
    const u1 = subscribeAnyGlbSkinReady(bump);
    const u2 = subscribeAnyGlbHatReady(bump);
    return () => {
      u1();
      u2();
    };
  }, [open]);

  const avatarUrl = useMemo(() => {
    if (!open) return null;
    return getSkinAvatar(viewSk, { guardMaskShape: save.guardMaskShape, hat: viewHat });
  }, [open, viewSk, viewHat, save.guardMaskShape, glbRev]);

  if (!open) return null;

  const viewXp = isOther && inspectedPlayer ? inspectedPlayer.xp : save.xp;
  const { level: calcLevel, progressPct } = getLevelInfo(viewXp);
  const displayName =
    overrideData?.displayName ?? (isOther && inspectedPlayer ? inspectedPlayer.displayName : save.displayName);
  const level = overrideData?.level ?? calcLevel;
  const matches = overrideData?.matches ?? (isOther ? Math.max(inspectedPlayer?.wins ?? 0, 0) : save.st.play);
  const wins = overrideData?.wins ?? (isOther ? inspectedPlayer?.wins ?? 0 : save.st.win);
  const eliminations = overrideData?.eliminations ?? (isOther ? inspectedPlayer?.kills ?? 0 : save.st.kill);
  const goals = isOther ? inspectedPlayer?.goals ?? 0 : save.st.goal;
  const winRate = matches > 0 ? Math.min(100, Math.round((wins / matches) * 100)) : 0;
  const likes = overrideData?.likes ?? likesCount;
  const playerId = computeStablePlayerId(displayName, viewXp);

  const handleToggleLike = async () => {
    if (!isOther || !myUid || !inspectedPlayer || likeBusy) return;
    setLikeBusy(true);
    try {
      const nextLiked = await togglePlayerLike(inspectedPlayer.uid, myUid, likedByMe);
      setLikedByMe(nextLiked);
      setLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));
    } finally {
      setLikeBusy(false);
    }
  };

  const commitName = () => {
    const clean = nameInput.trim().slice(0, 40) || 'بطل الساحة';
    onUpdateName(clean);
    setEditingName(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  // Performance bar chart values derived dynamically from player stats
  const perfBars = [
    Math.min(100, 18 + (matches % 4) * 14 + Math.min(30, wins * 2)),
    Math.min(100, 26 + (save.st.goal % 5) * 12),
    Math.min(100, 22 + (eliminations % 6) * 11),
    Math.min(100, 32 + winRate * 0.6),
    Math.min(100, 28 + Math.min(72, save.lg.s * 12)),
    Math.min(100, 34 + Math.min(60, Math.floor(save.st.rcoin / 10) * 6)),
    Math.min(100, 42 + winRate * 0.55),
    Math.min(100, 48 + Math.min(52, level * 2)),
  ];

  const ownedSk = save.own.filter((k) => k.startsWith('sk')).length;
  const ownedHat = save.own.filter((k) => k.startsWith('hat')).length;
  const ownedKt = save.own.filter((k) => k.startsWith('kt')).length;
  const ownedWp = save.own.filter((k) => k.startsWith('wp')).length;
  const totalOwned = save.own.length;

  const achievements = [
    { label: 'أول انتصار', done: wins >= 1, progress: `${Math.min(1, wins)}/1` },
    { label: 'هداف الساحة', done: save.st.goal >= 10, progress: `${Math.min(10, save.st.goal)}/10` },
    { label: 'قناص محترف', done: eliminations >= 25, progress: `${Math.min(25, eliminations)}/25` },
    { label: 'متسابق السرعة', done: save.st.rcoin >= 50, progress: `${Math.min(50, save.st.rcoin)}/50` },
    { label: 'جامع الأزياء', done: ownedSk >= 6, progress: `${Math.min(6, ownedSk)}/6` },
    { label: 'بطل متواصل', done: save.lg.s >= 7, progress: `${Math.min(7, save.lg.s)}/7` },
  ];

  return (
    <div
      data-gp-scope="profile"
      className="fixed inset-0 z-50 flex flex-col pointer-events-auto overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(45, 52, 118, 0.52) 0%, rgba(10, 14, 30, 0.96) 72%), linear-gradient(180deg, #0b1026 0%, #060916 100%)',
      }}
    >
      {/* Top Bar */}
      <div dir="ltr" className="safe-header flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3 border-b border-white/10 shrink-0">
        {/* Left: Settings + Player Banner */}
        <div className="flex items-center gap-2 min-w-0">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="lg-glass-btn flex h-9 w-9 items-center justify-center rounded-xl text-slate-200 hover:text-white cursor-pointer shrink-0"
              aria-label="الإعدادات"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
          <div className="lg-glass flex items-center gap-2 rounded-xl pl-1.5 pr-2.5 py-1 min-w-0">
            <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg overflow-hidden border border-amber-300/50 bg-slate-900 shrink-0">
              {avatarUrl && <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover object-top" />}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-extrabold text-white truncate max-w-[100px] sm:max-w-[140px]">
                {displayName}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9px] text-slate-400 font-bold">XP</span>
                <div className="h-1 w-12 sm:w-16 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500" style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            </div>
            <span className="rounded-md bg-amber-400/25 border border-amber-300/45 px-1.5 py-0.5 text-[10px] font-black text-amber-200 tabular-nums shrink-0">
              LV.{level}
            </span>
          </div>
        </div>

        {/* Right: Currencies + Title + Close X */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 lg-glass rounded-xl px-2.5 py-1.5">
            <GemIcon className="w-4 h-4" />
            <span className="text-xs font-black tabular-nums text-fuchsia-200">{save.gems.toLocaleString('en-US')}</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 lg-glass rounded-xl px-2.5 py-1.5">
            <CoinIcon className="w-4 h-4" />
            <span className="text-xs font-black tabular-nums text-amber-200">{save.coins.toLocaleString('en-US')}</span>
          </div>
          <div className="hidden md:flex items-center gap-2 border-l border-white/15 pl-3 ml-1">
            <h2 className="font-display text-base sm:text-lg font-black text-white">الملف الشخصي</h2>
          </div>
          <button
            type="button"
            data-gp-back="true"
            onClick={onClose}
            className="lg-glass-btn flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-slate-200 hover:text-white hover:border-rose-400/50 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Main 3-Column Layout (RTL order matching reference: Left Sidebar | Center 3D | Right Dark Glass Card) */}
      <div
        dir="ltr"
        className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[175px_1fr_320px] lg:grid-cols-[195px_1fr_360px] gap-2 sm:gap-4 p-2.5 sm:p-4 overflow-hidden"
      >
        {/* Left Sidebar Tabs */}
        <aside
          dir="rtl"
          className="lg-glass flex md:flex-col gap-1 p-1.5 sm:p-2 rounded-2xl overflow-x-auto md:overflow-y-auto arena-scroll shrink-0"
        >
          {PROFILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-gp-nav="true"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 sm:py-2.5 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-gradient-to-l from-amber-300 via-amber-400 to-orange-500 text-[#1b1100] shadow-[0_6px_18px_rgba(245,158,11,0.34)]'
                    : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1b1100]' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Center Live 3D Chibi Podium */}
        <div
          className="hidden md:flex relative flex-col items-center justify-center min-h-0 rounded-2xl overflow-hidden select-none cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            dragRef.current.active = true;
            dragRef.current.lastX = e.clientX;
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            dragRef.current.yaw += (e.clientX - dragRef.current.lastX) * 0.012;
            dragRef.current.lastX = e.clientX;
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerLeave={() => {
            dragRef.current.active = false;
          }}
        >
          {/* Soft volumetric spotlight glow behind podium */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 62%, rgba(251,191,36,0.16) 0%, rgba(56,189,248,0.12) 32%, transparent 66%)',
            }}
          />
          <div ref={stageRef} className="relative z-10 w-full h-full min-h-[260px]" />
          <div className="absolute bottom-3 flex items-center gap-2 z-20">
            <div className="pointer-events-none rounded-full bg-black/45 border border-white/10 px-3 py-1 text-[10px] font-bold text-slate-300">
              اسحب للتدوير 360°
            </div>
            <button
              type="button"
              onClick={() => {
                dragRef.current.yaw = 0;
              }}
              className="rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1 text-[10px] font-bold text-amber-200 cursor-pointer"
            >
              إعادة العرض
            </button>
          </div>
        </div>

        {/* Right Dark Glass Profile Card */}
        <section
          dir="rtl"
          className="lg-glass-strong flex flex-col gap-3 p-3 sm:p-4 rounded-2xl overflow-y-auto arena-scroll min-h-0 border-amber-300/20"
        >
          {/* Golden Top Banner */}
          <div
            className="relative rounded-xl border border-amber-300/55 p-3 overflow-hidden shrink-0"
            style={{
              background:
                'linear-gradient(125deg, #252018 0%, #5e4416 42%, #b5841d 76%, #614412 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,243,196,0.45), 0 8px 22px rgba(0,0,0,0.4)',
            }}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl overflow-hidden border-2 border-amber-200/80 bg-slate-950 shrink-0 shadow-lg">
                  {avatarUrl && (
                    <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover object-top" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base sm:text-lg font-black text-white truncate">
                    {displayName}
                  </div>
                  <div className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-black/45 border border-amber-300/45 px-2 py-0.5 text-[10px] font-black text-amber-200 tabular-nums">
                    مستوى {level}
                  </div>
                  <div className="mt-1 text-[10px] font-bold text-amber-100/80 tabular-nums">
                    ID: {playerId}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                {!isOther && (
                  <button
                    type="button"
                    onClick={() => setEditingName((v) => !v)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/35 border border-white/15 text-amber-100 hover:bg-black/55 cursor-pointer"
                    aria-label="تعديل الاسم"
                    title="تعديل الاسم"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={!isOther || !myUid || likeBusy}
                  onClick={() => void handleToggleLike()}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-black tabular-nums transition-colors ${
                    likedByMe
                      ? 'bg-amber-400 text-[#1b1100] border-amber-200 cursor-pointer'
                      : isOther && myUid
                        ? 'bg-black/45 border-amber-300/45 text-white hover:bg-amber-400/25 cursor-pointer'
                        : 'bg-black/45 border-white/15 text-white cursor-default'
                  }`}
                  title={isOther ? (likedByMe ? 'إلغاء الإعجاب' : 'أعجبني') : 'إعجابات اللاعبين'}
                >
                  <ThumbsUp className={`w-3 h-3 ${likedByMe ? 'text-[#1b1100]' : 'text-amber-300'}`} />
                  <span>{likes.toLocaleString('en-US')}</span>
                </button>
              </div>
            </div>

            {isOther && inspectedPlayer && (
              <div className="mt-2.5 flex items-center gap-2 pt-2 border-t border-white/15">
                {!isFriend && onSendFriendRequest && (
                  <button
                    type="button"
                    onClick={() => onSendFriendRequest(inspectedPlayer)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-400 py-1.5 text-[11px] font-black text-[#06182c] hover:brightness-110 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>طلب صداقة</span>
                  </button>
                )}
                {onInvitePlayer && (
                  <button
                    type="button"
                    onClick={() => onInvitePlayer(inspectedPlayer)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-400 py-1.5 text-[11px] font-black text-[#1b1100] hover:brightness-110 cursor-pointer"
                  >
                    <span>دعوة للفريق</span>
                  </button>
                )}
              </div>
            )}

            {!isOther && editingName && (
              <div className="mt-2.5 flex items-center gap-1.5 pt-2 border-t border-white/15">
                <input
                  type="text"
                  maxLength={40}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg bg-black/55 border border-amber-300/45 px-2.5 py-1 text-xs font-bold text-white focus:outline-none"
                  placeholder="اكتب اسمك..."
                />
                <button
                  type="button"
                  onClick={commitName}
                  className="flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-[#1b1100] cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savedNotice ? 'تم' : 'حفظ'}</span>
                </button>
              </div>
            )}
          </div>

          {activeTab === 'profile' || activeTab === 'overview' ? (
            <>
              {/* Rank Badges Row: Golden Cup & Purple Shield */}
              <div className="grid grid-cols-2 gap-2.5 shrink-0">
                <div className="flex flex-col items-center justify-center rounded-xl border border-amber-400/25 bg-gradient-to-b from-amber-500/12 to-black/30 py-3 px-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/20 border border-amber-300/50 shadow-[0_0_22px_rgba(251,191,36,0.38)]">
                    <Trophy className="w-6 h-6 text-amber-300" />
                  </div>
                  <span className="mt-2 text-[11px] font-extrabold text-amber-200">الكأس الذهبي</span>
                  <span className="text-[10px] font-bold text-slate-400 tabular-nums">{wins} انتصار</span>
                </div>

                <div className="flex flex-col items-center justify-center rounded-xl border border-purple-400/25 bg-gradient-to-b from-purple-500/14 to-black/30 py-3 px-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-400/20 border border-purple-300/50 shadow-[0_0_22px_rgba(168,85,247,0.38)]">
                    <Shield className="w-6 h-6 text-purple-300" />
                  </div>
                  <span className="mt-2 text-[11px] font-extrabold text-purple-200">الدرع البنفسجي</span>
                  <span className="text-[10px] font-bold text-slate-400 tabular-nums">المستوى {level}</span>
                </div>
              </div>

              {/* 4 Compact Stat Cards */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-center">
                  <Swords className="w-3.5 h-3.5 mx-auto text-sky-300 mb-1" />
                  <div className="text-[9px] text-slate-400 font-bold">المباريات</div>
                  <div className="font-display text-sm font-black text-white tabular-nums">{matches}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-center">
                  <Trophy className="w-3.5 h-3.5 mx-auto text-amber-300 mb-1" />
                  <div className="text-[9px] text-slate-400 font-bold">الانتصارات</div>
                  <div className="font-display text-sm font-black text-amber-200 tabular-nums">{wins}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-center">
                  <Crosshair className="w-3.5 h-3.5 mx-auto text-rose-400 mb-1" />
                  <div className="text-[9px] text-slate-400 font-bold">التصفيات</div>
                  <div className="font-display text-sm font-black text-white tabular-nums">{eliminations}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-center">
                  <Clock className="w-3.5 h-3.5 mx-auto text-emerald-300 mb-1" />
                  <div className="text-[9px] text-slate-400 font-bold">النسبة</div>
                  <div className="font-display text-sm font-black text-emerald-300 tabular-nums">{winRate}%</div>
                </div>
              </div>

              {/* Mini Performance Bar Chart */}
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 mt-auto shrink-0">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="text-xs font-extrabold text-white">سجل الأداء</div>
                    <div className="text-[10px] text-slate-400">إحصائيات الموسم</div>
                  </div>
                  <BarChart3 className="w-4 h-4 text-amber-300" />
                </div>
                <div className="flex items-end gap-1.5 h-12">
                  {perfBars.map((val, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-sm transition-all duration-300"
                      style={{
                        height: `${Math.max(14, val)}%`,
                        background:
                          i >= perfBars.length - 2
                            ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)'
                            : 'linear-gradient(180deg, #94a3b8 0%, #334155 100%)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : activeTab === 'history' ? (
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-amber-200 mb-2">ملخص آخر المواسم</div>
              {[
                { label: 'إجمالي الأهداف المسجلة', val: goals },
                { label: 'إجمالي عملات السباق', val: isOther ? 0 : save.st.rcoin },
                { label: 'أيام الدخول المتتالية', val: isOther ? 1 : save.lg.s },
                { label: 'نسبة الفوز العامة', val: `${winRate}%` },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs">
                  <span className="text-slate-300 font-bold">{row.label}</span>
                  <span className="font-black text-white tabular-nums">{row.val}</span>
                </div>
              ))}
            </div>
          ) : activeTab === 'achievements' ? (
            <div className="space-y-2">
              {achievements.map((a) => (
                <div
                  key={a.label}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs ${
                    a.done
                      ? 'border-amber-300/45 bg-amber-400/12 text-amber-100'
                      : 'border-white/10 bg-white/[0.03] text-slate-300'
                  }`}
                >
                  <span className="font-extrabold">{a.label}</span>
                  <span className="font-black tabular-nums">{a.progress}</span>
                </div>
              ))}
            </div>
          ) : activeTab === 'collectibles' ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-center">
                <div className="text-[10px] text-slate-400 font-bold">الشخصيات</div>
                <div className="font-display text-lg font-black text-white tabular-nums">
                  {ownedSk}/{SKINS.length}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-center">
                <div className="text-[10px] text-slate-400 font-bold">القبعات</div>
                <div className="font-display text-lg font-black text-white tabular-nums">
                  {ownedHat}/{HATS.length}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-center">
                <div className="text-[10px] text-slate-400 font-bold">الأسلحة</div>
                <div className="font-display text-lg font-black text-white tabular-nums">
                  {ownedWp}/{WEAPON_SKINS.length}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-center">
                <div className="text-[10px] text-slate-400 font-bold">السيارات</div>
                <div className="font-display text-lg font-black text-white tabular-nums">
                  {ownedKt}/{KARTS.length}
                </div>
              </div>
              <div className="col-span-2 rounded-xl border border-amber-300/30 bg-amber-500/10 p-2.5 text-center text-xs font-extrabold text-amber-200 tabular-nums">
                إجمالي المقتنيات: {totalOwned}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] text-slate-400 font-bold">السكن الحالي</div>
                <div className="text-sm font-black text-white mt-0.5">{SKINS[save.sk]?.n ?? 'البطل'}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] text-slate-400 font-bold">السيارة المفضلة</div>
                <div className="text-sm font-black text-white mt-0.5">{KARTS[save.kt]?.n ?? 'السيارة الأساسية'}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] text-slate-400 font-bold">السلاح المفضل</div>
                <div className="text-sm font-black text-white mt-0.5">{WEAPON_SKINS[save.wp]?.n ?? 'القياسي'}</div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
