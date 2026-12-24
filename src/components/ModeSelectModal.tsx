import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Globe,
  Moon,
  Play,
  Shuffle,
  Snowflake,
  Sun,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import kartPoster from '../assets/images/mode_kart_poster_1798026375875.jpg';
import clashPoster from '../assets/images/mode_clash_poster_1798026374473.jpg';
import soccerPoster from '../assets/images/mode_soccer_poster_1798026375183.jpg';
import brawlCard from '../assets/images/mode_brawl_card_1798026376870.jpg';
import trainingCard from '../assets/images/mode_training_card_1798026375893.jpg';
import botsCard from '../assets/images/mode_bots_card_1798026375909.jpg';
import { type PlayableModeId, type SoccerMatchType } from '../game/rules';
import { isCapacitorNative } from '../native/capacitorBridge';

interface ModeSelectModalProps {
  open: boolean;
  selectedMode: PlayableModeId;
  soccerArena: 'classic' | 'night' | 'ice' | 'auto';
  soccerMatchType: SoccerMatchType;
  connectedPadCount: number;
  onChangeSoccerArena: (arena: 'classic' | 'night' | 'ice' | 'auto') => void;
  onChangeSoccerMatchType: (matchType: SoccerMatchType) => void;
  onSelectMode: (mode: PlayableModeId) => void;
  onPreloadMode?: (mode: PlayableModeId) => void;
  onLaunchPrimary: (mode: PlayableModeId) => void;
  onLaunchBrawl: () => void;
  onLaunchTraining: () => void;
  onLaunchBots: () => void;
  onOpenCustom: () => void;
  onClose: () => void;
}

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  open,
  selectedMode,
  soccerArena,
  soccerMatchType,
  connectedPadCount,
  onChangeSoccerArena,
  onChangeSoccerMatchType,
  onSelectMode,
  onPreloadMode,
  onLaunchPrimary,
  onLaunchBrawl,
  onLaunchTraining,
  onLaunchBots,
  onOpenCustom,
  onClose,
}) => {
  const [focusedMode, setFocusedMode] = useState<PlayableModeId>(selectedMode);
  const [showEscBadge, setShowEscBadge] = useState(false);

  useEffect(() => {
    const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    setShowEscBadge(!isCapacitorNative() && !isCoarse);
  }, []);

  useEffect(() => {
    if (open) setFocusedMode(selectedMode);
  }, [open, selectedMode]);

  useEffect(() => {
    if (!open) return;
    const order: PlayableModeId[] = ['RACING', 'LONEWOLF', 'HEADBALL'];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const cur = order.indexOf(focusedMode);
        const dir = e.key === 'ArrowLeft' ? 1 : -1; // RTL visual order
        const next = order[(cur + dir + order.length) % order.length];
        setFocusedMode(next);
        onSelectMode(next);
        onPreloadMode?.(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, focusedMode, onClose, onSelectMode, onPreloadMode]);

  if (!open) return null;

  const posters: Array<{
    id: PlayableModeId;
    title: string;
    subtitle: string;
    image: string;
    accentRing: string;
    badgeBg: string;
  }> = [
    {
      id: 'RACING',
      title: 'سباق الكارت',
      subtitle: 'انجراف وتيربو وقنابل',
      image: kartPoster,
      accentRing: 'border-[#ffd54f] shadow-[0_10px_0_#081229,0_18px_36px_rgba(0,0,0,0.65)]',
      badgeBg: 'from-[#ffbe18] to-[#f57c00]',
    },
    {
      id: 'LONEWOLF',
      title: 'كلاش سكواد 4v4',
      subtitle: '4 ضد 4 - 7 جولات',
      image: clashPoster,
      accentRing: 'border-[#ff6b6b] shadow-[0_10px_0_#081229,0_18px_36px_rgba(0,0,0,0.65)]',
      badgeBg: 'from-[#ff5252] to-[#b71c1c]',
    },
    {
      id: 'HEADBALL',
      title: 'سوبر سوكر',
      subtitle: 'كرة رأس وقدرات خارقة',
      image: soccerPoster,
      accentRing: 'border-[#38bdf8] shadow-[0_10px_0_#081229,0_18px_36px_rgba(0,0,0,0.65)]',
      badgeBg: 'from-[#38bdf8] to-[#0d47a1]',
    },
  ];

  const handlePick = (mode: PlayableModeId) => {
    setFocusedMode(mode);
    onSelectMode(mode);
    onPreloadMode?.(mode);
  };

  return (
    <div
      data-gp-scope="mode_select"
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto arena-scroll bg-gradient-to-b from-[#081533]/96 via-[#0a1d42]/95 to-[#061128]/97 px-3 py-2 sm:px-8 sm:py-3"
    >
      {/* Top Bar: Title & Clear Back */}
      <div className="relative flex items-center justify-center pt-0.5 pb-1.5 sm:pb-2 shrink-0">
        <h2 className="sg-title font-display text-2xl sm:text-4xl font-black text-[#ffe047] tracking-tight">
          اختر وضع اللعب:
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="absolute left-0 top-1 flex items-center gap-1.5 rounded-2xl border-[3px] border-[#081229] bg-[#132c63] px-3 py-1.5 text-xs sm:text-sm font-black text-white shadow-[0_4px_0_#081229] hover:bg-[#1b3c82] active:translate-y-0.5 cursor-pointer"
        >
          {showEscBadge && (
            <span className="hidden sm:inline rounded bg-[#081229] px-1.5 py-0.5 text-[10px] font-black text-[#80e5ff]">
              ESC
            </span>
          )}
          <span>رجوع</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Main Content */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-3 sm:gap-4 py-1">
        {/* 3 Large Poster Cards */}
        <div className="grid w-full grid-cols-3 gap-2 sm:gap-5 items-end">
          {posters.map((p) => {
            const isSelected = focusedMode === p.id;
            const isCenter = p.id === 'LONEWOLF';
            return (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onMouseEnter={() => onPreloadMode?.(p.id)}
                onClick={() => handlePick(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePick(p.id);
                  }
                }}
                className={`group relative flex flex-col overflow-hidden rounded-2xl sm:rounded-3xl border-[3.5px] bg-[#0e214d] transition-transform cursor-pointer select-none ${
                  isSelected
                    ? `${p.accentRing} scale-[1.03] z-10`
                    : 'border-[#081229] shadow-[0_7px_0_#081229] hover:scale-[1.01] opacity-95'
                } ${isCenter ? 'aspect-[3/3.35] sm:aspect-[3/3.12]' : 'aspect-[3/3.55] sm:aspect-[3/3.22]'}`}
              >
                <img
                  src={p.image}
                  alt={p.title}
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                />
                {/* Crisp Bottom Gradient Scrim */}
                <div className="absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-[#050d21] via-[#050d21]/82 to-transparent pointer-events-none" />

                {/* Selected Check */}
                {isSelected && (
                  <span className="absolute right-2 top-2 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full border-2 border-[#081229] bg-[#26c94f] text-white shadow">
                    <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3.5]" />
                  </span>
                )}

                {/* Text & Inline Quick-Start Footer */}
                <div className="relative mt-auto flex flex-col items-center gap-1 p-2 sm:p-3.5 text-center z-10">
                  <span className="sg-title font-display text-sm sm:text-2xl font-black text-white leading-tight">
                    {p.title}
                  </span>
                  <span className="text-[9px] sm:text-xs font-extrabold text-[#dbeafe] leading-tight">
                    {p.subtitle}
                  </span>
                  <button
                    type="button"
                    data-gp-default={isSelected ? 'true' : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePick(p.id);
                      onLaunchPrimary(p.id);
                    }}
                    className={`mt-1 flex w-full max-w-[168px] items-center justify-center gap-1 rounded-xl border-2 border-[#081229] bg-gradient-to-b ${p.badgeBg} py-1 sm:py-1.5 text-[11px] sm:text-sm font-black text-white shadow-[0_3px_0_#081229] hover:brightness-110 active:translate-y-0.5 cursor-pointer`}
                  >
                    <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                    <span>ابدأ</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact Mode & Arena Strip (always visible below the 3 posters to cut extra clicks) */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-[3px] border-[#081229] bg-[#0b1f4d]/95 px-3 py-1.5 shadow-[0_5px_0_#081229] w-full max-w-4xl">
          <div className="flex flex-wrap items-center justify-center gap-1">
            {(
              [
                ['solo', 'ضد الذكاء', Bot, 'bg-[#ffd54f] text-[#221400]'],
                ['local2p', connectedPadCount >= 2 ? `لاعبان (${connectedPadCount} يد)` : 'لاعبان', Users, 'bg-[#4ade80] text-[#052411]'],
                ['online', 'أونلاين', Globe, 'bg-[#38bdf8] text-[#061c2e]'],
              ] as const
            ).map(([key, label, Icon, activeCls]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSoccerMatchType(key)}
                className={`flex items-center gap-1 rounded-xl border border-[#081229] px-2.5 py-1 text-[11px] font-black transition cursor-pointer ${
                  soccerMatchType === key ? activeCls : 'bg-[#122c66] text-white/85 hover:bg-[#193b85]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="hidden sm:block h-5 w-0.5 bg-white/20" />
          <div className="flex flex-wrap items-center justify-center gap-1">
            <span className="text-[11px] font-black text-[#80e5ff] px-1">الملعب:</span>
            {(
              [
                ['classic', 'نهاري', Sun],
                ['night', 'ليلي', Moon],
                ['ice', 'جليدي', Snowflake],
                ['auto', 'متنوع', Shuffle],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSoccerArena(key)}
                className={`flex items-center gap-1 rounded-xl border border-[#081229] px-2.5 py-1 text-[11px] font-black transition cursor-pointer ${
                  soccerArena === key
                    ? 'bg-[#ffd54f] text-[#221400]'
                    : 'bg-[#122c66] text-white/85 hover:bg-[#193b85]'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Row: 4 Functional Secondary Mode Cards */}
        <div className="grid w-full max-w-4xl grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3.5">
          <button
            type="button"
            onClick={onLaunchBrawl}
            className="group relative h-20 sm:h-24 overflow-hidden rounded-2xl border-[3px] border-[#081229] bg-[#1c2b4a] shadow-[0_5px_0_#081229] hover:brightness-110 active:translate-y-0.5 transition cursor-pointer"
          >
            <img
              src={brawlCard}
              alt="عراك الأبطال"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#081229] to-transparent" />
            <span className="sg-title absolute inset-x-1 bottom-1.5 font-display text-xs sm:text-sm font-black text-white">
              عراك الأبطال
            </span>
          </button>

          <button
            type="button"
            onClick={onLaunchTraining}
            className="group relative h-20 sm:h-24 overflow-hidden rounded-2xl border-[3px] border-[#081229] bg-[#1c2b4a] shadow-[0_5px_0_#081229] hover:brightness-110 active:translate-y-0.5 transition cursor-pointer"
          >
            <img
              src={trainingCard}
              alt="وضع التدريب"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#081229] to-transparent" />
            <span className="sg-title absolute inset-x-1 bottom-1.5 font-display text-xs sm:text-sm font-black text-white">
              وضع التدريب
            </span>
          </button>

          <button
            type="button"
            onClick={onLaunchBots}
            className="group relative h-20 sm:h-24 overflow-hidden rounded-2xl border-[3px] border-[#081229] bg-[#1c2b4a] shadow-[0_5px_0_#081229] hover:brightness-110 active:translate-y-0.5 transition cursor-pointer"
          >
            <img
              src={botsCard}
              alt="مباراة روبوتات"
              className="absolute inset-0 h-full w-full object-cover scale-[1.12] transition-transform duration-300 group-hover:scale-[1.18]"
            />
            <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#081229] to-transparent" />
            <span className="sg-title absolute inset-x-1 bottom-1.5 font-display text-xs sm:text-sm font-black text-white">
              مباراة روبوتات
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCustom}
            className="group relative h-20 sm:h-24 overflow-hidden rounded-2xl border-[3px] border-[#081229] bg-gradient-to-br from-[#1d4e68] via-[#17365a] to-[#0f223d] shadow-[0_5px_0_#081229] hover:brightness-110 active:translate-y-0.5 transition cursor-pointer flex flex-col items-center justify-center gap-1"
          >
            <div className="flex items-center gap-2 text-[#ffd54f]">
              <Wrench className="w-6 h-6 sm:w-7 sm:h-7 text-[#94e2ff] -rotate-12" />
              <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-[#ffd54f]" />
            </div>
            <span className="sg-title font-display text-xs sm:text-sm font-black text-white">
              مباراة مخصصة
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Primary Launch Button */}
      <div className="flex items-center justify-center pt-2 shrink-0">
        <button
          type="button"
          onClick={() => onLaunchPrimary(focusedMode)}
          className="sg-btn-yellow flex items-center justify-center gap-2.5 rounded-2xl px-10 py-2.5 sm:px-14 sm:py-3 font-display text-lg sm:text-2xl font-black hover:brightness-105 cursor-pointer"
        >
          <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-[#1f0e00]" />
          <span>العب الآن!</span>
        </button>
      </div>
    </div>
  );
};
