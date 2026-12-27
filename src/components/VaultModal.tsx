import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, ChevronLeft, Circle, Music, Square, Triangle } from 'lucide-react';
import {
  KARTS,
  RARITY,
  SHOP_TABS,
  WEAPON_SKINS,
  type GuardMaskShape,
  type PlayerSaveData,
  type RarityId,
  type ShopCategory,
} from '../game/rules';
import { getCachedThumbnail, prefetchCategoryThumbnails } from '../game/thumbnails';
import {
  getCatalogOverride,
  isItemHiddenByOverride,
  resolveItemDisplayName,
  resolveItemEffectivePricing,
  subscribeCatalogOverrides,
} from '../game/catalogOverrides';
import { CoinIcon, CosmeticCardArt, GemIcon } from './GameIcons';

export interface ShowcaseControlDelta {
  dYaw?: number;
  dPitch?: number;
  dPanX?: number;
  dPanY?: number;
  dZoom?: number;
}

interface VaultModalProps {
  open: boolean;
  isShopMode: boolean;
  activeCat: ShopCategory;
  save: PlayerSaveData;
  onChangeCat: (cat: ShopCategory) => void;
  onSelectItem: (cat: ShopCategory, index: number) => void;
  onPreviewItem: (cat: ShopCategory, index: number) => void;
  onChangeGuardShape: (shape: GuardMaskShape) => void;
  onControlShowcase: (delta: ShowcaseControlDelta) => void;
  onConvertGem: () => void;
  onClose: () => void;
}

const RARITY_FILTERS: Array<{ id: 'all' | RarityId; label: string; activeCls: string; idleCls: string }> = [
  {
    id: 'all',
    label: 'الكل',
    activeCls: 'bg-white/20 text-white border-white/55',
    idleCls: 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10',
  },
  {
    id: 'common',
    label: 'شائع',
    activeCls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/65',
    idleCls: 'bg-white/5 text-emerald-300/80 border-white/10 hover:bg-emerald-500/12',
  },
  {
    id: 'rare',
    label: 'نادر',
    activeCls: 'bg-sky-500/25 text-sky-200 border-sky-400/65',
    idleCls: 'bg-white/5 text-sky-300/80 border-white/10 hover:bg-sky-500/12',
  },
  {
    id: 'epic',
    label: 'ملحمي',
    activeCls: 'bg-purple-500/25 text-purple-200 border-purple-400/65',
    idleCls: 'bg-white/5 text-purple-300/80 border-white/10 hover:bg-purple-500/12',
  },
  {
    id: 'legend',
    label: 'أسطوري',
    activeCls: 'bg-amber-500/25 text-amber-200 border-amber-400/70',
    idleCls: 'bg-white/5 text-amber-300/80 border-white/10 hover:bg-amber-500/12',
  },
  {
    id: 'mythic',
    label: 'خرافي',
    activeCls: 'bg-cyan-400/25 text-cyan-100 border-cyan-300/70',
    idleCls: 'bg-white/5 text-cyan-200/80 border-white/10 hover:bg-cyan-400/12',
  },
];

const RARITY_BADGE_CLS: Record<RarityId, string> = {
  common: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  rare: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  epic: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  legend: 'bg-amber-500/20 text-amber-300 border-amber-400/45',
  mythic: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/45',
};

const CAT_ICONS: Record<ShopCategory, number> = {
  sk: 0x38bdf8,
  hat: 0xfbbf24,
  em: 0xf472b6,
  tr: 0x22d3ee,
  kt: 0xfb923c,
  wp: 0xa78bfa,
};

