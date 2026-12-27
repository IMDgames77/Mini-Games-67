import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Flame,
  Globe,
  Heart,
  HeartPulse,
  Music,
  Shield,
  ShoppingCart,
  Smile,
  Snowflake,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { EMOTES, formatTimerMMSS, SOCCER_QUICK_CHATS, type GameMode, type SoccerQuickChatId } from '../game/rules';
import { type FloatingDamagePop, type HudSnapshot } from '../game/modes/types';
import { resolveSoccerBannerPriority } from '../game/soccerNet';
import { CheckeredFlagIcon, KartBombIcon, RacerAvatarBadge, SoccerEmoteIcon } from './GameIcons';

interface GameHudProps {
  mode: GameMode;
  visible?: boolean;
  hud: HudSnapshot;
  bannerMsg: string | null;
  floatingPops: FloatingDamagePop[];
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  bigMapRef?: React.RefObject<HTMLCanvasElement | null>;
  bigMapOpen?: boolean;
  onToggleBigMap?: () => void;
  showKbHints?: boolean;
  onSelectWeapon?: (idx: number) => void;
  onTriggerQuickChat?: (qc: SoccerQuickChatId) => void;
  onToggleClashShop?: () => void;
  onBuyClashItem?: (itemId: string) => void;
  onHoldRevive?: (active: boolean) => void;
  onSpectatePrev?: () => void;
  onSpectateNext?: () => void;
  onSpectateLike?: () => void;
  onSpectateEmote?: (em: 'clap' | 'fire' | 'laugh' | 'shield') => void;
  onOpenEmoteWheel?: () => void;
  onStopEmote?: () => void;
}

const WEAPON_KEYS = ['[1]', '[2]', '[3]', '[4]', '[5]', '[6]'];
const QUICK_CHAT_LIST = Object.values(SOCCER_QUICK_CHATS);

const SPEED_LINE_ANGLES = [
  0, 18, 36, 54, 72, 90, 108, 126, 144, 162, 180, 198, 216, 234, 252, 270, 288, 306, 324, 342,
];

