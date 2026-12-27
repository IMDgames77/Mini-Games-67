import React, { useEffect, useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Cloud,
  Maximize2,
  Minimize2,
  Pause,
  Settings,
} from 'lucide-react';
import { getLevelInfo, type GameMode, type PlayerSaveData } from '../game/rules';
import { subscribeAnyGlbSkinReady } from '../game/glbRigAdapter';
import { subscribeAnyGlbHatReady } from '../game/glbHatAdapter';
import { getSkinAvatar, invalidateAllThumbnails } from '../game/thumbnails';
import { CoinIcon, GemIcon, GoogleLogoIcon } from './GameIcons';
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
  onTogglePause,
}) => {
  const inMatch = mode !== 'LOBBY';
  const [glbRev, setGlbRev] = useState(0);

  useEffect(() => {
    const refresh = () => {
      invalidateAllThumbnails();
      setGlbRev((v) => v + 1);
    };
    const u1 = subscribeAnyGlbSkinReady(refresh);
    const u2 = subscribeAnyGlbHatReady(refresh);
    return () => {
      u1();
      u2();
    };
  }, []);

  const avatarUrl = useMemo(() => {
    if (inMatch || hidden) return null;
    void glbRev;
    return getSkinAvatar(save.sk, { guardMaskShape: save.guardMaskShape, hat: save.hat });
  }, [inMatch, hidden, save.sk, save.hat, save.guardMaskShape, glbRev]);

  if (hidden) return null;

  const { level, progressPct } = getLevelInfo(save.xp);

  return (
    <header
      dir="ltr"
      data-gp-scope={!inMatch ? 'lobby' : undefined}
      className="safe-header fixed inset-x-0 top-0 z-30 flex flex-nowrap items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-2.5 pointer-events-none"
    >
      {!inMatch ? (
        <>
          {/* Visual Left: Settings, Fullscreen & Upgraded Player Banner (Audio toggle moved inside Settings) */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 pointer-events-auto min-w-0">
            <button
              type="button"
              tabIndex={-1}
              data-gp-nav="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="lg-glass-btn flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-slate-200 hover:text-white cursor-pointer shrink-0"
              aria-label="الإعدادات"
              title="الإعدادات"
            >
              <Settings className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </button>

            {canToggleFullscreen && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleFullscreen();
                }}
                className="lg-glass-btn hidden sm:flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-slate-200 hover:text-white cursor-pointer shrink-0"
                aria-label={isFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة'}
                title={isFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة'}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-amber-300" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-slate-300" />
                )}
              </button>
            )}

            {/* Upgraded Player Banner (Square Avatar + Name + Level Badge + XP Bar) */}
            <button
              type="button"
              tabIndex={-1}
              dir="ltr"
              data-gp-nav="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPlayerCard();
              }}
              className="lg-glass flex items-center gap-2 sm:gap-2.5 rounded-xl pl-1.5 pr-2.5 py-1 sm:pr-3 hover:border-amber-300/40 hover:bg-white/[0.08] transition-colors cursor-pointer min-w-0 shrink-0"
              title={`الملف الشخصي · المستوى ${level} (${progressPct}%)`}
            >
              <div className="relative h-8 w-8 sm:h-9 sm:w-9 shrink-0 overflow-hidden rounded-lg border border-amber-300/50 bg-gradient-to-b from-slate-800 to-slate-950">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={save.displayName}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[11px] font-black text-amber-300">
                    {save.displayName.slice(0, 2)}
                  </div>
                )}
              </div>

              <div className="flex flex-col items-start min-w-0 max-w-[96px] sm:max-w-[136px]">
                <span className="w-full truncate text-left text-[11px] sm:text-xs font-extrabold leading-tight text-white">
                  {save.displayName}
                </span>
                <div className="mt-1 flex items-center gap-1.5 w-full">
                  <span className="text-[9px] font-bold text-slate-400 leading-none">XP</span>
                  <div className="h-1.5 flex-1 min-w-[44px] sm:min-w-[68px] rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <span className="flex h-6 sm:h-7 items-center justify-center rounded-md bg-gradient-to-b from-amber-400/30 to-amber-600/25 border border-amber-300/45 px-1.5 sm:px-2 text-[10px] sm:text-[11px] font-black tabular-nums text-amber-200 shrink-0">
                LV.{level}
              </span>

              {user && <Cloud className="hidden md:block w-3.5 h-3.5 text-emerald-400 shrink-0" />}
            </button>

            {!user && (
              <button
                type="button"
                tabIndex={-1}
                disabled={authLoading}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onGoogleSignIn();
                }}
                className="lg-glass-btn hidden md:flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-bold text-slate-200 hover:text-white cursor-pointer disabled:opacity-60 shrink-0"
                title="حفظ التقدم سحابياً"
              >
                <GoogleLogoIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{authLoading ? 'جارٍ...' : 'حفظ سحابي'}</span>
              </button>
            )}
          </div>

          {/* Open Center */}
          <div className="flex-1" />

          {/* Visual Right: Gems & Coins */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
            <PWAInstallButton variant="topbar" />

            <div className="lg-glass flex items-center gap-1.5 sm:gap-2 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shrink-0">
              <GemIcon className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-black tabular-nums text-fuchsia-200">
                {save.gems.toLocaleString('en-US')}
              </span>
            </div>

            <div className="lg-glass flex items-center gap-1.5 sm:gap-2 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shrink-0">
              <CoinIcon className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-black tabular-nums text-amber-200">
                {save.coins.toLocaleString('en-US')}
              </span>
            </div>
          </div>
        </>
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
            className="lg-glass-btn flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl text-white hover:bg-white/15 active:translate-y-0.5 transition-all cursor-pointer"
            aria-label="إيقاف مؤقت"
            title="إيقاف مؤقت (P / Esc)"
          >
            <Pause className="w-5 h-5 text-white fill-white/15" />
          </button>
        </div>
      )}
    </header>
  );
};
