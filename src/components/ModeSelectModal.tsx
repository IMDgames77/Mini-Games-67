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
        const dir = e.key === 'ArrowLeft' ? 1 : -1;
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
    badgeCls: string;
  }> = [
    {
      id: 'RACING',
      title: 'سباق الكارت',
      subtitle: 'انجراف وتيربو وقنابل',
      image: kartPoster,
      accentRing: 'border-amber-400/80 shadow-[0_0_28px_rgba(245,158,11,0.28)]',
      badgeCls: 'from-amber-400 to-orange-500 text-slate-950',
    },
    {
      id: 'LONEWOLF',
      title: 'كلاش سكواد 4v4',
      subtitle: '4 ضد 4 • 7 جولات',
      image: clashPoster,
      accentRing: 'border-rose-400/80 shadow-[0_0_28px_rgba(244,63,94,0.28)]',
      badgeCls: 'from-rose-500 to-red-600 text-white',
    },
    {
      id: 'HEADBALL',
      title: 'سوبر سوكر',
      subtitle: 'كرة رأس وقدرات خارقة',
      image: soccerPoster,
      accentRing: 'border-sky-400/80 shadow-[0_0_28px_rgba(56,189,248,0.28)]',
      badgeCls: 'from-sky-400 to-blue-600 text-slate-950',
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
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto arena-scroll bg-[#040914]/92 backdrop-blur-xl px-3 py-2.5 sm:px-8 sm:py-4"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Top Dark Glass Header */}
      <div className="relative flex items-center justify-between gap-2 pb-2 shrink-0 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white tracking-tight">
            اختيار الطور
          </h2>
          <span className="hidden sm:inline rounded-md border border-white/12 bg-white/6 px-2 py-0.5 text-[11px] font-bold text-slate-300">
            3D Arena
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg-glass-btn flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold text-slate-100 hover:text-amber-300 cursor-pointer"
        >
          {showEscBadge && (
            <span className="hidden sm:inline rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
              ESC
            </span>
          )}
          <span>رجوع</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Main Selection Grid */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-3 sm:gap-4 py-2">
        <div className="grid w-full grid-cols-3 gap-2.5 sm:gap-5 items-stretch">
          {posters.map((p) => {
            const isSelected = focusedMode === p.id;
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
                className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-[#070f20] transition-all cursor-pointer select-none aspect-[3/3.35] sm:aspect-[3/2.95] ${
                  isSelected
                    ? `${p.accentRing} scale-[1.02] z-10`
                    : 'border-white/12 hover:border-white/28 opacity-88 hover:opacity-100'
                }`}
              >
                <img
                  src={p.image}
                  alt={p.title}
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#040914] via-[#040914]/84 to-transparent pointer-events-none" />

                {isSelected && (
                  <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full border border-emerald-200/70 bg-emerald-500 text-white shadow-lg">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}

                <div className="relative mt-auto flex flex-col items-center gap-1 p-2.5 sm:p-4 text-center z-10">
                  <span className="font-display text-sm sm:text-xl font-extrabold text-white leading-tight drop-shadow">
                    {p.title}
                  </span>
                  <span className="text-[10px] sm:text-xs font-semibold text-slate-300 leading-tight">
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
                    className={`mt-1.5 flex w-full max-w-[160px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b ${p.badgeCls} py-1.5 text-[11px] sm:text-sm font-extrabold shadow-md hover:brightness-110 active:translate-y-px cursor-pointer`}
                  >
                    <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                    <span>دخول</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sleek Glass Match & Arena Bar */}
        <div className="lg-glass flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-2 w-full max-w-4xl">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {(
              [
                ['solo', 'ضد الذكاء', Bot],
                ['local2p', connectedPadCount >= 2 ? `لاعبان (${connectedPadCount} يد)` : 'لاعبان', Users],
                ['online', 'أونلاين', Globe],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSoccerMatchType(key)}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  soccerMatchType === key
                    ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="hidden sm:block h-4 w-px bg-white/15" />
          <div className="flex flex-wrap items-center justify-center gap-1">
            <span className="text-[11px] font-bold text-slate-400 px-1">الملعب</span>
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
                className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  soccerArena === key
                    ? 'border-sky-300/60 bg-sky-400/20 text-sky-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Modes Row */}
        <div className="grid w-full max-w-4xl grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          {[
            { label: 'عراك الأبطال', img: brawlCard, onClick: onLaunchBrawl },
            { label: 'وضع التدريب', img: trainingCard, onClick: onLaunchTraining },
            { label: 'مباراة روبوتات', img: botsCard, onClick: onLaunchBots },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="group relative h-20 sm:h-24 overflow-hidden rounded-2xl border border-white/12 bg-[#0b1326] hover:border-amber-300/50 transition cursor-pointer"
            >
              <img
                src={item.img}
                alt={item.label}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-85"
              />
              <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#040914] to-transparent" />
              <span className="absolute inset-x-2 bottom-2 font-display text-xs sm:text-sm font-bold text-white drop-shadow">
                {item.label}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={onOpenCustom}
            className="lg-glass-btn group relative h-20 sm:h-24 overflow-hidden rounded-2xl flex flex-col items-center justify-center gap-1.5 hover:border-sky-300/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-amber-300">
              <Wrench className="w-5 h-5 text-sky-300 -rotate-12" />
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <span className="font-display text-xs sm:text-sm font-bold text-white">
              مباراة مخصصة
            </span>
          </button>
        </div>
      </div>

      {/* Primary Action CTA */}
      <div className="flex items-center justify-center pt-2 shrink-0">
        <button
          type="button"
          onClick={() => onLaunchPrimary(focusedMode)}
          className="lg-cta-primary flex items-center justify-center gap-2.5 rounded-2xl px-12 py-2.5 sm:px-16 sm:py-3 font-display text-base sm:text-xl font-extrabold cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>العب الآن</span>
        </button>
      </div>
    </div>
  );
};