function WeaponSilhouette({ wepIdx, className = 'w-14 h-7' }: { wepIdx: number; className?: string }) {
  if (wepIdx === 0) {
    // G18-S Tactical Pistol
    return (
      <svg viewBox="0 0 80 36" className={className} fill="currentColor" aria-hidden="true">
        <path d="M18 10h42v9H38l-3 14h-10l2-14h-9z" />
        <rect x="20" y="7" width="38" height="3" rx="1" opacity="0.7" />
      </svg>
    );
  }
  if (wepIdx === 1) {
    // MP5 SMG
    return (
      <svg viewBox="0 0 80 36" className={className} fill="currentColor" aria-hidden="true">
        <path d="M8 14h52v7H46l3 11h-6l-4-11h-9l-3 11h-7l2-11H8z" />
        <rect x="60" y="15.5" width="12" height="3.5" rx="1" />
        <rect x="28" y="9" width="14" height="4" rx="1" opacity="0.75" />
      </svg>
    );
  }
  if (wepIdx === 2) {
    // M1014 Shotgun
    return (
      <svg viewBox="0 0 80 36" className={className} fill="currentColor" aria-hidden="true">
        <path d="M6 19l12-6h54v5H36l-4 10h-8l2-9H16l-6 5z" />
        <rect x="44" y="18" width="18" height="4" rx="1" opacity="0.75" />
      </svg>
    );
  }
  if (wepIdx === 3) {
    // AWM Sniper
    return (
      <svg viewBox="0 0 80 36" className={className} fill="currentColor" aria-hidden="true">
        <path d="M4 17h18l5-3h26v4h23v3H46l-4 9h-6l2-9H26l-6 5H6l-2-4z" />
        <rect x="27" y="8" width="21" height="4.5" rx="1.5" opacity="0.85" />
      </svg>
    );
  }
  if (wepIdx === 5) {
    // PLASMA-X Futuristic Rifle
    return (
      <svg viewBox="0 0 80 36" className={className} fill="currentColor" aria-hidden="true">
        <path d="M8 13h50l14 4-6 6H48l-3 8h-8l1-8H24l-5 6h-7l3-8H8z" />
        <circle cx="48" cy="17.5" r="3" opacity="0.45" />
      </svg>
    );
  }
  // SCAR-L Assault Rifle
  return (
    <svg viewBox="0 0 80 36" className={className} fill="currentColor" aria-hidden="true">
      <path d="M6 14h54v6H46l4 11h-6l-4-11h-10l-2 10h-8l2-10H14l-5 5H4z" />
      <rect x="60" y="15.5" width="13" height="3" rx="1" />
      <rect x="26" y="10" width="16" height="3.5" rx="1" opacity="0.8" />
    </svg>
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  mode,
  visible = true,
  hud,
  bannerMsg,
  floatingPops,
  minimapRef,
  bigMapRef,
  bigMapOpen = false,
  onToggleBigMap,
  showKbHints = true,
  onSelectWeapon,
  onTriggerQuickChat,
  onToggleClashShop,
  onBuyClashItem,
  onHoldRevive,
  onSpectatePrev,
  onSpectateNext,
  onSpectateLike,
  onSpectateEmote,
  onOpenEmoteWheel,
  onStopEmote,
}) => {
  const [selectedShopId, setSelectedShopId] = React.useState<string>('mp5');
  const [scoreboardOpen, setScoreboardOpen] = React.useState(false);

  React.useEffect(() => {
    if (hud?.mode !== 'LONEWOLF') {
      setScoreboardOpen(false);
    }
  }, [hud?.mode]);

  return (
    <div className={`fixed inset-0 z-20 pointer-events-none overflow-hidden ${!visible || mode === 'LOBBY' ? 'hidden' : 'block'}`}>
      {visible && (
        <>
      {/* Radial Speed Lines Overlay when Boosting in Kart Race */}
      {hud?.mode === 'RACING' && hud.boostActive && (
        <svg
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          className="fixed inset-0 w-full h-full pointer-events-none opacity-65"
          aria-hidden="true"
        >
          {SPEED_LINE_ANGLES.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const rInner = idx % 2 === 0 ? 310 : 345;
            const rOuter = 680;
            const x1 = 500 + Math.cos(rad) * rInner;
            const y1 = 300 + Math.sin(rad) * rInner * 0.68;
            const x2 = 500 + Math.cos(rad) * rOuter;
            const y2 = 300 + Math.sin(rad) * rOuter * 0.68;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(255,255,255,0.68)"
                strokeWidth={idx % 2 === 0 ? '3.5' : '2'}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      )}

      {/* Banner Toast (suppressed during Soccer GOAL / Winner celebration to prevent overlap) */}
      {bannerMsg &&
        !(
          hud?.mode === 'HEADBALL' &&
          (hud.goalCelebration || hud.winnerCelebration || hud.myFrozen || hud.p2Frozen)
        ) && (
          <div
            key={bannerMsg}
            className="anim-banner fixed left-1/2 top-24 sm:top-[6.25rem] z-30 rounded-2xl border-2 border-[#ffd54f] bg-[#0e172f]/95 px-5 py-1.5 font-display text-sm sm:text-lg font-black text-[#ffd54f] shadow-2xl whitespace-nowrap"
          >
            {bannerMsg}
          </div>
        )}

      {/* Floating Damage Numbers (Lone Wolf) */}
      {floatingPops.map((pop) => (
        <div
          key={pop.id}
          className="anim-dmg fixed z-20 font-display text-base sm:text-lg font-black txt-stroke pointer-events-none"
          style={{ left: pop.x, top: pop.y, color: pop.color }}
        >
          {pop.text}
        </div>
      ))}

      {/* SUPER SOCCER HUD */}
      {hud?.mode === 'HEADBALL' && (
        <>
          {/* Split Red / Metallic Slate / Royal Blue Top Scoreboard (forced LTR matches 3D left=player1, right=player2/AI) */}
          <div
            dir="ltr"
            style={{ direction: 'ltr' }}
            className="fixed left-1/2 sm:left-2.5 md:left-1/2 top-11 sm:top-1.5 -translate-x-1/2 sm:translate-x-0 md:-translate-x-1/2 scale-95 origin-top sm:origin-top-left md:origin-top flex flex-row items-stretch rounded-xl border-2 border-white/30 bg-[#0f172a] shadow-[0_5px_0_#081229,0_10px_22px_rgba(0,0,0,0.5)] overflow-hidden"
          >
            {/* Left Crimson Red Player Side */}
            <div className="flex flex-row items-center gap-1.5 bg-gradient-to-b from-[#e11d48] to-[#9f1239] px-2.5 sm:px-3 py-1 border-r border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
              <span className="h-3 w-3 rounded-full border border-white/85 shadow-sm" style={{ backgroundColor: hud.myColor }} />
              <span className="max-w-18 truncate text-[11px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                {hud.p1Name || 'أنت'}
              </span>
              <span className="font-display text-xl sm:text-2xl font-black tabular-nums text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.5)]">
                {hud.myScore}
              </span>
            </div>

            {/* Center Dark Metallic Slate Timer */}
            <div className="flex flex-col items-center justify-center bg-gradient-to-b from-[#334155] to-[#1e293b] px-2.5 sm:px-3 py-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
              {hud.golden ? (
                <span className="rounded-md bg-[#ffd54f] px-2 py-0.5 text-[10px] font-black text-[#2a1500]">
                  هدف ذهبي!
                </span>
              ) : (
                <span
                  className={`font-display text-base sm:text-lg font-black tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)] ${
                    hud.timeLeft <= 10 ? 'text-[#ff5252] animate-pulse' : 'text-[#ffd54f]'
                  }`}
                >
                  {formatTimerMMSS(hud.timeLeft)}
                </span>
              )}
            </div>

            {/* Right Royal Blue AI / P2 / Remote Opponent Side */}
            <div className="flex flex-row items-center gap-1.5 bg-gradient-to-b from-[#0284c7] to-[#1e40af] px-2.5 sm:px-3 py-1 border-l border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
              <span className="font-display text-xl sm:text-2xl font-black tabular-nums text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.5)]">
                {hud.aiScore}
              </span>
              <span className="max-w-18 truncate text-[11px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                {hud.matchType && hud.matchType !== 'solo' ? hud.aiName : 'الخصم'}
              </span>
              <span className="h-3 w-3 rounded-full border border-white/85 shadow-sm" style={{ backgroundColor: hud.aiColor }} />
            </div>
          </div>

          {/* Unified Single-Slot Priority Status & Celebration Overlay (zero stacking) */}
          {(() => {
            const slot = resolveSoccerBannerPriority({
              hasWinnerCelebration: Boolean(hud.winnerCelebration),
              hasGoalCelebration: Boolean(hud.goalCelebration),
              isFrozen: Boolean(hud.myFrozen || hud.p2Frozen),
              hasPowerLabel: Boolean(hud.activePowerLabel),
            });
            const frozenSec = hud.myFrozen
              ? Math.max(0, hud.myFrozenSec ?? 0)
              : Math.max(0, hud.p2FrozenSec ?? 0);

            return (
              <>
                {(hud.streakCount >= 3 ||
                  slot === 'frozen' ||
                  slot === 'power' ||
                  hud.roomCode ||
                  hud.onlineStatus === 'disconnected') && (
                  <div className="fixed left-1/2 top-[96px] sm:top-[3.6rem] -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 pointer-events-none">
                    {hud.roomCode && (
                      <span className="flex items-center gap-1 rounded-full border border-[#38bdf8] bg-[#08223d]/95 px-2.5 py-0.5 text-[10px] font-black text-[#80e5ff] shadow">
                        <Globe className="w-3 h-3 shrink-0" />
                        <span>{hud.roomCode}</span>
                        {hud.onlineTransport && (
                          <span className="rounded bg-[#0284c7]/55 px-1 py-0.2 text-[9px] text-white flex items-center gap-0.5">
                            <Wifi className="w-2.5 h-2.5" />
                            {hud.onlineTransport === 'p2p' ? 'P2P' : 'سحابي'}
                            {typeof hud.onlinePingMs === 'number' && hud.onlinePingMs > 0 ? ` ${hud.onlinePingMs}ms` : ''}
                          </span>
                        )}
                      </span>
                    )}
                    {hud.onlineStatus === 'disconnected' && (
                      <span className="flex items-center gap-1 rounded-full border border-[#ff5252] bg-[#360a14]/95 px-2.5 py-0.5 text-[10px] font-black text-[#ff8a80] shadow">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>انقطع اتصال الخصم</span>
                      </span>
                    )}
                    {hud.streakCount >= 3 && hud.matchType === 'solo' && slot === 'none' && (
                      <span className="flex items-center gap-1 rounded-full border border-[#ff9800] bg-[#2a1200]/95 px-2.5 py-0.5 text-[10px] font-black text-[#ffd54f] shadow">
                        <Flame className="w-3 h-3 text-[#ff9800] shrink-0" />
                        <span>سلسلة ×{hud.streakCount} (+50%)</span>
                      </span>
                    )}
                    {slot === 'power' && hud.activePowerLabel && (
                      <span className="flex items-center gap-1 rounded-full border border-[#4ade80] bg-[#062b16]/95 px-3 py-0.5 text-[10px] font-black text-[#86efac] shadow">
                        <Zap className="w-3 h-3 shrink-0" />
                        <span>{hud.activePowerLabel}</span>
                      </span>
                    )}
                    {slot === 'frozen' && (
                      <span className="flex items-center gap-1.5 rounded-full border border-[#38bdf8] bg-[#082f49]/95 px-3 py-0.5 text-[11px] font-black text-[#bae6fd] shadow">
                        <Snowflake className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {hud.myFrozen ? 'تجميد! اضغط للتحرر' : 'المنافس متجمد'}
                          {frozenSec > 0 ? ` · ${frozenSec.toFixed(1)}ث` : ''}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                {/* Compact Goal Celebration Overlay (positioned cleanly clear of Pause button & scoreboard) */}
                {slot === 'goal' && hud.goalCelebration && (
                  <div
                    key={`goal-celeb-${hud.goalCelebration.seq}`}
                    className="anim-pop fixed inset-x-0 top-[6.6rem] sm:top-[4.7rem] z-25 flex flex-col items-center pointer-events-none px-4"
                  >
                    <div
                      className={`relative flex flex-row items-center gap-2.5 rounded-2xl border-2 px-4 sm:px-6 py-1.5 sm:py-2 shadow-[0_8px_24px_rgba(0,0,0,0.55)] ${
                        hud.goalCelebration.teamColor === 'blue'
                          ? 'border-[#7dd3fc] bg-gradient-to-r from-[#0c4a6e]/94 via-[#0284c7]/94 to-[#1e3a8a]/94'
                          : 'border-[#fda4af] bg-gradient-to-r from-[#881337]/94 via-[#e11d48]/94 to-[#9f1239]/94'
                      }`}
                    >
                      <SoccerEmoteIcon id="fire" className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 drop-shadow" />
                      <span
                        className="font-display text-lg sm:text-2xl font-black tracking-wide text-[#ffd54f]"
                        style={{
                          WebkitTextStroke: '1px #240f00',
                          textShadow: '0 2px 0 rgba(0,0,0,0.55)',
                        }}
                      >
                        هدف! GOAL!
                      </span>
                      <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-black text-white border border-white/25">
                        {hud.goalCelebration.scorerName}
                      </span>
                      <span className="rounded-full bg-[#ffd54f] px-2 py-0.5 text-[11px] font-black text-[#1f1200] tabular-nums shadow">
                        {hud.goalCelebration.shotKmh} كم/س
                      </span>
                    </div>
                  </div>
                )}
              </>
            );
          })()}

          {/* Iconic Winner Celebration Badge (SIIUUU / 304 / SAMBA) */}
          {hud.winnerCelebration && (
            <div
              key={`win-celeb-${hud.winnerCelebration}`}
              className="anim-pop fixed inset-x-0 top-20 sm:top-16 z-30 flex justify-center pointer-events-none px-3"
            >
              <div className="flex items-center gap-2.5 rounded-3xl border-[3px] border-[#fef08a] bg-gradient-to-r from-[#1e3a8a]/95 via-[#0284c7]/95 to-[#1e3a8a]/95 px-7 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
                <SoccerEmoteIcon id="cheer" className="w-7 h-7 shrink-0" />
                <span
                  dir="ltr"
                  className="font-display text-2xl sm:text-4xl font-black tracking-wider text-[#ffd54f]"
                  style={{
                    WebkitTextStroke: '1.5px #240f00',
                    textShadow: '0 3px 0 rgba(0,0,0,0.55)',
                  }}
                >
                  {hud.winnerCelebration === 'sui'
                    ? 'SIIUUU!'
                    : hud.winnerCelebration === 'yamal'
                      ? '304!'
                      : 'SAMBA!'}
                </span>
                <SoccerEmoteIcon id="fire" className="w-7 h-7 shrink-0" />
              </div>
            </div>
          )}

          {/* Rocket-League Quick-Chat Bar (1-4 or Gamepad D-Pad) + Custom Game-Themed SVG Bubbles */}
          <div className="pointer-events-auto fixed left-2 top-[96px] sm:left-3 sm:top-14 flex items-center gap-1 rounded-full border-2 border-white/25 bg-[#0b1224]/95 px-1.5 py-1 shadow-xl">
            {QUICK_CHAT_LIST.map((qc) => (
              <button
                key={qc.id}
                type="button"
                title={`${qc.label} [${qc.keyHint}]`}
                aria-label={qc.label}
                onClick={() => onTriggerQuickChat?.(qc.id)}
                className="flex items-center gap-1 rounded-full px-1.5 py-0.5 hover:brightness-125 active:scale-90 transition cursor-pointer"
                style={{ backgroundColor: qc.bg }}
              >
                <SoccerEmoteIcon id={qc.icon} className="w-5 h-5 shrink-0" />
                {showKbHints && (
                  <span className="hidden md:inline text-[9px] font-black" style={{ color: qc.accent }}>
                    [{qc.keyHint}]
                  </span>
                )}
              </button>
            ))}
          </div>

          {(hud.quickChatP1 || hud.myEmote) && (
            <div
              key={hud.quickChatP1 ? `p1-${hud.quickChatP1.seq}` : `p1-${hud.myEmote}`}
              className="anim-pop fixed left-6 top-28 flex items-center gap-2 rounded-2xl border-2 border-[#e11d48] bg-[#0f172a]/95 px-3 py-1.5 text-white shadow-xl"
            >
              <SoccerEmoteIcon
                id={hud.quickChatP1 ? SOCCER_QUICK_CHATS[hud.quickChatP1.id].icon : hud.myEmote!}
                className="w-6 h-6 shrink-0"
              />
              {hud.quickChatP1 && (
                <span className="text-xs font-black whitespace-nowrap text-[#ffd54f]">
                  {SOCCER_QUICK_CHATS[hud.quickChatP1.id].label}
                </span>
              )}
            </div>
          )}
          {(hud.quickChatP2 || hud.aiEmote) && (
            <div
              key={hud.quickChatP2 ? `p2-${hud.quickChatP2.seq}` : `p2-${hud.aiEmote}`}
              className="anim-pop fixed right-6 top-28 flex items-center gap-2 rounded-2xl border-2 border-[#0284c7] bg-[#0f172a]/95 px-3 py-1.5 text-white shadow-xl"
            >
              <SoccerEmoteIcon
                id={hud.quickChatP2 ? SOCCER_QUICK_CHATS[hud.quickChatP2.id].icon : hud.aiEmote!}
                className="w-6 h-6 shrink-0"
              />
              {hud.quickChatP2 && (
                <span className="text-xs font-black whitespace-nowrap text-[#80e5ff]">
                  {SOCCER_QUICK_CHATS[hud.quickChatP2.id].label}
                </span>
              )}
            </div>
          )}

          {/* Desktop Bottom Ability Dock (P1 + optional P2/Online Super Meter) */}
          <div className="fixed left-1/2 bottom-3 -translate-x-1/2 hidden lg:flex items-center gap-3 rounded-2xl border border-white/20 bg-[#0b1224]/90 px-4 py-2 shadow-xl">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#ffd54f]">
                {hud.matchType === 'local2p' ? 'P1 [E]' : '[L]'}{' '}
                {hud.nextPower === 'fireball'
                  ? 'كرة نارية'
                  : hud.nextPower === 'freeze'
                    ? 'تجميد'
                    : hud.nextPower === 'giant'
                      ? 'عملاق'
                      : 'مرمى مصغّر'}
              </span>
              <div className="w-22 h-2.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    hud.charge >= 100
                      ? 'bg-gradient-to-r from-[#ffca28] to-[#ff5722]'
                      : 'bg-[#4cc9f0]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, hud.charge))}%` }}
                />
              </div>
              <span className="text-xs font-black tabular-nums text-white">
                {hud.powerActive ? 'مفعّلة!' : `${Math.floor(hud.charge)}%`}
              </span>
            </div>

            <div className="h-4 w-px bg-white/20" />

            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <span className="text-[#9be7ff]">[Shift] اندفاع:</span>
              <span className={hud.dashReady ? 'text-[#4ade80]' : 'text-white/50'}>
                {hud.dashReady ? 'جاهز' : 'شحن'}
              </span>
            </div>

            <div className="h-4 w-px bg-white/20" />

            {hud.matchType === 'local2p' || hud.matchType === 'online' ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-[#38bdf8]">
                  {hud.aiName}:
                </span>
                <div className="w-20 h-2.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      (hud.p2Super ?? 0) >= 100
                        ? 'bg-gradient-to-r from-[#38bdf8] to-[#6366f1]'
                        : 'bg-[#38bdf8]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, hud.p2Super ?? 0))}%` }}
                  />
                </div>
                <span className="text-[11px] font-black tabular-nums text-white/85">
                  {Math.floor(hud.p2Super ?? 0)}%
                </span>
              </div>
            ) : (
              <span className="text-[11px] font-bold text-white/75">الخصم: {hud.aiName}</span>
            )}
          </div>
        </>
      )}

      {/* LONE WOLF FPS HUD */}
      {hud?.mode === 'LONEWOLF' && (
        <>
          {/* Visceral Blood / Damage Hit Flash + Low-HP Pulsing Vignette & Corner Splatter */}
          {(() => {
            const lowHpAmt = hud.spectating
              ? 0
              : hud.knocked
                ? 0.78
                : hud.hp < 50
                  ? Math.min(0.7, (50 - hud.hp) / 50 * 0.7)
                  : 0;
            const bloodAmt = Math.min(0.92, Math.max(hud.damageFlash * 1.15, lowHpAmt));
            if (bloodAmt <= 0.03) return null;
            return (
              <div
                className={`fixed inset-0 pointer-events-none z-10 ${hud.hp < 35 || hud.knocked ? 'animate-pulse' : ''}`}
                style={{
                  opacity: bloodAmt,
                  background: `radial-gradient(ellipse at center, rgba(160,0,18,0) 42%, rgba(165,0,22,0.52) 78%, rgba(92,0,12,0.88) 100%)`,
                }}
              >
                {/* Organic crimson blood droplets along screen corners */}
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0,0 L160,0 Q110,45 78,28 Q60,72 32,58 Q18,108 0,140 Z" fill="rgba(165,8,20,0.62)" />
                  <circle cx="145" cy="48" r="9" fill="rgba(180,12,24,0.55)" />
                  <circle cx="102" cy="86" r="5" fill="rgba(155,8,18,0.5)" />
                  <path d="M1000,0 L840,0 Q895,48 928,32 Q948,80 976,66 Q986,118 1000,152 Z" fill="rgba(165,8,20,0.62)" />
                  <circle cx="852" cy="54" r="8" fill="rgba(180,12,24,0.55)" />
                  <path d="M0,500 L0,360 Q48,408 32,442 Q88,452 76,478 Q128,484 168,500 Z" fill="rgba(150,6,18,0.66)" />
                  <circle cx="136" cy="452" r="7" fill="rgba(175,10,22,0.52)" />
                  <path d="M1000,500 L1000,355 Q950,404 964,438 Q914,448 926,478 Q876,486 832,500 Z" fill="rgba(150,6,18,0.66)" />
                  <circle cx="868" cy="444" r="8" fill="rgba(175,10,22,0.52)" />
                </svg>
              </div>
            );
          })()}

          {/* Top-Left Live 4-Row Match Leaderboard */}
          {hud.leaderboard?.length > 0 && !hud.shopOpen && (
            <div
              dir="ltr"
              className={`fixed left-3 top-[88px] sm:top-12 md:top-2 ${
                hud.isClashSquad ? 'hidden sm:flex' : 'flex'
              } flex-col gap-0.5 w-36 sm:w-48`}
            >
              {hud.leaderboard.map((row, idx) => (
                <div
                  key={`${row.name}-${idx}`}
                  className={`flex items-center justify-between rounded-md px-2 py-0.5 text-[11px] font-black shadow-sm border ${
                    row.isPlayer
                      ? 'bg-[#eab308]/90 border-[#fef08a] text-[#1f1300]'
                      : 'bg-[#081229]/82 border-white/15 text-white'
                  }`}
                >
                  <span className="truncate">
                    {idx + 1}. {row.name}
                  </span>
                  <span className="tabular-nums shrink-0 ml-1">
                    {idx === 0 ? '#1 ' : ''}
                    {row.kills}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Top Center Match Scoreboard (4v4 Clash Squad or Standard) */}
          <div className="fixed left-1/2 sm:left-3 md:left-1/2 top-11 sm:top-1.5 -translate-x-1/2 sm:translate-x-0 md:-translate-x-1/2 flex flex-col items-center sm:items-start md:items-center gap-1">
            {hud.isClashSquad ? (
              <button
                type="button"
                aria-label="عرض لوحة النتائج"
                onClick={() => setScoreboardOpen((v) => !v)}
                dir="ltr"
                className="pointer-events-auto whitespace-nowrap flex items-stretch rounded-xl border border-white/20 bg-[#0b1322]/90 shadow-lg overflow-hidden hover:border-amber-300/60 transition-colors cursor-pointer"
              >
                {/* Blue Team Round Ticks + Score */}
                <div className="flex items-center gap-1.5 bg-gradient-to-l from-[#0284c7] to-[#0f3f7a] px-2.5 sm:px-3 py-1">
                  <div className="hidden sm:flex items-center gap-0.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2 w-3.5 rounded-[2px] ${
                          (hud.blueRounds ?? 0) > idx ? 'bg-cyan-200 shadow-[0_0_6px_rgba(165,243,252,0.9)]' : 'bg-black/35'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-display text-lg sm:text-xl font-black tabular-nums text-white leading-none">
                    {hud.blueRounds ?? 0}
                  </span>
                </div>

                {/* Slim Center Timer & Round */}
                <div dir="rtl" className="flex flex-col items-center justify-center bg-[#0d1421] px-2.5 sm:px-3.5 py-0.5 border-x border-white/15">
                  <span
                    className={`font-display text-xs sm:text-sm font-black tabular-nums leading-none ${
                      hud.timeLeft <= 10 ? 'text-[#ff5252] animate-pulse' : 'text-amber-200'
                    }`}
                  >
                    {formatTimerMMSS(hud.timeLeft)}
                  </span>
                  <span className="text-[9px] font-extrabold text-slate-300 mt-0.5 leading-none">
                    {hud.phase === 'BUY' ? `شراء · ج${hud.round ?? 1}` : `جولة ${hud.round ?? 1}/${(hud.maxWins ?? 4) * 2 - 1}`}
                  </span>
                </div>

                {/* Orange Team Score + Round Ticks */}
                <div className="flex items-center gap-1.5 bg-gradient-to-r from-[#ea580c] to-[#9a3412] px-2.5 sm:px-3 py-1">
                  <span className="font-display text-lg sm:text-xl font-black tabular-nums text-white leading-none">
                    {hud.redRounds ?? 0}
                  </span>
                  <div className="hidden sm:flex items-center gap-0.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2 w-3.5 rounded-[2px] ${
                          (hud.redRounds ?? 0) > idx ? 'bg-amber-200 shadow-[0_0_6px_rgba(253,230,138,0.9)]' : 'bg-black/35'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-center bg-black/30 px-1.5 text-slate-200">
                  <BarChart3 className="w-3.5 h-3.5" />
                </div>
              </button>
            ) : (
              <div className="whitespace-nowrap flex items-center gap-2 sm:gap-3 rounded-2xl border-[2.5px] border-[#081229] bg-[#0d2254]/92 px-2.5 py-0.5 sm:px-3.5 sm:py-1 shadow-[0_4px_0_#081229]">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black tabular-nums">
                  <span className="text-[#4ade80]">{hud.kills}</span>
                  <span className="text-white/60 text-xs">/</span>
                  <span className="text-[#ffd54f] text-xs">{hud.goal}</span>
                  <span className="text-[11px] text-white/85">قضاء</span>
                </div>
                <div className="h-3.5 w-px bg-white/20" />
                <span className="font-display text-base sm:text-lg font-black tabular-nums text-[#ffd54f]">
                  {formatTimerMMSS(hud.timeLeft)}
                </span>
                <div className="h-3.5 w-px bg-white/20" />
                <div className="text-[11px] font-bold text-[#ff8a80] tabular-nums">
                  سقوط: {hud.deaths}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {hud.isClashSquad && (
                <span className="rounded-full border border-[#4ade80]/60 bg-[#052e16]/92 px-2.5 py-0.5 text-[11px] font-black text-[#86efac] tabular-nums shadow">
                  ${(hud.cash ?? 0).toLocaleString('en-US')}
                </span>
              )}
              {hud.isClashSquad && hud.phase === 'BUY' && (
                <button
                  type="button"
                  aria-label={hud.shopOpen ? 'إغلاق المتجر' : 'متجر الشراء'}
                  onClick={onToggleClashShop}
                  className="pointer-events-auto relative z-30 flex items-center gap-1.5 rounded-full border-2 border-[#fef08a] bg-gradient-to-b from-[#facc15] to-[#ea580c] px-2.5 py-1 text-[11px] font-black text-[#1f1300] shadow-[0_3px_0_#7c2d12] hover:brightness-110 active:scale-95 cursor-pointer"
                >
                  {hud.shopOpen ? <X className="w-3.5 h-3.5" /> : <ShoppingCart className="w-3.5 h-3.5" />}
                  {showKbHints && (
                    <span dir="ltr" className="rounded bg-black/20 px-1 text-[9px] font-black">B</span>
                  )}
                </button>
              )}
              {hud.isClashSquad && typeof hud.zoneRadius === 'number' && hud.phase === 'COMBAT' && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-black tabular-nums ${
                    hud.outsideZone
                      ? 'border-[#ff5252] bg-[#450a0a]/95 text-[#fecaca] animate-pulse'
                      : 'border-[#38bdf8]/60 bg-[#082f49]/90 text-[#bae6fd]'
                  }`}
                >
                  الزون: {hud.zoneRadius}م
                </span>
              )}
              {!hud.isClashSquad && Boolean(hud.wave) && (
                <span className="rounded-full border border-white/20 bg-[#0b1530]/90 px-2 py-0.5 text-[10px] font-black text-[#9be7ff]">
                  موجة {hud.wave}
                </span>
              )}
              {(hud.streak ?? 0) >= 2 && (
                <span className="rounded-full border border-[#ff9800] bg-[#2a1400]/92 px-2 py-0.5 text-[10px] font-black text-[#ffd54f]">
                  سلسلة ×{hud.streak}
                </span>
              )}
              {hud.radarActive && (
                <span className="rounded-full border border-[#38bdf8] bg-[#072642]/92 px-2 py-0.5 text-[10px] font-black text-[#80e5ff]">
                  رادار كاشف
                </span>
              )}
              {(hud.overdriveLeft ?? 0) > 0 && (
                <span className="rounded-full border border-[#c084fc] bg-[#2e1065]/92 px-2 py-0.5 text-[10px] font-black text-[#f3e8ff] animate-pulse">
                  طاقة خارقة {Math.ceil(hud.overdriveLeft ?? 0)}ث
                </span>
              )}
            </div>

            {hud.outsideZone && (
              <div className="rounded-xl border-2 border-[#ff5252] bg-[#450a0a]/95 px-3 py-1 text-[11px] font-black text-[#fecaca] shadow-lg animate-pulse">
                أنت خارج المنطقة الآمنة — تحرّك إلى المركز!
              </div>
            )}
          </div>

          {/* Clash Squad Knocked Bleedout Bar & Teammate Revive Prompt */}
          {hud.knocked && (
            <div className="fixed left-1/2 bottom-24 -translate-x-1/2 z-20 flex flex-col items-center gap-1 rounded-2xl border-2 border-[#ff5252] bg-[#2a080d]/95 px-5 py-2.5 shadow-2xl">
              <span className="text-xs font-black text-[#fecaca]">
                تم إسقاطك! ازحف نحو فريقك ({hud.bleedPct ?? 0}%)
              </span>
              <div className="h-2.5 w-44 rounded-full bg-black/50 overflow-hidden border border-white/20">
                <div
                  className="h-full bg-gradient-to-r from-[#ff5252] to-[#fbbf24] transition-all duration-100"
                  style={{ width: `${Math.min(100, Math.max(0, hud.bleedPct ?? 0))}%` }}
                />
              </div>
            </div>
          )}

          {!hud.knocked && hud.canReviveName && (
            <div className="pointer-events-auto fixed left-1/2 bottom-24 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 rounded-2xl border-2 border-[#4ade80] bg-[#052e16]/95 px-3.5 py-2 shadow-2xl">
              <button
                type="button"
                aria-label={`إنعاش ${hud.canReviveName}`}
                onPointerDown={() => onHoldRevive?.(true)}
                onPointerUp={() => onHoldRevive?.(false)}
                onPointerCancel={() => onHoldRevive?.(false)}
                onPointerLeave={() => onHoldRevive?.(false)}
                className="flex items-center gap-2 text-xs font-black text-[#bbf7d0] cursor-pointer active:scale-95"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#22c55e] text-white shadow">
                  <HeartPulse className="w-4 h-4" />
                </span>
                <span className="truncate max-w-[120px]">{hud.canReviveName}</span>
                <span dir="ltr" className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-[#86efac]">E</span>
              </button>
              <div className="h-2 w-40 rounded-full bg-black/50 overflow-hidden border border-[#4ade80]/40">
                <div
                  className="h-full bg-[#4ade80] transition-all duration-75"
                  style={{ width: `${Math.min(100, Math.max(0, hud.revivingPct ?? 0))}%` }}
                />
              </div>
            </div>
          )}

          {/* Free Fire-Style Tactical Armory Store Modal */}
          {hud.isClashSquad && hud.shopOpen && hud.phase === 'BUY' && (() => {
            const catalog = hud.shopCatalog ?? [];
            const selectedWep = catalog.find((c) => c.id === selectedShopId) ?? catalog[0] ?? null;
            const handleConfirmBuy = () => {
              if (!selectedWep) return;
              if (selectedWep.owned) {
                onSelectWeapon?.(selectedWep.wepIdx);
              } else {
                onBuyClashItem?.(selectedWep.id);
              }
            };
            return (
              <div
                data-gp-scope="clash_shop"
                dir="ltr"
                className="arena-scroll pointer-events-auto fixed inset-x-3 sm:inset-x-auto sm:left-1/2 top-16 sm:top-18 sm:-translate-x-1/2 z-40 sm:w-[600px] max-h-[76vh] overflow-y-auto rounded-xl border border-white/20 bg-[#10141c]/95 shadow-2xl"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/15 bg-[#181e29] px-3.5 py-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs sm:text-sm font-black tracking-wide text-white uppercase">
                      STORE: ARMORY
                    </span>
                    <span className="rounded bg-amber-400/20 border border-amber-300/40 px-2 py-0.5 text-[11px] font-black text-amber-300 tabular-nums">
                      ${(hud.cash ?? 0).toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-amber-300 tabular-nums">
                      {hud.buyTimeLeft ?? hud.timeLeft}s
                    </span>
                    <button
                      type="button"
                      aria-label="إغلاق المتجر"
                      onClick={onToggleClashShop}
                      className="flex h-7 w-7 items-center justify-center rounded bg-[#ea580c] text-white hover:bg-[#f97316] cursor-pointer"
                    >
                      <X className="w-4 h-4 stroke-[3]" />
                    </button>
                  </div>
                </div>

                {/* Weapons Grid */}
                <div className="p-3 space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {catalog.map((item, idx) => {
                      const canAfford = (hud.cash ?? 0) >= item.cost;
                      const isSelected = selectedWep?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-gp-default={idx === 1 ? 'true' : undefined}
                          onClick={() => {
                            if (isSelected) {
                              if (item.owned) onSelectWeapon?.(item.wepIdx);
                              else onBuyClashItem?.(item.id);
                            } else {
                              setSelectedShopId(item.id);
                            }
                          }}
                          className={`group relative flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-amber-400 bg-[#2a2c33]'
                              : item.equipped
                                ? 'border-emerald-400/70 bg-[#1a2422]'
                                : 'border-white/15 bg-[#1b212c] hover:border-white/35'
                          } ${!item.owned && !canAfford ? 'opacity-55' : ''}`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span className="text-[11px] font-black text-white">{item.shortName}</span>
                            <span className="text-[9px] font-bold text-slate-400">{item.tag}</span>
                          </div>
                          <div className="my-1.5 flex items-center justify-center text-slate-100">
                            <WeaponSilhouette wepIdx={item.wepIdx} className="w-16 h-7" />
                          </div>
                          <div className="flex w-full items-center justify-between text-[11px] font-black tabular-nums">
                            {item.equipped ? (
                              <span className="text-amber-300 text-[10px]">مجهّز</span>
                            ) : item.owned ? (
                              <span className="text-emerald-300 text-[10px]">مملوك</span>
                            ) : (
                              <span className={canAfford ? 'text-amber-300' : 'text-rose-400'}>
                                ${item.cost}
                              </span>
                            )}
                            <span className="text-[9px] font-semibold text-slate-400 truncate max-w-[78px]">
                              {item.name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Armor & Utility Row */}
                  <div className="pt-1 border-t border-white/10">
                    <div className="text-[10px] font-black tracking-wider text-amber-300/90 uppercase mb-1.5">
                      ARMOR
                    </div>
                    <div className="flex flex-wrap sm:flex-nowrap items-stretch gap-2">
                      <button
                        type="button"
                        onClick={() => onBuyClashItem?.('armor')}
                        className="flex flex-1 min-w-[140px] items-center justify-between rounded-lg border border-sky-400/40 bg-[#172130] px-3 py-2 text-left hover:border-sky-300 active:scale-95 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Shield className="w-5 h-5 text-sky-300 shrink-0" />
                          <div>
                            <div className="text-[11px] font-black text-white">درع تكتيكي</div>
                            <div className="text-[9px] text-slate-400">+60 حماية</div>
                          </div>
                        </div>
                        <span className="text-xs font-black text-amber-300 tabular-nums">${hud.armorCost ?? 400}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onBuyClashItem?.('medkit')}
                        className="flex flex-1 min-w-[140px] items-center justify-between rounded-lg border border-emerald-400/40 bg-[#162724] px-3 py-2 text-left hover:border-emerald-300 active:scale-95 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <HeartPulse className="w-5 h-5 text-emerald-300 shrink-0" />
                          <div>
                            <div className="text-[11px] font-black text-white">عدة إسعاف</div>
                            <div className="text-[9px] text-slate-400">+45 صحة</div>
                          </div>
                        </div>
                        <span className="text-xs font-black text-amber-300 tabular-nums">${hud.medkitCost ?? 250}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleConfirmBuy}
                        disabled={!selectedWep || (!selectedWep.owned && (hud.cash ?? 0) < selectedWep.cost)}
                        className="min-w-[116px] rounded-lg bg-gradient-to-b from-[#facc15] to-[#f59e0b] px-5 py-2 text-sm font-black text-[#1d1300] shadow hover:brightness-110 active:scale-95 disabled:opacity-40 cursor-pointer"
                      >
                        {selectedWep?.equipped ? 'READY' : selectedWep?.owned ? 'EQUIP' : 'BUY'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Free Fire-Style Blue vs Orange K/D/DMG Scoreboard Modal */}
          {hud.isClashSquad && scoreboardOpen && hud.teamScoreboard && (
            <div
              onClick={() => setScoreboardOpen(false)}
              className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                dir="ltr"
                className="w-full max-w-[720px] rounded-xl border border-white/20 bg-[#0b101b]/95 shadow-2xl overflow-hidden"
              >
                <div className="grid grid-cols-2">
                  <div className="flex items-center justify-between bg-gradient-to-l from-[#0284c7] to-[#0f3f7a] px-4 py-2">
                    <span className="text-xs font-black text-white tracking-wide">BLUE SQUAD</span>
                    <span className="font-display text-2xl font-black text-white tabular-nums">{hud.blueRounds ?? 0}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gradient-to-r from-[#ea580c] to-[#9a3412] px-4 py-2">
                    <span className="font-display text-2xl font-black text-white tabular-nums">{hud.redRounds ?? 0}</span>
                    <span className="text-xs font-black text-white tracking-wide">ORANGE SQUAD</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-white/10">
                  {(['blue', 'red'] as const).map((team) => {
                    const rows = hud.teamScoreboard!.filter((r) => r.team === team);
                    return (
                      <div key={team} className="bg-[#0e1522] p-2.5 space-y-1">
                        <div className="grid grid-cols-[1fr_32px_32px_52px] text-[10px] font-bold text-slate-400 px-2 pb-1 border-b border-white/10">
                          <span>PLAYER</span>
                          <span className="text-center">K</span>
                          <span className="text-center">D</span>
                          <span className="text-right">DMG</span>
                        </div>
                        {rows.map((r, i) => (
                          <div
                            key={`${r.name}-${i}`}
                            className={`grid grid-cols-[1fr_32px_32px_52px] items-center rounded px-2 py-1.5 text-xs font-bold ${
                              r.isPlayer
                                ? 'bg-amber-400/20 border border-amber-300/45 text-amber-100'
                                : 'bg-white/[0.04] text-slate-100'
                            } ${!r.alive ? 'opacity-50' : ''}`}
                          >
                            <span className="truncate">{r.name}</span>
                            <span className="text-center tabular-nums">{r.kills}</span>
                            <span className="text-center tabular-nums">{r.deaths}</span>
                            <span className="text-right tabular-nums text-amber-300">{r.dmg}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setScoreboardOpen(false)}
                  className="w-full bg-[#131b2c] py-2 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer border-t border-white/10"
                >
                  Tap to Close
                </button>
              </div>
            </div>
          )}

          {/* Active In-Match Emote Now-Dancing Chip + Stop Button */}
          {typeof hud.activeEmoteIdx === 'number' && EMOTES[hud.activeEmoteIdx] && !hud.spectating && !hud.knocked && (
            <div className="pointer-events-auto fixed left-1/2 bottom-16 sm:bottom-14 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full border-2 border-[#ffd54f] bg-[#0a1e4a]/95 px-3.5 py-1 shadow-xl">
              <Music className="w-3.5 h-3.5 text-[#ffd54f] animate-pulse shrink-0" />
              <span className="text-[11px] sm:text-xs font-black text-white whitespace-nowrap">
                {EMOTES[hud.activeEmoteIdx].n}
              </span>
              <button
                type="button"
                aria-label="إيقاف الرقصة"
                onClick={onStopEmote}
                className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ef4444] text-white hover:brightness-110 active:scale-90 cursor-pointer"
              >
                <X className="w-3 h-3 stroke-[3]" />
              </button>
            </div>
          )}

          {/* Center Crosshair (Gold headshot / Red body hitmarker / White idle) */}
          {hud.ads <= 0.45 && typeof hud.activeEmoteIdx !== 'number' && (() => {
            const hmColor = hud.hitHeadshot ? '#facc15' : hud.hitMarkerRed ? '#ff3d3d' : '#ffffff';
            return (
              <div
                className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
                style={{ transform: `translate(-50%, -50%) scale(${hud.crosshairScale.toFixed(2)})` }}
              >
                <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
                  <circle cx="16" cy="16" r={hud.hitHeadshot ? 2.6 : 2.1} fill={hmColor} />
                  <line x1="16" y1="3" x2="16" y2="10" stroke={hmColor} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="16" y1="22" x2="16" y2="29" stroke={hmColor} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="3" y1="16" x2="10" y2="16" stroke={hmColor} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="22" y1="16" x2="29" y2="16" stroke={hmColor} strokeWidth="2.2" strokeLinecap="round" />
                  {(hud.hitMarkerRed || hud.hitHeadshot) && (
                    <>
                      <line x1="6.5" y1="6.5" x2="11.5" y2="11.5" stroke={hmColor} strokeWidth={hud.hitHeadshot ? '2.8' : '2.3'} strokeLinecap="round" />
                      <line x1="25.5" y1="6.5" x2="20.5" y2="11.5" stroke={hmColor} strokeWidth={hud.hitHeadshot ? '2.8' : '2.3'} strokeLinecap="round" />
                      <line x1="6.5" y1="25.5" x2="11.5" y2="20.5" stroke={hmColor} strokeWidth={hud.hitHeadshot ? '2.8' : '2.3'} strokeLinecap="round" />
                      <line x1="25.5" y1="25.5" x2="20.5" y2="20.5" stroke={hmColor} strokeWidth={hud.hitHeadshot ? '2.8' : '2.3'} strokeLinecap="round" />
                    </>
                  )}
                </svg>
              </div>
            );
          })()}

          {/* 6 Bespoke Animated Weapon-Tailored Scopes / ADS Optics */}
          {hud.ads > 0.35 && (
            <div
              className="fixed inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-100"
              style={{ opacity: Math.min(1, (hud.ads - 0.35) / 0.45) }}
            >
              {hud.weaponIdx === 3 ? (
                /* [3] AWM Precision Mildot Sniper Scope */
                <div
                  className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[420px] sm:h-[420px] rounded-full border-[4px] border-[#0a0f18]/90 transition-transform duration-150"
                  style={{
                    boxShadow: '0 0 0 9999px rgba(4, 8, 16, 0.62), inset 0 0 28px rgba(0, 0, 0, 0.36)',
                    transform: `scale(${(0.92 + Math.min(1, hud.ads) * 0.08).toFixed(3)})`,
                  }}
                >
                  <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
                    <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                    <line x1="0" y1="100" x2="82" y2="100" stroke="#0b0f17" strokeWidth="2.0" />
                    <line x1="118" y1="100" x2="200" y2="100" stroke="#0b0f17" strokeWidth="2.0" />
                    <line x1="100" y1="0" x2="100" y2="82" stroke="#0b0f17" strokeWidth="2.0" />
                    <line x1="100" y1="118" x2="100" y2="200" stroke="#0b0f17" strokeWidth="2.0" />
                    <line x1="18" y1="100" x2="182" y2="100" stroke="#ff3d3d" strokeWidth="0.8" opacity="0.9" />
                    <line x1="100" y1="18" x2="100" y2="182" stroke="#ff3d3d" strokeWidth="0.8" opacity="0.9" />
                    {[-52, -36, -20, 20, 36, 52].map((off) => (
                      <g key={off}>
                        <line x1={100 + off} y1="96.5" x2={100 + off} y2="103.5" stroke="#ff3d3d" strokeWidth="1.0" />
                        <line x1="96.5" y1={100 + off} x2="103.5" y2={100 + off} stroke="#ff3d3d" strokeWidth="1.0" />
                      </g>
                    ))}
                    <circle cx="100" cy="100" r="2.2" fill="#ff3d3d" />
                    <circle cx="100" cy="100" r="14" fill="none" stroke="rgba(255,61,61,0.55)" strokeWidth="0.9" />
                  </svg>
                </div>
              ) : hud.weaponIdx === 5 ? (
                /* [5] PLASMA-X Glowing Cyan Sci-Fi Optic */
                <div
                  className="relative flex items-center justify-center w-[240px] h-[240px] sm:w-[320px] sm:h-[320px] transition-transform duration-150"
                  style={{ transform: `scale(${(0.88 + Math.min(1, hud.ads) * 0.12).toFixed(3)})` }}
                >
                  <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-[0_0_12px_rgba(0,229,255,0.7)]" aria-hidden="true">
                    <polygon points="62,22 138,22 178,62 178,138 138,178 62,178 22,138 22,62" fill="rgba(0,229,255,0.05)" stroke="#00e5ff" strokeWidth="2.5" strokeOpacity="0.85" />
                    <circle cx="100" cy="100" r="46" fill="none" stroke="#00e5ff" strokeWidth="1.4" strokeDasharray="10 8" className="animate-spin" style={{ transformOrigin: '100px 100px', animationDuration: '8s' }} />
                    <path d="M58 100h26M116 100h26M100 58v26M100 116v26" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
                    <polygon points="100,88 112,100 100,112 88,100" fill="none" stroke="#00e5ff" strokeWidth="1.8" />
                    <circle cx="100" cy="100" r="3.2" fill="#e0f2fe" />
                  </svg>
                </div>
              ) : hud.weaponIdx === 4 ? (
                /* [4] SCAR-L Tactical ACOG Red-Dot Chevron */
                <div
                  className="relative flex items-center justify-center w-[210px] h-[210px] sm:w-[270px] sm:h-[270px] rounded-full border-[3px] border-[#0f172a] transition-transform duration-150"
                  style={{
                    boxShadow: '0 0 0 9999px rgba(0,0,0,0.48), inset 0 0 22px rgba(0,0,0,0.65)',
                    transform: `scale(${(0.9 + Math.min(1, hud.ads) * 0.1).toFixed(3)})`,
                  }}
                >
                  <svg viewBox="0 0 180 180" className="w-full h-full" aria-hidden="true">
                    <path d="M80 96 L90 83 L100 96" fill="none" stroke="#ff3d3d" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="90" y1="98" x2="90" y2="148" stroke="#111827" strokeWidth="1.8" />
                    {[-28, -18, -10].map((yOff, i) => (
                      <line key={yOff} x1={82 - i * 2} y1={134 + yOff} x2={98 + i * 2} y2={134 + yOff} stroke="#ff3d3d" strokeWidth="1.2" opacity="0.9" />
                    ))}
                    <circle cx="90" cy="90" r="2.2" fill="#ff5252" />
                  </svg>
                </div>
              ) : hud.weaponIdx === 2 ? (
                /* [2] M1014 Wide Shotgun Spread Brackets */
                <div
                  className="relative flex items-center justify-center w-[190px] h-[150px] sm:w-[240px] sm:h-[180px] transition-transform duration-150"
                  style={{ transform: `scale(${(0.92 + Math.min(1, hud.ads) * 0.08).toFixed(3)})` }}
                >
                  <svg viewBox="0 0 200 140" className="w-full h-full drop-shadow-[0_0_8px_rgba(255,171,0,0.55)]" aria-hidden="true">
                    <path d="M36 42 L20 70 L36 98" fill="none" stroke="#ffab00" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M164 42 L180 70 L164 98" fill="none" stroke="#ffab00" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="100" cy="70" r="26" fill="none" stroke="#ffd54f" strokeWidth="1.6" strokeDasharray="6 6" />
                    <circle cx="100" cy="70" r="3" fill="#ff6d00" />
                  </svg>
                </div>
              ) : hud.weaponIdx === 1 ? (
                /* [1] MP5 Holographic Circle-Dot Sight */
                <div
                  className="relative flex items-center justify-center w-[150px] h-[150px] sm:w-[190px] sm:h-[190px] rounded-2xl border-[3px] border-[#0f172a]/85 bg-[#0a0f18]/12 transition-transform duration-150"
                  style={{ transform: `scale(${(0.9 + Math.min(1, hud.ads) * 0.1).toFixed(3)})` }}
                >
                  <svg viewBox="0 0 140 140" className="w-full h-full drop-shadow-[0_0_8px_rgba(255,61,61,0.65)]" aria-hidden="true">
                    <circle cx="70" cy="70" r="28" fill="none" stroke="#ff3d3d" strokeWidth="2" opacity="0.92" />
                    <path d="M36 70h10M94 70h10M70 36v10M70 94v10" stroke="#ff3d3d" strokeWidth="2.2" strokeLinecap="round" />
                    <circle cx="70" cy="70" r="3" fill="#ff5252" />
                  </svg>
                </div>
              ) : (
                /* [0] G18-S Compact Reflex Red-Dot Sight */
                <div
                  className="relative flex items-center justify-center w-[124px] h-[108px] sm:w-[154px] sm:h-[132px] rounded-t-3xl rounded-b-lg border-x-[3px] border-t-[3px] border-[#0f172a]/80 transition-transform duration-150"
                  style={{ transform: `scale(${(0.9 + Math.min(1, hud.ads) * 0.1).toFixed(3)})` }}
                >
                  <svg viewBox="0 0 120 100" className="w-full h-full drop-shadow-[0_0_8px_rgba(74,222,128,0.8)]" aria-hidden="true">
                    <path d="M40 50h10M70 50h10M60 32v8" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="60" cy="50" r="3.4" fill="#4ade80" />
                  </svg>
                </div>
              )}
            </div>
          )}

          {/* Enhanced Spectate Mode Bar (Switch Teammates, Like Burst, Emotes) */}
          {hud.spectating && (
            <div className="pointer-events-auto fixed left-1/2 bottom-16 sm:bottom-12 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
              {hud.spectateEmote && (
                <div
                  key={`spec-em-${hud.spectateEmote}-${hud.spectateLikes}`}
                  className="anim-pop flex items-center gap-1.5 rounded-full border-2 border-[#38bdf8] bg-[#081b3b]/95 px-3 py-1 shadow-xl"
                >
                  <SoccerEmoteIcon id={hud.spectateEmote} className="w-6 h-6" />
                </div>
              )}
              <div className="flex items-center gap-1.5 sm:gap-2 rounded-2xl border-2 border-white/25 bg-[#081229]/95 px-2.5 py-1.5 shadow-2xl">
                <button
                  type="button"
                  aria-label="اللاعب السابق"
                  onClick={onSpectatePrev}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 active:scale-90 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="flex flex-col items-center min-w-[92px] sm:min-w-[116px] px-1">
                  <span className="truncate max-w-[110px] text-xs font-black text-white">
                    {hud.spectateName}
                  </span>
                  <span dir="ltr" className="text-[10px] font-black text-[#38bdf8] tabular-nums">
                    {(hud.spectateIdx ?? 0) + 1}/{Math.max(1, hud.spectateTotal ?? 1)}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="اللاعب التالي"
                  onClick={onSpectateNext}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 active:scale-90 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="h-6 w-px bg-white/20 mx-0.5" />
                <button
                  type="button"
                  aria-label="إعجاب"
                  onClick={onSpectateLike}
                  className="flex items-center gap-1 rounded-xl border border-[#fb7185]/70 bg-gradient-to-b from-[#f43f5e] to-[#be123c] px-2.5 py-1 text-xs font-black text-white shadow active:scale-90 cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-white" />
                  <span className="tabular-nums">{hud.spectateLikes ?? 0}</span>
                </button>
                <div className="hidden sm:flex items-center gap-1">
                  {(['fire', 'clap', 'laugh', 'shield'] as const).map((em) => (
                    <button
                      key={em}
                      type="button"
                      aria-label={em}
                      onClick={() => onSpectateEmote?.(em)}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 hover:bg-white/25 active:scale-90 cursor-pointer"
                    >
                      <SoccerEmoteIcon id={em} className="w-5 h-5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Respawn Banner (only when not actively spectating teammates) */}
          {hud.deadTimer > 0 && !hud.spectating && (
            <div className="fixed left-1/2 top-1/3 -translate-x-1/2 rounded-2xl border-2 border-[#ff5252] bg-[#1a0a10]/95 px-6 py-3 text-center shadow-2xl">
              <div className="font-display text-lg font-black text-[#ff8a80]">تم إقصاؤك!</div>
              <div className="text-xs font-bold text-white/85 tabular-nums">
                إعادة الانتشار خلال {Math.ceil(hud.deadTimer)} ث...
              </div>
            </div>
          )}

          {/* Bottom-Left Armor + 5-Segment Green HP Bar */}
          <div dir="ltr" className="fixed left-3 bottom-2.5 flex flex-col gap-1">
            {(hud.maxArmor ?? 0) > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="flex items-center gap-1 text-[11px] font-black text-[#38bdf8] txt-stroke tabular-nums">
                  <Shield className="w-3.5 h-3.5 fill-[#38bdf8]/25" />
                  <span>{Math.max(0, Math.ceil(hud.armor ?? 0))}</span>
                </span>
                <div className="h-2 w-24 rounded-full bg-black/50 border border-[#38bdf8]/40 overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8] transition-all duration-150"
                    style={{
                      width: `${Math.min(100, Math.max(0, ((hud.armor ?? 0) / Math.max(1, hud.maxArmor ?? 50)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-sm font-black tabular-nums text-white txt-stroke">
              <span>{Math.max(0, Math.ceil(hud.hp))}</span>
              <span className="text-[#86efac]">+</span>
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3, 4].map((seg) => {
                const hpFrac = Math.max(0, Math.min(100, hud.hp)) / 100;
                const lit = hpFrac > seg * 0.2;
                const segColor =
                  hud.hp > 50
                    ? 'bg-[#69f0ae]'
                    : hud.hp > 25
                      ? 'bg-[#ffca28]'
                      : 'bg-[#ff5252]';
                return (
                  <span
                    key={seg}
                    className={`h-2.5 w-6 rounded-sm border border-black/40 transition-colors ${
                      lit ? segColor : 'bg-white/20'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Top-Right Free Fire-Style Weapon Slot Card + Silhouette & Ammo */}
          {!hud.spectating && !hud.knocked && (
            <div dir="ltr" className="fixed right-3 top-14 sm:top-14 flex flex-col items-end gap-1">
              <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-300/45 bg-[#0e1522]/88 px-2.5 py-1.5 shadow-lg">
                <div className="flex flex-col items-start">
                  <span className="font-display text-sm sm:text-base font-black tabular-nums leading-none text-white">
                    {hud.reloading ? `${Math.round(hud.reloadPct)}%` : `${hud.ammo}/∞`}
                  </span>
                  <span className="text-[9px] font-bold text-amber-300 leading-tight mt-0.5">
                    {hud.weaponName}
                  </span>
                </div>
                <WeaponSilhouette wepIdx={hud.weaponIdx} className="w-12 h-6 text-white" />
              </div>

              {showKbHints && (
                <div className="pointer-events-auto hidden lg:flex items-center gap-1 rounded-md bg-[#0b1220]/85 border border-white/15 px-1 py-0.5">
                  {WEAPON_KEYS.map((kLabel, wIdx) => {
                    const catalogItem = hud.shopCatalog?.find((c) => c.wepIdx === wIdx);
                    const owned = catalogItem ? catalogItem.owned : true;
                    return (
                      <button
                        key={kLabel}
                        type="button"
                        disabled={!owned}
                        onClick={() => owned && onSelectWeapon?.(wIdx)}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums transition-colors ${
                          hud.weaponIdx === wIdx
                            ? 'bg-amber-400 text-[#1b1200] cursor-pointer'
                            : owned
                              ? 'text-white/75 hover:bg-white/15 hover:text-white cursor-pointer'
                              : 'text-white/25 cursor-not-allowed'
                        }`}
                      >
                        {kLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {onOpenEmoteWheel && (
                <button
                  type="button"
                  aria-label="الرقصات والحركات"
                  onClick={onOpenEmoteWheel}
                  className={`pointer-events-auto hidden lg:flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-black shadow active:scale-95 transition cursor-pointer ${
                    typeof hud.activeEmoteIdx === 'number'
                      ? 'border-amber-300 bg-sky-600 text-amber-100'
                      : 'border-white/20 bg-[#0b1220]/82 text-white hover:bg-[#172544]'
                  }`}
                >
                  <Smile className="w-3.5 h-3.5 shrink-0" />
                  {showKbHints && <span dir="ltr" className="text-[9px] text-amber-300">[G]</span>}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* TURBO KART RACE HUD */}
      {hud?.mode === 'RACING' && (
        <>
          {/* Loading Overlay while map_hd.glb finishes parsing & snapping karts */}
          {hud.loadingMap && (
            <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#070c18]/92 pointer-events-auto">
              <div className="lg-glass-strong flex flex-col items-center gap-3 rounded-2xl px-8 py-6 text-center border border-sky-400/30">
                <div className="h-9 w-9 rounded-full border-2 border-sky-400/30 border-t-sky-300 animate-spin" />
                <div className="font-display text-lg font-black text-white">جارٍ تجهيز الحلبة...</div>
                <div className="text-xs font-semibold text-slate-300">تحميل المسار والخامات والحواجز</div>
              </div>
            </div>
          )}

          {/* Race Countdown */}
          {!hud.loadingMap && hud.countdown > 0 && (
            <div className="fixed left-1/2 top-1/3 -translate-x-1/2 rounded-3xl border-2 border-[#ffd54f] bg-[#0d152a]/95 px-8 py-4 text-center shadow-2xl">
              <div className="font-display text-5xl font-black text-[#ffd54f] tabular-nums">
                {Math.ceil(hud.countdown)}
              </div>
              <div className="text-xs font-bold text-white/85 mt-1">استعد للانطلاق!</div>
            </div>
          )}

          {/* Top-Left Giant Rank #1/4 + Checkered Flag Lap Badge (Reference Matched) */}
          <div dir="ltr" className="fixed left-14 top-2 flex flex-col items-start gap-0.5">
            <div className="flex items-baseline gap-0.5 leading-none">
              <span
                className="font-display text-3xl sm:text-4xl font-black tabular-nums"
                style={{
                  color: '#ff9800',
                  WebkitTextStroke: '2px #4e2200',
                  textShadow: '0 3px 0 rgba(0,0,0,0.45)',
                }}
              >
                #{hud.playerRank}
              </span>
              <span
                className="font-display text-lg sm:text-xl font-black tabular-nums"
                style={{
                  color: '#ffd54f',
                  WebkitTextStroke: '1.2px #4e2200',
                }}
              >
                /{hud.standings.length || 4}
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#0b1224]/75 border border-white/20 px-2 py-0.5 shadow-md">
              <CheckeredFlagIcon className="w-4 h-4" />
              <span className="font-display text-xs font-black tabular-nums text-white">
                {hud.lap}/{hud.totalLaps}
              </span>
            </div>
          </div>

          {/* Top-Center Live 4-Racer Avatar Standings Strip (Reference Matched) */}
          <div dir="ltr" className="fixed left-1/2 top-2 -translate-x-1/2 flex items-center gap-1.5 rounded-2xl border border-white/25 bg-[#0b1224]/82 px-2.5 py-1 shadow-xl">
            {hud.standings.map((s) => (
              <div
                key={s.name}
                className={`relative flex items-center rounded-xl transition-transform ${
                  s.isPlayer ? 'scale-110 ring-2 ring-[#ffd54f]' : 'opacity-90'
                }`}
              >
                <RacerAvatarBadge
                  color={s.color}
                  isPlayer={s.isPlayer}
                  className="w-7 h-7 sm:w-8 sm:h-8"
                />
                <span
                  className={`absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black shadow ${
                    s.rank === 1
                      ? 'bg-[#ffd54f] text-[#241200]'
                      : 'bg-[#0e172f] text-white border border-white/40'
                  }`}
                >
                  {s.rank}
                </span>
              </div>
            ))}
          </div>

          {/* Desktop Bottom-right Speedometer & Nitro (Touch mode moves nitro bar cleanly to top-right below TopBar) */}
          <div className="fixed right-3 top-14 lg:top-auto lg:bottom-3 flex items-center gap-2 rounded-2xl border border-white/25 bg-[#0b1224]/86 px-2.5 py-1.5 shadow-xl">
            <div className="relative flex flex-col items-center justify-center w-14 h-10 sm:w-16 sm:h-12">
              <svg viewBox="0 0 80 48" className="w-13 h-8 sm:w-15 sm:h-9 overflow-visible" aria-hidden="true">
                <defs>
                  <linearGradient id="speedArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4cc9f0" />
                    <stop offset="65%" stopColor="#ffca28" />
                    <stop offset="100%" stopColor="#ff6d00" />
                  </linearGradient>
                </defs>
                <path
                  d="M 8 42 A 32 32 0 0 1 72 42"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <path
                  d="M 8 42 A 32 32 0 0 1 72 42"
                  fill="none"
                  stroke={hud.boostActive ? '#ff9100' : 'url(#speedArcGrad)'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray="100.5"
                  strokeDashoffset={100.5 * (1 - Math.min(1, hud.speedRatio))}
                />
              </svg>
              <div className="-mt-3 flex flex-col items-center leading-none">
                <span className="font-display text-xs font-black tabular-nums text-white">
                  {hud.speedKmh}
                </span>
                <span className="text-[8px] font-bold tracking-wider text-white/65">km/h</span>
              </div>
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold">
                <span className="text-[#ffca28]">تيربو</span>
                <span className="tabular-nums text-white">{Math.round(hud.nitro)}%</span>
              </div>
              <div className="w-16 sm:w-22 h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ff9100] to-[#ff3d00] transition-all duration-75"
                  style={{ width: `${Math.min(100, Math.max(0, hud.nitro))}%` }}
                />
              </div>
              {hud.shieldActive && (
                <span className="text-[9px] font-black text-[#4ade80]">درع حماية</span>
              )}
            </div>

            {hud.bombs > 0 && (
              <div className="flex items-center gap-1 rounded-xl border-2 border-[#081229] bg-[#9ccc65] px-2 py-0.5 text-[#1b2e05] shadow">
                <KartBombIcon className="w-4 h-4" />
                <span className="font-display text-xs font-black tabular-nums">×{hud.bombs}</span>
                <span className="hidden lg:inline text-[9px] font-black">[E]</span>
              </div>
            )}
          </div>
        </>
      )}

        </>
      )}

      {/* Persistent High-DPI Minimap Canvas (tap/click in LONEWOLF to expand Tactical Map!) */}
      {hud?.mode === 'LONEWOLF' ? (
        <button
          type="button"
          onClick={onToggleBigMap}
          aria-label="تكبير الخريطة التكتيكية"
          className={`pointer-events-auto fixed left-3 top-[92px] sm:top-[136px] rounded-xl border-2 border-[#38bdf8]/65 bg-[#0b1224]/94 p-1 shadow-xl active:scale-95 transition cursor-pointer ${
            visible && !hud.shopOpen ? 'block' : 'hidden'
          }`}
        >
          <canvas
            ref={minimapRef}
            width={220}
            height={165}
            className="w-[104px] h-[78px] sm:w-[128px] sm:h-[96px] rounded-lg block"
          />
          <span className="absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1 py-0.5 text-[8px] font-black text-[#bae6fd]">
            ⤢
          </span>
        </button>
      ) : (
        <div
          className={`fixed left-3 rounded-xl border-2 border-[#081229] bg-[#0b1224]/92 p-1 shadow-xl ${
            visible && hud?.mode === 'RACING' ? 'top-20 block' : 'hidden'
          }`}
        >
          <canvas ref={minimapRef} width={104} height={78} className="rounded-lg block" />
        </div>
      )}

      {/* Expanded Full-Detail Interactive Tactical Arena Map Overlay */}
      {visible && hud?.mode === 'LONEWOLF' && bigMapOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#040916]/82 p-4"
          onClick={onToggleBigMap}
        >
          <div
            className="relative flex flex-col gap-2 rounded-3xl border-[3px] border-[#38bdf8]/80 bg-[#0b152a]/98 p-3 shadow-2xl max-w-[94vw] max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-1">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm sm:text-base font-black text-white">
                  خريطة الساحة التكتيكية
                </span>
                {typeof hud.zoneRadius === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
                      hud.outsideZone ? 'bg-[#dc2626] text-white' : 'bg-[#0c4a6e] text-[#bae6fd]'
                    }`}
                  >
                    الزون: {hud.zoneRadius}م
                  </span>
                )}
              </div>
              <button
                type="button"
                aria-label="إغلاق الخريطة"
                onClick={onToggleBigMap}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/30 bg-[#ef4444] text-white active:scale-95 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <canvas
              ref={bigMapRef}
              width={520}
              height={400}
              className="aspect-[13/10] w-auto h-[min(62vh,360px)] max-w-[82vw] mx-auto rounded-2xl border-2 border-white/20 block"
            />
            <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] font-extrabold text-white/85">
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-[#4ade80] inline-block" /> أنت</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-[#38bdf8] inline-block" /> الفريق</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-[#ff3b3b] inline-block" /> الأعداء</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-[#fbbf24] inline-block" /> ساقط</span>
              <span className="flex items-center gap-1"><i className="w-3 h-0.5 bg-[#00e5ff] inline-block" /> المنطقة الآمنة</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

