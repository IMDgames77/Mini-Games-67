import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, ChevronLeft, Music } from 'lucide-react';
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

const RARITY_FILTERS: Array<{ id: 'all' | RarityId; label: string; bg: string }> = [
  { id: 'all', label: 'الكل', bg: 'bg-[#e2e8f0] text-[#081229]' },
  { id: 'common', label: 'شائع', bg: 'bg-[#10b981] text-white' },
  { id: 'rare', label: 'نادر', bg: 'bg-[#2196f3] text-white' },
  { id: 'epic', label: 'ملحمي', bg: 'bg-[#9c27b0] text-white' },
  { id: 'legend', label: 'أسطوري', bg: 'bg-[#ffb300] text-[#1f1300]' },
  { id: 'mythic', label: 'خرافي', bg: 'bg-[#00bcd4] text-white' },
];

const CAT_ICONS: Record<ShopCategory, number> = {
  sk: 0xff5252,
  hat: 0xffc400,
  em: 0xf43f5e,
  tr: 0x44ddff,
  kt: 0xff3d00,
  wp: 0x00e5ff,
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
  const dragRef = useRef<{ active: boolean; button: number; lastX: number; lastY: number }>({
    active: false,
    button: 0,
    lastX: 0,
    lastY: 0,
  });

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

  const activeTab = SHOP_TABS.find((t) => t.cat === activeCat) || SHOP_TABS[0];
  const focusedItem = activeTab.items[focusedIdx] ?? activeTab.items[0];
  const focusedKey = `${activeTab.cat}${focusedIdx}`;
  const focusedOwned = save.own.includes(focusedKey);
  const focusedEquipped = save[activeTab.cat] === focusedIdx;
  const focusedRarity = RARITY[focusedItem.r];
  const focusedUsesGems = Boolean(focusedItem.gemPrice && focusedItem.gemPrice > 0);
  const focusedCanAfford = focusedUsesGems
    ? save.gems >= (focusedItem.gemPrice || 0)
    : save.coins >= focusedItem.p;

  const visibleEntries = activeTab.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item, idx }) => {
      const owned = save.own.includes(`${activeTab.cat}${idx}`);
      if (!isShopMode && !owned) return false;
      if (rarityFilter !== 'all' && item.r !== rarityFilter) return false;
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
    >
      {/* Top Stumble-Style Customize / Shop Bar */}
      <header className="pointer-events-auto flex items-center justify-between gap-2 border-b-[4px] border-[#081229] bg-[#0e327d] px-3 py-2 sm:px-5 sm:py-2.5 shadow-[0_4px_0_#081229]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="رجوع"
            className="sg-btn-red flex h-10 w-13 sm:h-11 sm:w-14 items-center justify-center rounded-xl cursor-pointer"
          >
            <ChevronLeft className="w-7 h-7 stroke-[3]" />
          </button>
        </div>

        <h2 className="sg-title font-display text-lg sm:text-3xl font-black tracking-wide text-white whitespace-nowrap">
          {isShopMode ? 'المتجر والتخصيص' : 'الخزنة الملكية'}
        </h2>

        <div dir="rtl" className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border-[2.5px] border-[#081229] bg-[#09193d] px-2.5 py-1 shadow-[0_3px_0_#081229]">
            <CoinIcon className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-black tabular-nums text-[#ffe082]">
              {save.coins.toLocaleString('en-US')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border-[2.5px] border-[#081229] bg-[#09193d] px-2.5 py-1 shadow-[0_3px_0_#081229]">
            <GemIcon className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-black tabular-nums text-[#f8bbd0]">
              {save.gems.toLocaleString('en-US')}
            </span>
          </div>
          <button
            type="button"
            onClick={onConvertGem}
            disabled={save.gems < 1}
            title="تحويل 1 جوهرة إلى 25 عملة"
            className={`hidden sm:flex items-center gap-1 rounded-xl border-[2.5px] border-[#081229] px-2.5 py-1 text-[11px] font-black shadow-[0_3px_0_#081229] cursor-pointer transition-transform active:translate-y-0.5 ${
              save.gems >= 1
                ? 'bg-[#4c1d95] text-white hover:bg-[#5b21b6]'
                : 'bg-[#1e293b] text-white/40 cursor-not-allowed'
            }`}
          >
            <GemIcon className="w-3.5 h-3.5" />
            <span>1</span>
            <ArrowLeftRight className="w-3 h-3 text-[#ffd54f]" />
            <CoinIcon className="w-3.5 h-3.5" />
            <span>25</span>
          </button>
        </div>
      </header>

      {/* Main Body: Left Rail + Center Open 3D Stage + Right Rarity Grid */}
      <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
        {/* Left Category Rail (Mobile horizontal scrollable strip, Desktop vertical scrollable rail) */}
        <aside className="arena-scroll pointer-events-auto flex flex-row sm:flex-col items-center justify-start gap-1.5 sm:gap-2.5 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto min-h-0 touch-pan-x sm:touch-pan-y overscroll-contain bg-[#0a2257]/92 sm:bg-transparent border-b-[3px] sm:border-b-0 border-[#081229] px-2 py-1.5 sm:py-4 sm:px-3 shrink-0">
          {SHOP_TABS.map((tab) => {
            const active = tab.cat === activeCat;
            const eqIdx = save[tab.cat] ?? 0;
            const eqThumb = thumbs[`${tab.cat}${eqIdx}`] || getCachedThumbnail(tab.cat, eqIdx);
            return (
              <button
                key={tab.cat}
                type="button"
                onClick={() => onChangeCat(tab.cat)}
                className={`relative shrink-0 flex flex-col items-center justify-center gap-0.5 sm:gap-1 rounded-2xl border-[2.5px] sm:border-[3px] px-2.5 py-1 min-w-[66px] sm:px-2.5 sm:w-[88px] sm:py-2 transition-all cursor-pointer ${
                  active
                    ? 'border-white bg-gradient-to-b from-[#4dd0ff] via-[#1e88e5] to-[#0f4eb5] ring-2 ring-[#081229] shadow-[0_0_16px_rgba(77,208,255,0.5),0_3px_0_#081229] sm:scale-[1.04]'
                    : 'border-[#081229] bg-[#0b1d47]/95 hover:bg-[#14306e] shadow-[0_2px_0_#081229]'
                }`}
              >
                {eqThumb ? (
                  <img
                    src={eqThumb}
                    alt={tab.label}
                    className="w-6 h-6 sm:w-10 sm:h-10 object-contain drop-shadow"
                  />
                ) : (
                  <CosmeticCardArt
                    cat={tab.cat}
                    colorHex={CAT_ICONS[tab.cat]}
                    className="w-6 h-6 sm:w-9 sm:h-9"
                  />
                )}
                <span className="font-display text-[10px] sm:text-[11px] font-black text-white leading-none truncate max-w-full">
                  {tab.label}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="hidden sm:block absolute -right-3 top-1/2 -translate-y-1/2 w-0 h-0 border-y-[8px] border-y-transparent border-l-[10px] border-l-white drop-shadow"
                  />
                )}
              </button>
            );
          })}
        </aside>

        {/* Center Open 3D Showcase Pedestal Window */}
        <section className="relative flex-1 min-h-[145px] sm:min-h-[190px] flex flex-col justify-end items-center pb-2 sm:pb-6 pointer-events-none">
          {/* Full 3D Orbit / Tilt / Pan / Zoom Hitbox over Open Showcase */}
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

          {/* Hero Pedestal Nameplate + Rarity Ribbon + Equip/Buy CTA */}
          <div
            dir="rtl"
            className="pointer-events-auto relative z-10 flex flex-col items-center gap-1.5 px-3"
          >
            <div className="flex items-center gap-2 -rotate-1 rounded-lg border-[3px] border-[#081229] bg-white px-4 py-0.5 shadow-[0_4px_0_#081229]">
              <span className="font-display text-sm sm:text-xl font-black text-[#081229]">
                {focusedItem.n}
              </span>
              {focusedEquipped && (
                <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-[#081229] bg-[#26c94f] text-white shadow">
                  <Check className="w-4 h-4 stroke-[3.5]" />
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`-rotate-1 rounded-md border-[2.5px] border-[#081229] px-3 py-0.5 text-[11px] sm:text-xs font-black shadow-[0_3px_0_#081229] ${focusedRarity.cssClass}`}
              >
                {focusedRarity.label}
              </span>

              {focusedEquipped ? (
                <span className="sg-btn-green rounded-xl px-4 py-1 text-xs font-black">
                  مُختار حالياً
                </span>
              ) : focusedOwned ? (
                <button
                  type="button"
                  onClick={() => onSelectItem(activeTab.cat, focusedIdx)}
                  className="sg-btn-blue rounded-xl px-4 py-1 text-xs font-black cursor-pointer"
                >
                  تجهيز البطل
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectItem(activeTab.cat, focusedIdx)}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-1 text-xs font-black cursor-pointer ${
                    focusedCanAfford
                      ? focusedUsesGems
                        ? 'sg-btn-purple'
                        : 'sg-btn-yellow'
                      : 'border-[2.5px] border-[#081229] bg-[#1e293b] text-white/60'
                  }`}
                >
                  <span>شراء</span>
                  {focusedUsesGems ? (
                    <>
                      <GemIcon className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{focusedItem.gemPrice}</span>
                    </>
                  ) : (
                    <>
                      <CoinIcon className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{focusedItem.p}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {activeTab.cat === 'sk' && focusedItem.tp === 'guard' && (
              <div className="flex items-center gap-1.5 rounded-xl border-[2px] border-[#081229] bg-[#09193d]/95 px-2.5 py-1 text-[10px] font-black text-white shadow-md">
                <span className="text-[#f472b6]">رمز القناع:</span>
                {(
                  [
                    ['circle', '○ دائرة'],
                    ['triangle', '△ مثلث'],
                    ['square', '□ مربع'],
                  ] as Array<[GuardMaskShape, string]>
                ).map(([shape, label]) => {
                  const active = guardShape === shape;
                  return (
                    <button
                      key={shape}
                      type="button"
                      onClick={() => onChangeGuardShape(shape)}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-black cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#ec4899] text-white ring-1 ring-white'
                          : 'bg-white/10 text-white/75 hover:bg-white/20'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {(activeTab.cat === 'kt' || activeTab.cat === 'wp') && (
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border-[2px] border-[#081229] bg-[#09193d]/95 px-3 py-1 text-[10px] font-black text-white shadow-md">
                {activeTab.cat === 'kt' ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#80e5ff]">السرعة</span>
                      <div className="w-11 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4cc9f0]"
                          style={{ width: `${KARTS[focusedIdx]?.statSpeed ?? 70}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#ffd54f]">التيربو</span>
                      <div className="w-11 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#ff9800]"
                          style={{ width: `${KARTS[focusedIdx]?.statTurbo ?? 68}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#86efac]">التحكم</span>
                      <div className="w-11 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#22c55e]"
                          style={{ width: `${KARTS[focusedIdx]?.statHandling ?? 74}%` }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#ff8a80]">الضرر</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#ff5252]"
                          style={{ width: `${WEAPON_SKINS[focusedIdx]?.statDmg ?? 68}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#80e5ff]">الثبات</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4ade80]"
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

        {/* Right Panel: Rarity Filter Tabs + 3-Col Stumble Guys Item Grid */}
        <aside
          dir="rtl"
          className="pointer-events-auto flex flex-col min-h-0 flex-1 sm:flex-none w-full sm:w-[46%] md:w-[48%] max-w-[560px] max-h-[50vh] sm:max-h-none border-t-[4px] sm:border-t-0 sm:border-l-[4px] border-[#081229] bg-[#0a2154]/94 overflow-hidden"
        >
          {/* Rarity Filter Tabs */}
          <div className="arena-scroll shrink-0 flex items-center gap-1.5 overflow-x-auto touch-pan-x border-b-[3px] border-[#081229] bg-[#081840] px-2.5 py-2">
            {RARITY_FILTERS.map((rf) => {
              const active = rarityFilter === rf.id;
              return (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => setRarityFilter(rf.id)}
                  className={`shrink-0 rounded-lg border-[2.5px] px-2.5 py-1 text-[11px] font-black whitespace-nowrap cursor-pointer transition-transform ${
                    active
                      ? `${rf.bg} border-white ring-2 ring-[#081229] scale-105 shadow-[0_3px_0_#081229]`
                      : `${rf.bg} border-[#081229] opacity-75 hover:opacity-100`
                  }`}
                >
                  {rf.label}
                </button>
              );
            })}
          </div>

          {/* 3-Column Cosmetic Cards Grid */}
          <div className="arena-scroll flex-1 min-h-0 grid grid-cols-3 content-start gap-2.5 overflow-y-auto touch-pan-y overscroll-contain p-2.5 pb-10 sm:p-3.5 sm:pb-8">
            {visibleEntries.length === 0 ? (
              <div className="col-span-3 py-10 text-center text-xs font-extrabold text-white/70">
                لا توجد عناصر مطابقة لهذا الفلتر.
              </div>
            ) : (
              visibleEntries.map(({ item, idx }) => {
                const ownKey = `${activeTab.cat}${idx}`;
                const owned = save.own.includes(ownKey);
                const equipped = save[activeTab.cat] === idx;
                const focused = focusedIdx === idx;
                const rarity = RARITY[item.r];
                const usesGems = Boolean(item.gemPrice && item.gemPrice > 0);
                const canAfford = usesGems
                  ? save.gems >= (item.gemPrice || 0)
                  : save.coins >= item.p;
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
                    className={`group relative flex flex-col items-center justify-between rounded-xl border-[3px] p-1.5 pb-2 text-center transition-transform cursor-pointer shadow-[0_4px_0_#081229] active:translate-y-0.5 ${
                      rarity.cssClass
                    } ${
                      equipped || focused
                        ? 'border-white ring-2 ring-[#081229] scale-[1.03]'
                        : 'border-[#081229] hover:brightness-105'
                    }`}
                  >
                    {/* Top Left/Right Check Badge if Equipped */}
                    {equipped && (
                      <span className="absolute right-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-md border-2 border-[#081229] bg-[#26c94f] text-white shadow">
                        <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                      </span>
                    )}

                    {/* Music Track Indicator for Original Song Emotes */}
                    {activeTab.cat === 'em' && 'audioUrl' in item && Boolean((item as { audioUrl?: string }).audioUrl) && (
                      <span
                        className="absolute left-1.5 top-1.5 z-10 flex h-5 items-center gap-0.5 rounded-md border-2 border-[#081229] bg-[#facc15] px-1 text-[9px] font-black text-[#1f1300] shadow"
                        title="بالموسيقى الأصلية"
                      >
                        <Music className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}

                    {/* 3D Rendered Thumbnail Portrait with studio sunburst rays */}
                    <div className="relative flex h-16 sm:h-22 w-full items-center justify-center overflow-hidden rounded-xl">
                      <svg
                        viewBox="0 0 100 100"
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 m-auto h-28 w-28 ${
                          item.r === 'legend' || item.r === 'mythic'
                            ? 'anim-sun-spin opacity-45'
                            : 'opacity-18'
                        }`}
                      >
                        <g
                          fill={
                            item.r === 'mythic'
                              ? '#e0f7fa'
                              : item.r === 'legend'
                                ? '#fff8e1'
                                : '#ffffff'
                          }
                        >
                          <polygon points="50,50 44,0 56,0" />
                          <polygon points="50,50 85,15 93,24" />
                          <polygon points="50,50 100,44 100,56" />
                          <polygon points="50,50 85,85 76,93" />
                          <polygon points="50,50 56,100 44,100" />
                          <polygon points="50,50 15,85 7,76" />
                          <polygon points="50,50 0,56 0,44" />
                          <polygon points="50,50 15,15 24,7" />
                        </g>
                      </svg>
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={item.n}
                          className="relative z-[1] h-full w-full object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.45)] transition-transform group-hover:scale-105"
                        />
                      ) : (
                        <CosmeticCardArt
                          cat={activeTab.cat}
                          colorHex={item.c}
                          className="relative z-[1] w-12 h-12 sm:w-14 sm:h-14"
                        />
                      )}
                    </div>

                    {/* Crisp Stumble-style Tilted White Nameplate */}
                    <div className="w-full -rotate-1 rounded-md border-2 border-[#081229] bg-white px-1 py-0.5 shadow-sm">
                      <div className="truncate text-[10px] sm:text-[11px] font-black text-[#081229] leading-tight">
                        {item.n}
                      </div>
                    </div>

                    {/* Status / Price Bar */}
                    <div className="mt-1 w-full">
                      {equipped ? (
                        <span className="block rounded-md border border-[#081229] bg-[#0b1f52] py-0.5 text-[10px] font-black text-[#74f78d]">
                          مُختار
                        </span>
                      ) : owned ? (
                        <span className="block rounded-md border border-[#081229] bg-[#0b1f52]/85 py-0.5 text-[10px] font-black text-[#80e5ff]">
                          تجهيز
                        </span>
                      ) : usesGems ? (
                        <span
                          className={`flex items-center justify-center gap-1 rounded-md border border-[#081229] py-0.5 text-[10px] font-black tabular-nums ${
                            canAfford ? 'bg-[#6a1b9a] text-white' : 'bg-[#091534]/85 text-white/55'
                          }`}
                        >
                          <GemIcon className="w-3 h-3" />
                          {item.gemPrice}
                        </span>
                      ) : (
                        <span
                          className={`flex items-center justify-center gap-1 rounded-md border border-[#081229] py-0.5 text-[10px] font-black tabular-nums ${
                            canAfford ? 'bg-[#ffe047] text-[#1f1300]' : 'bg-[#091534]/85 text-white/55'
                          }`}
                        >
                          <CoinIcon className="w-3 h-3" />
                          {item.p}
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