export const VaultModal: React.FC<VaultModalProps> = ({
  open,
  isShopMode,
  activeCat,
  save,
  onChangeCat,
  onSelectItem,
  onPreviewItem,
  onChangeGuardShape,
  onControlShowcase,
  onConvertGem,
  onClose,
}) => {
  const [rarityFilter, setRarityFilter] = useState<'all' | RarityId>('all');
  const [focusedIdx, setFocusedIdx] = useState<number>(save[activeCat] ?? 0);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [overrideTick, setOverrideTick] = useState(0);
  const dragRef = useRef<{ active: boolean; button: number; lastX: number; lastY: number }>({
    active: false,
    button: 0,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => subscribeCatalogOverrides(() => setOverrideTick((v) => v + 1)), []);

  useEffect(() => {
    setFocusedIdx(save[activeCat] ?? 0);
  }, [activeCat, open, save]);

  const guardShape = save.guardMaskShape ?? 'triangle';

  useEffect(() => {
    if (!open) return;
    const tab = SHOP_TABS.find((t) => t.cat === activeCat);
    if (tab) {
      const seed: Record<string, string> = {};
      tab.items.forEach((_, idx) => {
        const cached = getCachedThumbnail(activeCat, idx, { guardMaskShape: guardShape });
        if (cached) seed[`${activeCat}${idx}`] = cached;
      });
      if (Object.keys(seed).length > 0) {
        setThumbs((prev) => ({ ...prev, ...seed }));
      }
    }
    return prefetchCategoryThumbnails(
      activeCat,
      (updates) => {
        setThumbs((prev) => ({ ...prev, ...updates }));
      },
      { guardMaskShape: guardShape }
    );
  }, [open, activeCat, guardShape]);

  if (!open) return null;

  void overrideTick;
  const activeTab = SHOP_TABS.find((t) => t.cat === activeCat) || SHOP_TABS[0];
  const focusedItem = activeTab.items[focusedIdx] ?? activeTab.items[0];
  const focusedOv = getCatalogOverride(activeTab.cat, focusedIdx);
  const focusedName = resolveItemDisplayName(activeTab.cat, focusedIdx, focusedItem.n);
  const focusedKey = `${activeTab.cat}${focusedIdx}`;
  const focusedOwned = save.own.includes(focusedKey);
  const focusedEquipped = save[activeTab.cat] === focusedIdx;
  const focusedRarityId: RarityId = focusedOv?.rarity ?? focusedItem.r;
  const focusedRarity = RARITY[focusedRarityId];
  const focusedPricing = resolveItemEffectivePricing(
    activeTab.cat,
    focusedIdx,
    focusedItem.p,
    focusedItem.gemPrice
  );
  const focusedUsesGems = focusedPricing.currency === 'gems';
  const focusedCanAfford =
    focusedPricing.currency === 'free'
      ? true
      : focusedUsesGems
        ? save.gems >= focusedPricing.price
        : save.coins >= focusedPricing.price;

  const visibleEntries = activeTab.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item, idx }) => {
      if (isItemHiddenByOverride(activeTab.cat, idx)) return false;
      const owned = save.own.includes(`${activeTab.cat}${idx}`);
      if (!isShopMode && !owned) return false;
      const effRarity = getCatalogOverride(activeTab.cat, idx)?.rarity ?? item.r;
      if (rarityFilter !== 'all' && effRarity !== rarityFilter) return false;
      return true;
    });

  const handleCardActivate = (idx: number) => {
    const owned = save.own.includes(`${activeTab.cat}${idx}`);
    setFocusedIdx(idx);
    onPreviewItem(activeTab.cat, idx);
    if (owned || focusedIdx === idx) {
      onSelectItem(activeTab.cat, idx);
    }
  };

  return (
    <div
      dir="ltr"
      data-gp-scope={isShopMode ? 'shop' : 'closet'}
      className="fixed inset-0 z-40 flex flex-col pointer-events-none select-none"
      style={{
        paddingTop: 'max(0px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(0px, env(safe-area-inset-bottom, 0px))',
        paddingRight: 'max(0px, env(safe-area-inset-right, 0px))',
        paddingLeft: 'max(0px, env(safe-area-inset-left, 0px))',
      }}
    >
      {/* Top Dark Liquid Glass Bar */}
      <header className="lg-glass-strong pointer-events-auto flex items-center justify-between gap-2 border-b border-white/12 px-3 py-2 sm:px-5 sm:py-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="رجوع"
          className="lg-glass-btn flex h-9 w-11 sm:h-10 sm:w-12 items-center justify-center rounded-xl text-white hover:text-amber-300 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <h2 className="font-display text-base sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap">
          {isShopMode ? 'المتجر والتخصيص' : 'الخزنة'}
        </h2>

        <div dir="rtl" className="flex items-center gap-1.5 sm:gap-2">
          <div className="lg-glass flex items-center gap-1.5 rounded-lg px-2.5 py-1">
            <CoinIcon className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-bold tabular-nums text-amber-300">
              {save.coins.toLocaleString('en-US')}
            </span>
          </div>
          <div className="lg-glass flex items-center gap-1.5 rounded-lg px-2.5 py-1">
            <GemIcon className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-bold tabular-nums text-fuchsia-300">
              {save.gems.toLocaleString('en-US')}
            </span>
          </div>
          <button
            type="button"
            onClick={onConvertGem}
            disabled={save.gems < 1}
            title="تحويل 1 جوهرة إلى 25 عملة"
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
              save.gems >= 1
                ? 'border-fuchsia-400/40 bg-fuchsia-500/20 text-fuchsia-100 hover:bg-fuchsia-500/30'
                : 'border-white/10 bg-white/5 text-white/35 cursor-not-allowed'
            }`}
          >
            <GemIcon className="w-3.5 h-3.5" />
            <span>1</span>
            <ArrowLeftRight className="w-3 h-3 text-amber-300" />
            <CoinIcon className="w-3.5 h-3.5" />
            <span>25</span>
          </button>
        </div>
      </header>

      {/* Main Body: Left Rail + Center Open 3D Stage + Right Rarity Grid */}
      <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
        {/* Left Category Rail */}
        <aside className="arena-scroll pointer-events-auto flex flex-row sm:flex-col items-center justify-start gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto min-h-0 touch-pan-x sm:touch-pan-y overscroll-contain bg-[#060b16]/78 sm:bg-[#060b16]/52 backdrop-blur-md border-b sm:border-b-0 sm:border-r border-white/10 px-2 py-1.5 sm:py-3 sm:px-2.5 shrink-0">
          {SHOP_TABS.map((tab) => {
            const active = tab.cat === activeCat;
            const eqIdx = save[tab.cat] ?? 0;
            const eqThumb = thumbs[`${tab.cat}${eqIdx}`] || getCachedThumbnail(tab.cat, eqIdx);
            return (
              <button
                key={tab.cat}
                type="button"
                onClick={() => onChangeCat(tab.cat)}
                className={`relative shrink-0 flex flex-col items-center justify-center gap-0.5 sm:gap-1 rounded-xl border px-2 py-1 min-w-[60px] sm:w-[76px] sm:py-2 transition-all cursor-pointer ${
                  active
                    ? 'border-amber-300/65 bg-amber-400/18 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {eqThumb ? (
                  <img
                    src={eqThumb}
                    alt={tab.label}
                    className="w-6 h-6 sm:w-9 sm:h-9 object-contain drop-shadow"
                  />
                ) : (
                  <CosmeticCardArt
                    cat={tab.cat}
                    colorHex={CAT_ICONS[tab.cat]}
                    className="w-6 h-6 sm:w-8 sm:h-8"
                  />
                )}
                <span className="text-[10px] font-bold leading-none truncate max-w-full">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Center Open 3D Showcase Pedestal Window */}
        <section className="relative flex-1 min-h-[140px] sm:min-h-[190px] flex flex-col justify-end items-center pb-2 sm:pb-5 pointer-events-none">
          {/* Full 3D Orbit / Tilt / Pan / Zoom Hitbox */}
          <div
            className="pointer-events-auto absolute inset-0 cursor-grab active:cursor-grabbing"
            onContextMenu={(e) => e.preventDefault()}
            onWheel={(e) => {
              onControlShowcase({ dZoom: e.deltaY * 0.0035 });
            }}
            onPointerDown={(e) => {
              dragRef.current = { active: true, button: e.button, lastX: e.clientX, lastY: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              if (dragRef.current.button === 2 || e.shiftKey) {
                onControlShowcase({ dPanX: -dx * 0.008, dPanY: dy * 0.008 });
              } else {
                onControlShowcase({ dYaw: dx * 0.012, dPitch: dy * 0.009 });
              }
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerCancel={() => {
              dragRef.current.active = false;
            }}
          />

          {/* Hero Pedestal Glass Nameplate + Rarity Tag + Equip/Buy CTA */}
          <div
            dir="rtl"
            className="lg-glass-strong pointer-events-auto relative z-10 flex flex-col items-center gap-2 rounded-2xl px-4 py-2.5 mx-3"
          >
            <div className="flex items-center gap-2">
              <span className="font-display text-sm sm:text-lg font-extrabold text-white">
                {focusedName}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${RARITY_BADGE_CLS[focusedRarityId]}`}
              >
                {focusedRarity.label}
              </span>
              {focusedEquipped && (
                <span className="flex h-5 w-5 items-center justify-center rounded-md border border-emerald-400/50 bg-emerald-500/25 text-emerald-300">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {focusedEquipped ? (
                <span className="rounded-xl border border-emerald-400/40 bg-emerald-500/18 px-4 py-1 text-xs font-bold text-emerald-200">
                  مُجهّز حالياً
                </span>
              ) : focusedOwned ? (
                <button
                  type="button"
                  onClick={() => onSelectItem(activeTab.cat, focusedIdx)}
                  className="lg-glass-btn rounded-xl border-sky-400/45 bg-sky-500/22 px-4 py-1.5 text-xs font-bold text-sky-100 hover:bg-sky-500/32 cursor-pointer"
                >
                  تجهيز البطل
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectItem(activeTab.cat, focusedIdx)}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-extrabold cursor-pointer ${
                    focusedCanAfford
                      ? 'lg-cta-primary'
                      : 'border border-white/12 bg-white/8 text-white/50'
                  }`}
                >
                  <span>شراء</span>
                  {focusedPricing.currency === 'free' ? (
                    <span>مجاني</span>
                  ) : focusedUsesGems ? (
                    <>
                      <GemIcon className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{focusedPricing.price}</span>
                    </>
                  ) : (
                    <>
                      <CoinIcon className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{focusedPricing.price}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {activeTab.cat === 'sk' && focusedItem.tp === 'guard' && (
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-200">
                <span className="text-pink-300">رمز القناع:</span>
                {(
                  [
                    ['circle', 'دائرة', <Circle key="c" className="w-3 h-3" />],
                    ['triangle', 'مثلث', <Triangle key="t" className="w-3 h-3" />],
                    ['square', 'مربع', <Square key="s" className="w-3 h-3" />],
                  ] as Array<[GuardMaskShape, string, React.ReactNode]>
                ).map(([shape, label, icon]) => {
                  const active = guardShape === shape;
                  return (
                    <button
                      key={shape}
                      type="button"
                      onClick={() => onChangeGuardShape(shape)}
                      className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold cursor-pointer transition-colors border ${
                        active
                          ? 'bg-pink-500/30 border-pink-400/60 text-pink-100'
                          : 'bg-white/5 border-transparent text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      {icon}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {(activeTab.cat === 'kt' || activeTab.cat === 'wp') && (
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-slate-200">
                {activeTab.cat === 'kt' ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sky-300">السرعة</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-400"
                          style={{ width: `${KARTS[focusedIdx]?.statSpeed ?? 70}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-amber-300">التيربو</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${KARTS[focusedIdx]?.statTurbo ?? 68}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-emerald-300">التحكم</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${KARTS[focusedIdx]?.statHandling ?? 74}%` }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-rose-300">الضرر</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-rose-400"
                          style={{ width: `${WEAPON_SKINS[focusedIdx]?.statDmg ?? 68}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-emerald-300">الثبات</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${WEAPON_SKINS[focusedIdx]?.statStability ?? 74}%` }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right Panel: Dark Glass Rarity Filter Tabs + 3-Col Cosmetic Grid */}
        <aside
          dir="rtl"
          className="lg-glass-strong pointer-events-auto flex flex-col min-h-0 flex-1 sm:flex-none w-full sm:w-[44%] md:w-[46%] max-w-[540px] max-h-[50vh] sm:max-h-none border-t sm:border-t-0 sm:border-l border-white/12 overflow-hidden"
        >
          {/* Rarity Filter Tabs */}
          <div className="arena-scroll shrink-0 flex items-center gap-1.5 overflow-x-auto touch-pan-x border-b border-white/10 bg-[#060b16]/60 px-2.5 py-2">
            {RARITY_FILTERS.map((rf) => {
              const active = rarityFilter === rf.id;
              return (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => setRarityFilter(rf.id)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    active ? rf.activeCls : rf.idleCls
                  }`}
                >
                  {rf.label}
                </button>
              );
            })}
          </div>

          {/* 3-Column Dark Glass Cosmetic Cards Grid */}
          <div className="arena-scroll flex-1 min-h-0 grid grid-cols-3 content-start gap-2 overflow-y-auto touch-pan-y overscroll-contain p-2.5 pb-8 sm:p-3">
            {visibleEntries.length === 0 ? (
              <div className="col-span-3 py-10 text-center text-xs font-bold text-slate-400">
                لا توجد عناصر مطابقة لهذا الفلتر.
              </div>
            ) : (
              visibleEntries.map(({ item, idx }) => {
                const ownKey = `${activeTab.cat}${idx}`;
                const owned = save.own.includes(ownKey);
                const equipped = save[activeTab.cat] === idx;
                const focused = focusedIdx === idx;
                const itemOv = getCatalogOverride(activeTab.cat, idx);
                const effName = resolveItemDisplayName(activeTab.cat, idx, item.n);
                const effRarityId: RarityId = itemOv?.rarity ?? item.r;
                const pricing = resolveItemEffectivePricing(
                  activeTab.cat,
                  idx,
                  item.p,
                  item.gemPrice
                );
                const usesGems = pricing.currency === 'gems';
                const canAfford =
                  pricing.currency === 'free'
                    ? true
                    : usesGems
                      ? save.gems >= pricing.price
                      : save.coins >= pricing.price;
                const thumbUrl = thumbs[ownKey];

                return (
                  <button
                    key={ownKey}
                    type="button"
                    data-gp-preview="true"
                    data-gp-default={equipped ? 'true' : undefined}
                    onFocus={() => {
                      setFocusedIdx(idx);
                      onPreviewItem(activeTab.cat, idx);
                    }}
                    onClick={() => handleCardActivate(idx)}
                    className={`lg-rarity-${effRarityId} group relative flex flex-col items-center justify-between rounded-xl p-1.5 sm:p-2 text-center transition-all cursor-pointer active:scale-[0.98] ${
                      equipped || focused
                        ? 'ring-2 ring-amber-300/85 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                        : 'hover:brightness-110'
                    }`}
                  >
                    {equipped && (
                      <span className="absolute right-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-md border border-emerald-400/60 bg-emerald-500/30 text-emerald-200">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}

                    {activeTab.cat === 'em' &&
                      'audioUrl' in item &&
                      Boolean((item as { audioUrl?: string }).audioUrl) && (
                        <span
                          className="absolute left-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-md border border-amber-300/50 bg-amber-400/20 text-amber-200"
                          title="بالموسيقى الأصلية"
                        >
                          <Music className="w-2.5 h-2.5" />
                        </span>
                      )}

                    <div className="relative flex h-16 sm:h-20 w-full items-center justify-center overflow-hidden rounded-lg">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={effName}
                          className="relative z-[1] h-full w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)] transition-transform group-hover:scale-105"
                        />
                      ) : (
                        <CosmeticCardArt
                          cat={activeTab.cat}
                          colorHex={item.c}
                          className="relative z-[1] w-11 h-11 sm:w-12 sm:h-12"
                        />
                      )}
                    </div>

                    <div className="mt-1 w-full truncate text-[10px] sm:text-[11px] font-bold text-slate-100 leading-tight">
                      {effName}
                    </div>

                    <div className="mt-1.5 w-full">
                      {equipped ? (
                        <span className="block rounded-md border border-emerald-400/35 bg-emerald-500/20 py-0.5 text-[10px] font-bold text-emerald-300">
                          مُجهّز
                        </span>
                      ) : owned ? (
                        <span className="block rounded-md border border-sky-400/30 bg-sky-500/16 py-0.5 text-[10px] font-bold text-sky-200">
                          تجهيز
                        </span>
                      ) : pricing.currency === 'free' ? (
                        <span className="block rounded-md border border-emerald-400/40 bg-emerald-500/20 py-0.5 text-[10px] font-bold text-emerald-200">
                          مجاني
                        </span>
                      ) : usesGems ? (
                        <span
                          className={`flex items-center justify-center gap-1 rounded-md border py-0.5 text-[10px] font-bold tabular-nums ${
                            canAfford
                              ? 'border-fuchsia-400/40 bg-fuchsia-500/22 text-fuchsia-200'
                              : 'border-white/10 bg-black/30 text-white/45'
                          }`}
                        >
                          <GemIcon className="w-3 h-3" />
                          {pricing.price}
                        </span>
                      ) : (
                        <span
                          className={`flex items-center justify-center gap-1 rounded-md border py-0.5 text-[10px] font-bold tabular-nums ${
                            canAfford
                              ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                              : 'border-white/10 bg-black/30 text-white/45'
                          }`}
                        >
                          <CoinIcon className="w-3 h-3" />
                          {pricing.price}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
