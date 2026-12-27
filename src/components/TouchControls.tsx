import React, { useMemo, useRef } from 'react';
import { ShoppingCart, Smile } from 'lucide-react';
import { type HudSnapshot, type InputState } from '../game/modes/types';
import { type GameMode } from '../game/rules';
import {
  FpsFireIcon,
  FpsJumpIcon,
  FpsReloadIcon,
  FpsScopeIcon,
  FpsSwapIcon,
  KartBombIcon,
  KartDriftIcon,
  KartHornIcon,
  KartNitroIcon,
  SoccerJumpIcon,
  SoccerKickIcon,
  SoccerSuperIcon,
  TouchArrowIcon,
} from './GameIcons';

interface TouchControlsProps {
  mode: GameMode;
  input: InputState;
  hud?: HudSnapshot;
  controllerActive?: boolean;
  onToggleClashShop?: () => void;
  onOpenEmoteWheel?: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  mode,
  input,
  hud,
  controllerActive = false,
  onToggleClashShop,
  onOpenEmoteWheel,
}) => {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const forceTouch = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('touch') === '1';
  }, []);

  if (mode === 'LOBBY') return null;
  if (controllerActive && !forceTouch) return null;

  const visClass = forceTouch ? 'block' : 'lg:hidden';

  const setHold = (key: keyof InputState['held'], val: boolean) => {
    input.held[key] = val;
  };

  if (mode === 'LONEWOLF') {
    const lwHud = hud?.mode === 'LONEWOLF' ? hud : null;
    if (lwHud?.shopOpen) return null;

    const updateJoy = (clientX: number, clientY: number) => {
      const el = joyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.4;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const len = Math.hypot(dx, dy);
      const scale = len > maxR ? maxR / len : 1;
      const px = dx * scale;
      const py = dy * scale;
      input.joyX = px / maxR;
      input.joyY = -py / maxR;
      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${px}px, ${py}px)`;
      }
    };

    const resetJoy = () => {
      joyPointerId.current = null;
      input.joyX = 0;
      input.joyY = 0;
      if (knobRef.current) {
        knobRef.current.style.transform = 'translate(0px, 0px)';
      }
    };

    const isSpectating = Boolean(lwHud?.spectating);
    const isKnocked = Boolean(lwHud?.knocked);

    return (
      <div className={`fixed inset-0 z-15 pointer-events-none ${visClass}`}>
        {/* Camera Look Drag Zone: full-screen orbit when spectating, right-side when playing/crawling */}
        <div
          className={`fixed pointer-events-auto touch-none ${
            isSpectating ? 'inset-x-0 top-20 bottom-20' : 'right-0 top-24 bottom-16 left-[42%]'
          }`}
          onPointerDown={(e) => {
            lookPointerId.current = e.pointerId;
            lastLook.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (lookPointerId.current !== e.pointerId) return;
            input.lookDx += (e.clientX - lastLook.current.x) * 1.3;
            input.lookDy += (e.clientY - lastLook.current.y) * 1.3;
            lastLook.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
          }}
          onPointerCancel={() => {
            lookPointerId.current = null;
          }}
        />

        {/* Virtual Movement Joystick: active while playing OR crawling knocked; hidden while spectating */}
        {!isSpectating && (
          <div
            ref={joyRef}
            aria-label="عصا الحركة"
            className="fixed left-4 bottom-14 w-24 h-24 rounded-full border-2 border-white/40 bg-white/10 pointer-events-auto touch-none flex items-center justify-center"
            onPointerDown={(e) => {
              joyPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoy(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerId.current === e.pointerId) updateJoy(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerId.current === e.pointerId) resetJoy();
            }}
            onPointerCancel={resetJoy}
          >
            <div
              ref={knobRef}
              className="w-10 h-10 rounded-full border-2 border-white/75 bg-white/30 shadow-md pointer-events-none transition-transform duration-75"
            />
          </div>
        )}

        {/* Clash Squad Dedicated Mobile Shop Button (BUY Phase, only when alive & not knocked/spectating) */}
        {!isSpectating && !isKnocked && lwHud?.isClashSquad && lwHud.phase === 'BUY' && (
          <button
            type="button"
            aria-label="فتح متجر الشراء"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onToggleClashShop?.();
            }}
            className="pointer-events-auto fixed right-4 bottom-[248px] flex items-center gap-1.5 rounded-full border-2 border-[#fef08a] bg-gradient-to-r from-[#eab308] to-[#f97316] px-4 py-2 text-xs font-black text-[#1f1300] shadow-xl active:scale-95 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 stroke-[2.5]" />
            <span>المتجر</span>
          </button>
        )}

        {/* Clash Squad Touch Revive Hold Button */}
        {!isSpectating && !isKnocked && lwHud?.canReviveName && (
          <button
            type="button"
            aria-label="إنعاش"
            onPointerDown={() => setHold('revive', true)}
            onPointerUp={() => setHold('revive', false)}
            onPointerCancel={() => setHold('revive', false)}
            className="pointer-events-auto fixed right-4 bottom-[244px] flex h-13 w-13 items-center justify-center rounded-full border-2 border-[#86efac] bg-gradient-to-b from-[#22c55e] to-[#15803d] text-white shadow-[0_4px_0_#052e16,0_8px_18px_rgba(34,197,94,0.45)] active:scale-95"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill="rgba(255,255,255,0.28)" />
              <path d="M12 9v5M9.5 11.5h5" />
            </svg>
          </button>
        )}

        {/* Radial Translucent Icon-Only Action Arc: HIDDEN when knocked or spectating */}
        {!isSpectating && !isKnocked && (
          <div className="pointer-events-auto opacity-80">
            {/* Jump */}
            <button
              type="button"
              aria-label="قفز"
              onPointerDown={() => setHold('A', true)}
              onPointerUp={() => setHold('A', false)}
              onPointerCancel={() => setHold('A', false)}
              className="fixed right-4 bottom-[178px] flex h-13 w-13 items-center justify-center rounded-full border-2 border-white/75 bg-black/35 shadow-lg active:scale-95"
            >
              <FpsJumpIcon className="w-7 h-7" />
            </button>

            {/* Fire */}
            <button
              type="button"
              aria-label="إطلاق النار"
              onPointerDown={() => setHold('B', true)}
              onPointerUp={() => setHold('B', false)}
              onPointerCancel={() => setHold('B', false)}
              className="fixed right-4 bottom-[92px] flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/80 bg-black/40 shadow-xl active:scale-95"
            >
              <FpsFireIcon className="w-9 h-9" />
            </button>

            {/* Reload (3 bullets icon) */}
            <button
              type="button"
              aria-label="إعادة تعبئة"
              onPointerDown={() => setHold('E', true)}
              onPointerUp={() => setHold('E', false)}
              onPointerCancel={() => setHold('E', false)}
              className="fixed right-[94px] bottom-[134px] flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/65 bg-black/35 shadow-lg active:scale-95"
            >
              <FpsReloadIcon className="w-6 h-6" />
            </button>

            {/* Scope / ADS Toggle (Tap once ON, tap again OFF) */}
            <button
              type="button"
              aria-label="منظار"
              aria-pressed={Boolean(hud?.mode === 'LONEWOLF' && hud.adsActive)}
              onPointerDown={(e) => {
                e.preventDefault();
                input.justPressed.toggleAds = true;
              }}
              className={`fixed right-[96px] bottom-[68px] flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-lg active:scale-95 transition-all ${
                hud?.mode === 'LONEWOLF' && hud.adsActive
                  ? 'border-[#facc15] bg-[#1e3a8a]/85 ring-2 ring-[#facc15]/60 scale-105'
                  : 'border-white/65 bg-black/35'
              }`}
            >
              <FpsScopeIcon className="w-6 h-6" />
            </button>

            {/* Swap Weapon (positioned clear of bottom-right ammo & weapon strip) */}
            <button
              type="button"
              aria-label="تبديل السلاح"
              onPointerDown={() => setHold('D', true)}
              onPointerUp={() => setHold('D', false)}
              onPointerCancel={() => setHold('D', false)}
              className="fixed right-[164px] bottom-[38px] flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/65 bg-black/30 shadow-lg active:scale-95"
            >
              <FpsSwapIcon className="w-6 h-6" />
            </button>

            {/* Crouch / Slide */}
            <button
              type="button"
              aria-label="انحناء / انزلاق"
              aria-pressed={Boolean(lwHud?.isCrouching || lwHud?.isSliding)}
              onPointerDown={(e) => {
                e.preventDefault();
                setHold('crouch', true);
              }}
              onPointerUp={() => setHold('crouch', false)}
              onPointerCancel={() => setHold('crouch', false)}
              className={`fixed right-[156px] bottom-[154px] flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg active:scale-95 transition-colors ${
                lwHud?.isCrouching || lwHud?.isSliding
                  ? 'border-[#facc15] bg-[#f59e0b]/40 text-[#fef08a]'
                  : 'border-white/65 bg-black/35 text-white'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="13" cy="5.5" r="2.2" />
                <path d="M9 12.5l4-2.5 3.5 3.5" />
                <path d="M7.5 18.5l4-3.5 3.5 2 3.5-1.5" />
              </svg>
            </button>

            {/* Gloo Wall Deploy (Free Fire Tactical Shield) */}
            {lwHud?.isClashSquad && lwHud.phase === 'COMBAT' && (
              <button
                type="button"
                aria-label="جدار الحماية"
                disabled={(lwHud.glooWallsLeft ?? 0) <= 0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  input.justPressed.deployGlooWall = true;
                }}
                className={`fixed right-[94px] bottom-[198px] flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg active:scale-95 transition ${
                  (lwHud.glooWallsLeft ?? 0) > 0
                    ? 'border-[#38bdf8] bg-[#0284c7]/45 text-[#e0f2fe]'
                    : 'border-white/25 bg-black/25 text-white/35 opacity-55'
                }`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3l8 4v5c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V7l8-4z" fill="rgba(56,189,248,0.28)" />
                </svg>
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0f172a] border border-[#38bdf8] px-1 text-[9px] font-black text-[#7dd3fc] tabular-nums">
                  {lwHud.glooWallsLeft ?? 0}
                </span>
              </button>
            )}

            {/* Compact Emote Wheel Trigger (tucked clear of firing arc) */}
            {onOpenEmoteWheel && (
              <button
                type="button"
                aria-label="دائرة الرقصات"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onOpenEmoteWheel();
                }}
                className={`fixed right-[156px] bottom-[106px] flex h-9 w-9 items-center justify-center rounded-full border shadow-md active:scale-95 cursor-pointer ${
                  typeof lwHud?.activeEmoteIdx === 'number'
                    ? 'border-[#facc15] bg-[#0284c7]/90 text-[#fef08a]'
                    : 'border-white/55 bg-black/30 text-white/90'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'HEADBALL') {
    const superReady = hud?.mode === 'HEADBALL' && hud.charge >= 100;
    const superActive = hud?.mode === 'HEADBALL' && hud.powerActive;

    return (
      <div className={`fixed inset-0 z-15 pointer-events-none ${visClass}`}>
        {/* Bottom-Left Glossy Orange-Gold Move Arrows */}
        <div dir="ltr" className="safe-touch-bl fixed flex items-center gap-2 sm:gap-2.5 pointer-events-auto touch-none">
          <button
            type="button"
            aria-label="تحرك يسار"
            onPointerDown={() => setHold('L', true)}
            onPointerUp={() => setHold('L', false)}
            onPointerCancel={() => setHold('L', false)}
            className="sg-touch-orange flex h-12 w-13 sm:h-13 sm:w-14 items-center justify-center rounded-2xl active:scale-95 touch-none"
          >
            <TouchArrowIcon dir="left" className="w-7 h-7" />
          </button>
          <button
            type="button"
            aria-label="تحرك يمين"
            onPointerDown={() => setHold('R', true)}
            onPointerUp={() => setHold('R', false)}
            onPointerCancel={() => setHold('R', false)}
            className="sg-touch-orange flex h-12 w-13 sm:h-13 sm:w-14 items-center justify-center rounded-2xl active:scale-95 touch-none"
          >
            <TouchArrowIcon dir="right" className="w-7 h-7" />
          </button>
        </div>

        {/* Blazing Emerald Super Power Circle Positioned Above Right Kick Cluster */}
        <button
          type="button"
          aria-label="القوة الخارقة"
          onPointerDown={() => setHold('D', true)}
          onPointerUp={() => setHold('D', false)}
          onPointerCancel={() => setHold('D', false)}
          style={{
            right: 'max(4.4rem, calc(env(safe-area-inset-right, 0px) + 3.9rem))',
            bottom: 'max(5.85rem, calc(env(safe-area-inset-bottom, 0px) + 5.35rem))',
          }}
          className={`pointer-events-auto touch-none fixed flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full border-2 shadow-[inset_0_3px_0_rgba(255,255,255,0.55),inset_0_-4px_0_rgba(6,78,59,0.7),0_5px_0_#081229,0_8px_20px_rgba(0,0,0,0.45)] active:scale-95 ${
            superReady || superActive
              ? 'anim-super-pulse border-[#dcfce7] bg-gradient-to-b from-[#86efac] via-[#22c55e] to-[#15803d]'
              : 'border-[#86efac]/75 bg-gradient-to-b from-[#4ade80]/85 via-[#16a34a]/85 to-[#14532d]/90'
          }`}
        >
          <SoccerSuperIcon className="w-9 h-9" />
        </button>

        {/* Bottom-Right Glossy Orange-Gold Kick / Lob / Jump Buttons */}
        <div dir="ltr" className="safe-touch-br fixed flex items-center gap-1.5 sm:gap-2 pointer-events-auto touch-none">
          <button
            type="button"
            aria-label="تسديد أمامي"
            onPointerDown={() => setHold('B', true)}
            onPointerUp={() => setHold('B', false)}
            onPointerCancel={() => setHold('B', false)}
            className="sg-touch-orange flex h-12 w-13 sm:h-13 sm:w-14 items-center justify-center rounded-2xl active:scale-95 touch-none"
          >
            <SoccerKickIcon variant="forward" className="w-8 h-8" />
          </button>
          <button
            type="button"
            aria-label="تسديد عالي"
            onPointerDown={() => setHold('C', true)}
            onPointerUp={() => setHold('C', false)}
            onPointerCancel={() => setHold('C', false)}
            className="sg-touch-orange flex h-12 w-13 sm:h-13 sm:w-14 items-center justify-center rounded-2xl active:scale-95 touch-none"
          >
            <SoccerKickIcon variant="lob" className="w-8 h-8" />
          </button>
          <button
            type="button"
            aria-label="قفز"
            onPointerDown={() => setHold('A', true)}
            onPointerUp={() => setHold('A', false)}
            onPointerCancel={() => setHold('A', false)}
            className="sg-touch-orange flex h-12 w-13 sm:h-13 sm:w-14 items-center justify-center rounded-2xl active:scale-95 touch-none"
          >
            <SoccerJumpIcon className="w-8 h-8" />
          </button>
        </div>
      </div>
    );
  }

  // RACING (Kart Race Reference Layout: Steer Arrows + Drift + Horn + Lifted Nitro Boost)
  return (
    <div className={`fixed inset-0 z-15 pointer-events-none ${visClass}`}>
      {/* Bottom-Left Translucent Steer Left + Drift */}
      <div dir="ltr" className="safe-touch-bl fixed flex items-center gap-2.5 pointer-events-auto touch-none">
        <button
          type="button"
          aria-label="انعطاف يسار"
          onPointerDown={() => setHold('L', true)}
          onPointerUp={() => setHold('L', false)}
          onPointerCancel={() => setHold('L', false)}
          className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/65 bg-[#1b3a5c]/65 shadow-xl active:scale-95 touch-none"
        >
          <TouchArrowIcon dir="left" className="w-7 h-7" />
        </button>
        <button
          type="button"
          aria-label="انجراف"
          onPointerDown={() => setHold('A', true)}
          onPointerUp={() => setHold('A', false)}
          onPointerCancel={() => setHold('A', false)}
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#80d8ff] bg-[#0277bd]/75 shadow-lg active:scale-95 touch-none"
        >
          <KartDriftIcon className="w-6 h-6" />
        </button>
      </div>

      {/* Glowing Red-Orange Nitro Boost Lifted Clear Above Right Steer Arrow */}
      <button
        type="button"
        aria-label="تيربو نيترو"
        onPointerDown={() => setHold('B', true)}
        onPointerUp={() => setHold('B', false)}
        onPointerCancel={() => setHold('B', false)}
        className="safe-touch-lift-r pointer-events-auto touch-none fixed flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#ffeb3b] bg-gradient-to-b from-[#ff3d00] to-[#b71c1c] shadow-xl active:scale-95"
      >
        <KartNitroIcon className="w-8 h-8" />
      </button>

      {/* Throwable Skull Bomb Button (Visible when player holds bombs) */}
      {hud?.mode === 'RACING' && hud.bombs > 0 && (
        <button
          type="button"
          aria-label="رمي قنبلة"
          onPointerDown={() => setHold('D', true)}
          onPointerUp={() => setHold('D', false)}
          onPointerCancel={() => setHold('D', false)}
          className="pointer-events-auto touch-none fixed right-[82px] bottom-[84px] flex h-13 w-13 items-center justify-center rounded-full border-[2.5px] border-[#081229] bg-gradient-to-b from-[#dce775] to-[#7cb342] shadow-xl active:scale-95"
        >
          <KartBombIcon className="w-7 h-7" />
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#081229] bg-[#ff3d00] px-1 text-[10px] font-black text-white">
            {hud.bombs}
          </span>
        </button>
      )}

      {/* Bottom-Right Horn + Translucent Steer Right */}
      <div dir="ltr" className="safe-touch-br fixed flex items-center gap-2.5 pointer-events-auto touch-none">
        <button
          type="button"
          aria-label="بوق"
          onPointerDown={() => setHold('C', true)}
          onPointerUp={() => setHold('C', false)}
          onPointerCancel={() => setHold('C', false)}
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/65 bg-[#1a2645]/70 shadow-lg active:scale-95 touch-none"
        >
          <KartHornIcon className="w-6 h-6" />
        </button>
        <button
          type="button"
          aria-label="انعطاف يمين"
          onPointerDown={() => setHold('R', true)}
          onPointerUp={() => setHold('R', false)}
          onPointerCancel={() => setHold('R', false)}
          className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/65 bg-[#1b3a5c]/65 shadow-xl active:scale-95 touch-none"
        >
          <TouchArrowIcon dir="right" className="w-7 h-7" />
        </button>
      </div>
    </div>
  );
};

