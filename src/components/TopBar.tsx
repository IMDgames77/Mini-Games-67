import React from 'react';
import { type User } from 'firebase/auth';
import {
  Maximize2,
  Minimize2,
  Pause,
  Settings,
  Volume2,
  VolumeX,
  Cloud,
  User as UserIcon,
} from 'lucide-react';
import { getLevelInfo, type GameMode, type PlayerSaveData } from '../game/rules';
import { CoinIcon, GemIcon, StarIcon, GoogleLogoIcon } from './GameIcons';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  save: PlayerSaveData;
  mode: GameMode;
  user: User | null;
  authLoading: boolean;
  isFullscreen: boolean;
  canToggleFullscreen?: boolean;
  hidden?: boolean;
  onToggleFullscreen: () => void;
  onGoogleSignIn: () => void;
  onOpenPlayerCard: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onTogglePause: () => void;
  onRestartMode?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  save,
  mode,
  user,
  authLoading,
  isFullscreen,
  canToggleFullscreen = true,
  hidden = false,
  onToggleFullscreen,
  onGoogleSignIn,
  onOpenPlayerCard,
  onOpenSettings,
  onToggleSound,
  onTogglePause,
}) => {
  if (hidden) return null;

  const { level, progressPct } = getLevelInfo(save.xp);
  const inMatch = mode !== 'LOBBY';

  return (
    <header
      data-gp-scope={!inMatch ? 'lobby' : undefined}
      className="safe-header fixed inset-x-0 top-0 z-30 flex flex-nowrap items-center justify-between gap-1 py-1.5 sm:gap-2 sm:px-5 sm:py-2.5 pointer-events-none"
    >
      {/* Lobby Top-Start (Right in RTL): Clickable Player Card + Coins + Gems */}
      {!inMatch ? (
        <div className="flex flex-nowrap items-center gap-1 sm:gap-2 pointer-events-auto min-w-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPlayerCard();
            }}
            className="flex items-center gap-1 sm:gap-1.5 rounded-2xl border-[3px] border-[#081229] bg-[#0d2254] px-2 py-1 sm:px-3.5 sm:py-1.5 shadow-[0_4px_0_#081229] shrink-0 hover:bg-[#143275] transition-colors cursor-pointer"
            title={`بطاقة اللاعب · المستوى ${level} (${progressPct}%)`}
          >
            <StarIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="text-[11px] sm:text-sm font-black tabular-nums text-[#ffd54f]">{level}</span>
            <span className="hidden md:inline max-w-[96px] truncate text-xs font-black text-white">
              {save.displayName}
            </span>
            <div className="hidden xs:block sm:block w-6 sm:w-14 h-2 rounded-full border border-[#081229] bg-[#07112b] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ffe047] to-[#ff8f00] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </button>

          <div className="flex items-center gap-1 rounded-2xl border-[3px] border-[#081229] bg-[#0d2254] px-2 py-1 sm:px-3 sm:py-1.5 shadow-[0_4px_0_#081229] shrink-0">
            <CoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="text-[11px] sm:text-sm font-black tabular-nums text-[#ffe082]">
              {save.coins.toLocaleString('en-US')}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-2xl border-[3px] border-[#081229] bg-[#0d2254] px-2 py-1 sm:px-3 sm:py-1.5 shadow-[0_4px_0_#081229] shrink-0">
            <GemIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="text-[11px] sm:text-sm font-black tabular-nums text-[#f8bbd0]">
              {save.gems.toLocaleString('en-US')}
            </span>
          </div>
        </div>
      ) : (
        /* In-Match Minimal HUD: ONLY the Pause button */
        <div className="flex flex-nowrap items-center pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            data-testid="inmatch-pause-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border-[3px] border-[#081229] bg-[#0d2254]/90 backdrop-blur-sm text-white hover:bg-[#17367d] active:translate-y-0.5 transition-all shadow-[0_4px_0_#081229,0_8px_18px_rgba(0,0,0,0.35)] cursor-pointer"
            aria-label="إيقاف مؤقت"
            title="إيقاف مؤقت (P / Esc)"
          >
            <Pause className="w-5 h-5 text-white fill-white/15" />
          </button>
        </div>
      )}

      {/* Lobby End (Left in RTL) */}
      {!inMatch && (
        <div className="flex flex-nowrap items-center gap-1 sm:gap-2 pointer-events-auto shrink-0">
          <PWAInstallButton variant="topbar" />

          {user ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPlayerCard();
              }}
              className="hidden sm:flex items-center gap-2 rounded-2xl border-[3px] border-[#081229] bg-[#0d2254] px-3 py-1.5 text-xs font-black text-white hover:bg-[#17367d] transition-colors shadow-[0_4px_0_#081229] cursor-pointer"
              title="الملف السحابي"
            >
              <Cloud className="w-4 h-4 text-[#4ade80]" />
              <span className="max-w-[100px] truncate">{save.displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              disabled={authLoading}
              onClick={(e) => {
                e.currentTarget.blur();
                onGoogleSignIn();
              }}
              className="flex items-center gap-1 rounded-2xl border-[3px] border-[#081229] bg-[#0d2254] px-2 py-1 sm:px-3 sm:py-1.5 text-xs font-black text-white hover:bg-[#17367d] transition-colors shadow-[0_4px_0_#081229] cursor-pointer disabled:opacity-60"
              title="حفظ التقدم سحابياً والمنافسة في لوحة الصدارة"
            >
              <GoogleLogoIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">{authLoading ? 'جارٍ...' : 'حفظ سحابي'}</span>
              <UserIcon className="w-3.5 h-3.5 sm:hidden" />
            </button>
          )}

          {canToggleFullscreen && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-[3px] border-[#081229] bg-[#0d2254] text-white hover:bg-[#17367d] transition-colors shadow-[0_4px_0_#081229] cursor-pointer"
              aria-label={isFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة'}
              title={isFullscreen ? 'تصغير الشاشة' : 'تكبير الشاشة (ملء الشاشة)'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-[#ffd54f]" />
              ) : (
                <Maximize2 className="w-4 h-4 text-[#9be7ff]" />
              )}
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-[3px] border-[#081229] bg-[#0d2254] text-white hover:bg-[#17367d] transition-colors shadow-[0_4px_0_#081229] cursor-pointer"
            aria-label={save.snd ? 'كتم الصوت' : 'تشغيل الصوت'}
            title="الصوت (M)"
          >
            {save.snd ? <Volume2 className="w-4 h-4 text-[#7ee8fa]" /> : <VolumeX className="w-4 h-4 text-[#ff6b6b]" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-[3px] border-[#081229] bg-[#0d2254] text-white hover:bg-[#17367d] transition-colors shadow-[0_4px_0_#081229] cursor-pointer"
            aria-label="الإعدادات"
            title="الإعدادات"
          >
            <Settings className="w-4 h-4 text-[#cfd8dc]" />
          </button>
        </div>
      )}
    </header>
  );
};
