import React from 'react';
import { Award, Play, Plus, Shirt, Smile, Trophy, Users } from 'lucide-react';
import { type SquadMemberDisplay } from '../game/modes/types';
import { type PlayableModeId } from '../game/rules';
import { HeroArenaEmblem, ShopCartIcon } from './GameIcons';

export type PlayableMode = PlayableModeId;

interface LobbyOverlayProps {
  selectedMode: PlayableMode;
  claimableCount: number;
  squadMembers: SquadMemberDisplay[];
  invitesCount: number;
  activeEmoteIdx?: number | null;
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
  onPlay,
  onOpenShop,
  onOpenCloset,
  onOpenMissions,
  onOpenLeaderboard,
  onOpenSquad,
  onOpenEmoteWheel,
}) => {
  const filledCount = Math.min(4, Math.max(1, squadMembers.length));
  const hasEmptySlot = filledCount < 4;

  return (
    <div
      data-gp-scope="lobby"
      className="safe-lobby fixed inset-0 z-20 pointer-events-none flex flex-col justify-between sm:px-6"
    >
      {/* Top Center Emblem + Compact Side Rail */}
      <div className="relative flex items-start justify-between gap-2 sm:gap-4">
        {/* Centered Compact Title Banner (clean, zero clutter) */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 hidden sm:flex flex-col items-center">
          <div className="sg-panel flex items-center gap-2.5 rounded-2xl bg-gradient-to-b from-[#17429c]/95 to-[#0c2359]/95 backdrop-blur-sm px-5 py-1.5">
            <HeroArenaEmblem className="w-8 h-8 shrink-0" />
            <div className="text-center">
              <h1 className="sg-title font-display text-2xl font-black leading-none text-[#ffe047]">
                ساحة الأبطال
              </h1>
              <p className="text-[10px] font-black text-[#80e5ff] leading-tight mt-0.5">
                3 بطولات حماسية · 3D أرينا
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Compact Title */}
        <div className="sg-panel lobby-emblem-compact pointer-events-auto flex sm:hidden items-center gap-2 rounded-2xl bg-gradient-to-b from-[#17429c]/95 to-[#0c2359]/95 backdrop-blur-sm px-2.5 py-1.5">
          <HeroArenaEmblem className="w-7 h-7 shrink-0" />
          <h1 className="sg-title font-display text-base font-black leading-none text-[#ffe047]">
            ساحة الأبطال
          </h1>
        </div>

        {/* Compact Side Navigation Rail (subtle frosted frame so rail pops cleanly against bright stadium) */}
        <nav className="lobby-nav-compact pointer-events-auto flex flex-col gap-1.5 sm:gap-2 ms-auto sm:ms-0 rounded-2xl border border-white/15 bg-[#06132e]/35 p-1.5 backdrop-blur-sm shadow-[0_8px_24px_rgba(0,0,0,0.32)]">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            aria-label="المتجر"
            className="sg-btn-yellow flex items-center justify-center sm:justify-start gap-2 rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-black hover:brightness-105 transition-transform cursor-pointer"
          >
            <ShopCartIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="hidden sm:inline">المتجر</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCloset();
            }}
            aria-label="الخزنة"
            className="sg-btn-blue flex items-center justify-center sm:justify-start gap-2 rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-black hover:brightness-105 transition-transform cursor-pointer"
          >
            <Shirt className="w-4 h-4 text-white shrink-0" />
            <span className="hidden sm:inline">الخزنة</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMissions();
            }}
            aria-label="التحديات"
            className="sg-btn-purple relative flex items-center justify-center sm:justify-start gap-2 rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-black hover:brightness-105 transition-transform cursor-pointer"
          >
            <Award className="w-4 h-4 text-white shrink-0" />
            <span className="hidden sm:inline">التحديات</span>
            {claimableCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#081229] bg-[#ff3d3d] px-1 text-[10px] font-black text-white shadow">
                {claimableCount}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            aria-label="المتصدرين"
            className="sg-btn-green flex items-center justify-center sm:justify-start gap-2 rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-black hover:brightness-105 transition-transform cursor-pointer"
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">المتصدرين</span>
          </button>

          {onOpenEmoteWheel && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenEmoteWheel();
              }}
              aria-label="الرقصات"
              className="flex items-center justify-center sm:justify-start gap-2 rounded-2xl border-[2.5px] border-[#081229] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-black text-white shadow-[0_4px_0_#081229] hover:brightness-110 active:translate-y-0.5 transition-transform cursor-pointer"
            >
              <Smile className="w-4 h-4 text-white shrink-0" />
              <span className="hidden sm:inline">الرقصات</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSquad();
            }}
            aria-label="الأصدقاء"
            className="relative flex items-center justify-center sm:justify-start gap-2 rounded-2xl border-[2.5px] border-[#081229] bg-gradient-to-b from-[#1e3a8a] to-[#0f2559] px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-black text-white shadow-[0_4px_0_#081229] hover:brightness-115 active:translate-y-0.5 transition-transform cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#4ade80] shrink-0" />
            <span className="hidden sm:inline">الأصدقاء</span>
            {invitesCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#081229] bg-[#4ade80] px-1 text-[10px] font-black text-[#052411] shadow">
                {invitesCount}
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* Floating Subtle Blue "+" Invite Action above Empty Slot 3 Pad */}
      {hasEmptySlot && (
        <button
          type="button"
          tabIndex={-1}
          onClick={onOpenSquad}
          className="pointer-events-auto fixed left-[17%] sm:left-[24%] top-[36%] sm:top-[35%] flex flex-col items-center gap-1 group cursor-pointer"
          aria-label="ادعُ صديقاً"
        >
          <span className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 border-[#bae6fd] bg-[#0284c7]/80 text-white shadow-lg group-hover:bg-[#0ea5e9] group-hover:scale-105 transition">
            <Plus className="w-5 h-5 stroke-[3]" />
          </span>
          <span className="rounded-full bg-[#081229]/82 px-2 py-0.5 text-[10px] sm:text-[11px] font-black text-[#e0f2fe] shadow">
            إضافة صديق
          </span>
        </button>
      )}

      {/* Minimal Bottom Area: Compact Squad Readout + Giant Golden PLAY CTA ONLY */}
      <div className="flex items-end justify-end sm:justify-between gap-2.5">
        <div className="hidden sm:block" />
        <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            tabIndex={-1}
            onClick={onOpenSquad}
            className={`flex flex-col items-center justify-center rounded-2xl border-[3px] border-[#081229] backdrop-blur-sm px-3.5 py-2 text-white shadow-[0_5px_0_#081229,0_8px_20px_rgba(0,0,0,0.35)] active:translate-y-0.5 cursor-pointer ${
              hasEmptySlot
                ? 'bg-[#0e265c]/88 hover:bg-[#163a8c]'
                : 'bg-[#102c3e]/88 hover:bg-[#163d55]'
            }`}
          >
            <span className="text-[11px] sm:text-xs font-black text-[#80e5ff] leading-tight">
              {hasEmptySlot ? `الفريق: ${filledCount}/4` : 'الفريق مكتمل (4/4)'}
            </span>
            <span
              className={`text-[11px] font-extrabold leading-tight mt-0.5 ${
                hasEmptySlot ? 'text-[#ffd54f]' : 'text-[#86efac]'
              }`}
            >
              {hasEmptySlot ? 'دعوة' : 'إدارة الفريق'}
            </span>
          </button>

          <button
            type="button"
            data-start="true"
            data-gp-default="true"
            onClick={onPlay}
            className="sg-btn-yellow flex items-center justify-center gap-2.5 rounded-2xl px-8 py-3 sm:px-14 sm:py-4 font-display text-xl sm:text-3xl font-black hover:brightness-105 transition-all cursor-pointer shrink-0"
          >
            <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-[#1f0e00]" />
            <span dir="rtl">العب&#x200F;!</span>
          </button>
        </div>
      </div>
    </div>
  );
};
