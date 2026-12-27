import React from 'react';
import {
  Award,
  Home,
  Play,
  Plus,
  Shirt,
  ShoppingBag,
  Smile,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { type SquadMemberDisplay } from '../game/modes/types';
import { type PlayableModeId } from '../game/rules';

export type PlayableMode = PlayableModeId;

interface LobbyOverlayProps {
  selectedMode: PlayableMode;
  claimableCount: number;
  squadMembers: SquadMemberDisplay[];
  invitesCount: number;
  activeEmoteIdx?: number | null;
  controllerActive?: boolean;
  onPlay: () => void;
  onOpenShop: () => void;
  onOpenCloset: () => void;
  onOpenMissions: () => void;
  onOpenLeaderboard: () => void;
  onOpenSquad: () => void;
  onOpenEmoteWheel?: () => void;
  onStopEmote?: () => void;
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  claimableCount,
  squadMembers,
  invitesCount,
  controllerActive = false,
  onPlay,
  onOpenShop,
  onOpenCloset,
  onOpenMissions,
  onOpenLeaderboard,
  onOpenSquad,
  onOpenEmoteWheel,
}) => {
  const filledCount = Math.min(4, Math.max(1, squadMembers.length));
  const leftOccupied = squadMembers.some((m) => m.slotIndex === 1);
  const rightOccupied = squadMembers.some((m) => m.slotIndex === 2);
  const hasEmptySlot = filledCount < 4;

  return (
    <div
      dir="ltr"
      data-gp-scope="lobby"
      className="safe-lobby-hud fixed inset-0 z-20 pointer-events-none flex flex-col justify-end"
    >
      {/* Night Rooftop cinematic edge vignette */}
      <div className="lobby-vignette pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />

      {/* Dynamic Slot 1 (Left) Invite Marker */}
      {!leftOccupied && (
        <button
          type="button"
          tabIndex={-1}
          data-gp-nav="true"
          onClick={onOpenSquad}
          className="pointer-events-auto fixed left-[21%] sm:left-[24%] top-[43%] sm:top-[42%] flex flex-col items-center gap-1 group cursor-pointer"
          aria-label="إضافة صديق"
        >
          <span className="lg-glass flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-sky-300/60 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.35)] group-hover:bg-sky-500/30 group-hover:scale-105 transition">
            <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </span>
          <span className="rounded-md bg-[#070c18]/80 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-slate-100 whitespace-nowrap">
            إضافة صديق
          </span>
        </button>
      )}

      {/* Dynamic Slot 2 (Right) Empty Slot Marker */}
      {!rightOccupied && (
        <button
          type="button"
          tabIndex={-1}
          data-gp-nav="true"
          onClick={onOpenSquad}
          className="pointer-events-auto fixed right-[21%] sm:right-[24%] top-[43%] sm:top-[42%] flex flex-col items-center gap-1 group cursor-pointer"
          aria-label="مكان فارغ"
        >
          <span className="lg-glass flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-amber-300/50 text-amber-200/80 shadow-[0_0_18px_rgba(251,191,36,0.22)] group-hover:bg-amber-500/20 group-hover:scale-105 transition">
            <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <span className="rounded-md bg-[#070c18]/80 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-amber-100/90 whitespace-nowrap">
            مكان فارغ
          </span>
        </button>
      )}

      {/* Unified Bottom Dock Row */}
      <div className="relative z-10 flex items-end justify-between gap-2 sm:gap-3 w-full">
        {/* Bottom-Left: Quick Emotes & Friends Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenEmoteWheel && (
            <button
              type="button"
              tabIndex={-1}
              data-gp-nav="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenEmoteWheel();
              }}
              aria-label="الرقصات"
              title="الرقصات"
              className="lg-glass-btn flex h-10 sm:h-11 items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 text-xs font-bold text-slate-100 hover:text-white cursor-pointer"
            >
              <Smile className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="hidden lg:inline">الرقصات</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-gp-nav="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSquad();
            }}
            aria-label="الأصدقاء"
            title="الأصدقاء"
            className="lg-glass-btn relative flex h-10 sm:h-11 items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 text-xs font-bold text-slate-100 hover:text-white cursor-pointer"
          >
            <Users className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="hidden lg:inline">الأصدقاء</span>
            {invitesCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-black text-[#041d12] tabular-nums shadow">
                {invitesCount}
              </span>
            )}
          </button>
        </div>

        {/* Bottom-Center: Floating Dark Glass Pill Navigation Bar */}
        <nav
          dir="rtl"
          aria-label="التنقل الرئيسي"
          className="lg-glass lobby-dock-compact pointer-events-auto flex items-center gap-1 rounded-2xl p-1 sm:p-1.5 shrink-0"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-current="page"
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl bg-white/15 border border-amber-300/35 px-2.5 sm:px-3.5 text-xs font-bold text-amber-200 cursor-default"
          >
            <Home className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden lg:inline">الرئيسية</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-gp-nav="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCloset();
            }}
            aria-label="الخزنة"
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 text-xs font-bold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <Shirt className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">الخزنة</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-gp-nav="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            aria-label="المتجر"
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 text-xs font-bold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden lg:inline">المتجر</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-gp-nav="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMissions();
            }}
            aria-label="التحديات"
            className="relative flex h-9 sm:h-10 items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 text-xs font-bold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <Award className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">التحديات</span>
            {claimableCount > 0 && (
              <span className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white tabular-nums shadow">
                {claimableCount}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-gp-nav="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            aria-label="المتصدرين"
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 text-xs font-bold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">المتصدرين</span>
          </button>

          {controllerActive && (
            <div className="hidden sm:flex items-center gap-1 border-r border-white/15 pr-2 mr-1 text-[10px] font-black text-slate-300">
              <span className="rounded bg-white/15 px-1.5 py-0.5 text-amber-300">L1</span>
              <span className="rounded bg-white/15 px-1.5 py-0.5 text-amber-300">R1</span>
            </div>
          )}
        </nav>

        {/* Bottom-Right: Mode / Squad / PLAY Launch Card */}
        <div
          dir="rtl"
          className="lg-glass-strong pointer-events-auto flex flex-col gap-2 rounded-2xl p-2 sm:p-2.5 w-[176px] sm:w-[238px] shrink-0"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-black text-white leading-tight truncate">
                ساحة الأبطال
              </div>
              <div className="text-[10px] font-semibold text-sky-300/90 leading-tight truncate">
                3D Arena
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              data-gp-nav="true"
              onClick={onOpenSquad}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                hasEmptySlot
                  ? 'border-white/15 bg-white/[0.08] text-slate-100 hover:bg-white/15'
                  : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              }`}
              title={hasEmptySlot ? 'دعوة أصدقاء للفريق' : 'إدارة الفريق المكتمل'}
            >
              <Users className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">{filledCount}/4</span>
            </button>
          </div>

          <button
            type="button"
            data-start="true"
            data-gp-default="true"
            data-gp-nav="true"
            onClick={onPlay}
            className="lg-cta-primary flex w-full items-center justify-center gap-2 rounded-xl py-2 sm:py-2.5 font-display text-base sm:text-xl font-black cursor-pointer"
          >
            <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#1b1200] stroke-[#1b1200]" />
            <span dir="rtl">العب&#x200F;!</span>
            {controllerActive && (
              <span className="rounded-full bg-[#1b1200]/20 px-1.5 py-0.5 text-[10px] font-black text-[#1b1200]">
                X
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
