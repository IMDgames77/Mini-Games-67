import React, { useEffect, useMemo, useState } from 'react';
import { Music, Square, X } from 'lucide-react';
import { EMOTES, type EmoteStyleId } from '../game/rules';

interface EmoteWheelProps {
  open: boolean;
  ownedKeys: string[];
  activeEmoteIdx: number | null;
  onSelectEmote: (idx: number) => void;
  onStopEmote: () => void;
  onClose: () => void;
}

/** Crisp white Fortnite-style dancer silhouette icons for each emote style */
const DancerSilhouette: React.FC<{ styleId: EmoteStyleId; size?: number }> = ({ styleId, size = 28 }) => {
  switch (styleId) {
    case 'sui':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.5" r="3.4" />
          <path d="M18 12c-2.2 0-3.6 1.5-4.1 3.7l-1.5 6.8c-.2 1 .5 1.9 1.5 1.9h1.3l-1.8 7.4a1.6 1.6 0 0 0 3.1.8l1.6-6.2 1.6 6.2a1.6 1.6 0 0 0 3.1-.8l-1.8-7.4h1.3c1 0 1.7-.9 1.5-1.9l-1.5-6.8C21.6 13.5 20.2 12 18 12z" />
          <path d="M13 15.2 5.6 20.6a1.5 1.5 0 0 0 1.8 2.4l7-5.2z" />
          <path d="M23 15.2 30.4 20.6a1.5 1.5 0 0 1-1.8 2.4l-7-5.2z" />
        </svg>
      );
    case 'festive':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="8.2" r="3.6" />
          <path d="M15.4 13.2h5.2c1.4 0 2.5 1.1 2.7 2.5l.8 6.4h-2.5l.8 9.2a1.5 1.5 0 0 1-3 .3l-1.4-7.6-1.4 7.6a1.5 1.5 0 0 1-3-.3l.8-9.2h-2.5l.8-6.4c.2-1.4 1.3-2.5 2.7-2.5z" />
          <path d="M14.2 14.5 9.2 10.6a1.5 1.5 0 0 1 1.9-2.3l4.6 3.6z" />
          <path d="M21.8 14.5 26.8 10.6a1.5 1.5 0 0 0-1.9-2.3l-4.6 3.6z" />
          <path d="M28 5.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z" opacity="0.9" />
        </svg>
      );
    case 'alors':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="17.2" cy="7.5" r="3.5" />
          <path d="M15 12.6c2.6-.4 4.8.4 6 2.5l2.2 4.2-2.6 1.5-1.1-2.1.6 13.3a1.5 1.5 0 0 1-3 .2l-.8-7.4-2.5 7.3a1.5 1.5 0 0 1-2.8-1l3.1-9.2-1.3-5.6-3.2 3.2a1.5 1.5 0 1 1-2.1-2.1l4.8-4.7c.7-.6 1.7-.9 2.7-.3z" />
          <path d="M26 9.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM28.2 4v6.8h-1.6V5.6l-3.4.9V4.9z" opacity="0.92" />
        </svg>
      );
    case 'backflip':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="24" cy="11" r="3.3" />
          <path d="M21 13.8c-3.8-1.4-7.8-.2-10.2 3.2l-1.5 2.1a1.5 1.5 0 0 0 2.4 1.8l1.6-2.2c1.4-1.8 3.6-2.5 5.9-1.8l-3.2 5.4c-.7 1.2-.2 2.8 1.1 3.3l4.6 1.8a1.5 1.5 0 0 0 1.1-2.8l-3.3-1.3 2.5-4.3 3.7 1.4a1.5 1.5 0 0 0 1.1-2.8l-5.8-2.8z" />
          <path d="M8.5 11.5a11 11 0 0 1 14-5.5" fill="none" stroke="white" strokeWidth="1.8" strokeDasharray="2.5 2.5" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'balltricks':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="15" cy="7.2" r="3.3" />
          <path d="M12.8 12.2h4.2l4.8 3.4a1.4 1.4 0 0 1-1.6 2.3l-3.1-2.1v5.8l5.1 2.2a1.5 1.5 0 0 1-1.2 2.7l-4.2-1.8-1.8 7a1.5 1.5 0 0 1-2.9-.8l1.8-8.6V17l-3.2 2.3a1.4 1.4 0 0 1-1.6-2.3z" />
          <circle cx="27" cy="24.5" r="3.4" />
        </svg>
      );
    case 'floss':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.5" r="3.4" />
          <path d="M15.4 12.4h5.2c1.2 0 2.2.9 2.4 2.1l.4 2.8 5.2 4.6a1.4 1.4 0 0 1-1.9 2.1l-4-3.5.9 10.6a1.5 1.5 0 0 1-3 .3L19 23.6l-1.8 7.8a1.5 1.5 0 0 1-2.9-.7l1.8-9.2-5.7 3.8a1.4 1.4 0 0 1-1.6-2.3l6.6-4.4-.5-4.1c-.1-1.2.9-2.1 2.1-2.1z" />
        </svg>
      );
    case 'swag':
    case 'hype':
    case 'dancer':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.2" r="3.4" />
          <path d="M14.8 12.2h6.4l5.8-3.8a1.5 1.5 0 0 1 1.7 2.5l-6.1 4.1-.3 6.2 2.8 9.2a1.5 1.5 0 0 1-2.9.9L19 23.4l-3.4 8a1.5 1.5 0 0 1-2.8-1.2l3-8.6-.5-5.6-6.2 3.1a1.5 1.5 0 0 1-1.3-2.7l7-4.2z" />
        </svg>
      );
    case 'mbappe':
    case 'crown':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.6" r="3.5" />
          <path d="M14.5 12.8h7c1.6 0 2.9 1.3 2.9 2.9v2.2c0 1.4-1.1 2.5-2.5 2.5h-1v11a1.5 1.5 0 0 1-3 0v-7.5h-1.8v7.5a1.5 1.5 0 0 1-3 0v-11h-1a2.5 2.5 0 0 1-2.5-2.5v-2.2c0-1.6 1.3-2.9 2.9-2.9z" />
          <path d="M13 17.5h10" stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />
        </svg>
      );
    case 'yamal':
    case 'neymar':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.5" r="3.4" />
          <path d="M15.2 12.5h5.6l3.8 5.2a1.4 1.4 0 0 1-2.2 1.7l-1.9-2.5v4.8l3.2 8.7a1.5 1.5 0 0 1-2.8 1l-2.9-7.8-2.9 7.8a1.5 1.5 0 0 1-2.8-1l3.2-8.7v-4.8l-1.9 2.5a1.4 1.4 0 0 1-2.2-1.7z" />
        </svg>
      );
    case 'laugh':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="8.2" r="3.7" />
          <path d="M13.5 14h9l2.4 7.5a1.5 1.5 0 0 1-2.9.9l-1.3-4.1v12.2a1.5 1.5 0 0 1-3 0v-6h-1.4v6a1.5 1.5 0 0 1-3 0V18.3l-1.3 4.1a1.5 1.5 0 0 1-2.9-.9z" />
        </svg>
      );
    case 'captain':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.2" r="3.4" />
          <path d="M12.5 5.4h11l-1.5-2.6h-8z" opacity="0.92" />
          <path d="M14.6 12.2h6.8l5.8-2.8a1.5 1.5 0 0 1 1.2 2.7l-5.6 2.9 1.6 6.2 4.1 3.6a1.5 1.5 0 0 1-2 2.2l-4.2-3.7-2.7 1.1-2.7-1.1-4.2 3.7a1.5 1.5 0 0 1-2-2.2l4.1-3.6 1.6-6.2-5.6-2.9a1.5 1.5 0 0 1 1.2-2.7z" />
        </svg>
      );
    case 'groove':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.4" r="3.4" />
          <path d="M14.8 12.4h6.4l6.2 2.2a1.5 1.5 0 0 1-.8 2.9l-4.2-1.2-1.2 5.4 3.4 8.6a1.5 1.5 0 0 1-2.8 1.1L18.4 24l-3.4 7.4a1.5 1.5 0 0 1-2.8-1.1l3.4-8.6-1.2-5.4-4.2 1.2a1.5 1.5 0 0 1-.8-2.9z" />
          <path d="M7.5 11.2a1.4 1.4 0 0 1 2 0l1.6 1.6m17.4-1.6a1.4 1.4 0 0 0-2 0l-1.6 1.6" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
        </svg>
      );
    case 'boogie':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.2" r="3.4" />
          <path d="M14.5 12.2h7l4.6-5.2a1.5 1.5 0 0 1 2.2 2l-4.8 5.6.4 6.1 3 9a1.5 1.5 0 0 1-2.8 1l-3-7.6-3.1 7.6a1.5 1.5 0 0 1-2.8-1l3-9 .4-6.1-4.8-5.6a1.5 1.5 0 0 1 2.2-2z" />
          <circle cx="6.2" cy="8.2" r="1.7" opacity="0.9" />
          <circle cx="29.8" cy="8.2" r="1.7" opacity="0.9" />
        </svg>
      );
    default:
      // wave
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="white" aria-hidden="true">
          <circle cx="18" cy="7.6" r="3.5" />
          <path d="M15 12.6h6l4.6-6a1.5 1.5 0 0 1 2.4 1.8l-5.2 6.8v15.4a1.5 1.5 0 0 1-3 0v-7h-1.6v7a1.5 1.5 0 0 1-3 0V19.6l-3.6 3.6a1.5 1.5 0 0 1-2.1-2.1z" />
        </svg>
      );
  }
};

function describeArcSlice(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + outerR * Math.cos(rad(startDeg));
  const y1 = cy + outerR * Math.sin(rad(startDeg));
  const x2 = cx + outerR * Math.cos(rad(endDeg));
  const y2 = cy + outerR * Math.sin(rad(endDeg));
  const x3 = cx + innerR * Math.cos(rad(endDeg));
  const y3 = cy + innerR * Math.sin(rad(endDeg));
  const x4 = cx + innerR * Math.cos(rad(startDeg));
  const y4 = cy + innerR * Math.sin(rad(startDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const EmoteWheel: React.FC<EmoteWheelProps> = ({
  open,
  ownedKeys,
  activeEmoteIdx,
  onSelectEmote,
  onStopEmote,
  onClose,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [aimDeg, setAimDeg] = useState<number | null>(null);

  const ownedEmotes = useMemo(() => {
    const out: Array<{ idx: number; item: (typeof EMOTES)[number] }> = [];
    EMOTES.forEach((item, idx) => {
      if (ownedKeys.includes(`em${idx}`)) {
        out.push({ idx, item });
      }
    });
    if (out.length === 0 && EMOTES[0]) {
      out.push({ idx: 0, item: EMOTES[0] });
    }
    return out;
  }, [ownedKeys]);

  useEffect(() => {
    if (!open) {
      setHoveredIdx(null);
      setAimDeg(null);
    }
  }, [open]);

  // Smooth Right-Stick radial slice aiming while the wheel is open
  useEffect(() => {
    if (!open || ownedEmotes.length === 0) return;
    let rafId = 0;
    let lastSliceIdx: number | null = null;
    let lastAim = -999;

    const pollStick = () => {
      const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
      if (pads) {
        let pad: Gamepad | null = null;
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (p && p.connected) {
            pad = p;
            break;
          }
        }
        if (pad) {
          const rx = pad.axes[2] ?? 0;
          const ry = pad.axes[3] ?? 0;
          const lx = pad.axes[0] ?? 0;
          const ly = pad.axes[1] ?? 0;
          const rMag = Math.hypot(rx, ry);
          const lMag = Math.hypot(lx, ly);
          const ax = rMag >= 0.34 ? rx : lMag >= 0.45 ? lx : 0;
          const ay = rMag >= 0.34 ? ry : lMag >= 0.45 ? ly : 0;
          if (Math.hypot(ax, ay) >= 0.34) {
            // 0 deg = straight up (12 o'clock), clockwise positive
            const rawDeg = (Math.atan2(ax, -ay) * 180) / Math.PI;
            const normDeg = (rawDeg + 360) % 360;
            const step = 360 / ownedEmotes.length;
            const slicePos = Math.floor(((normDeg + step / 2) % 360) / step) % ownedEmotes.length;
            const targetEmIdx = ownedEmotes[slicePos].idx;
            if (targetEmIdx !== lastSliceIdx) {
              lastSliceIdx = targetEmIdx;
              setHoveredIdx(targetEmIdx);
            }
            if (Math.abs(normDeg - lastAim) > 4) {
              lastAim = normDeg;
              setAimDeg(normDeg);
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(pollStick);
    };
    rafId = window.requestAnimationFrame(pollStick);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, ownedEmotes]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const count = ownedEmotes.length;
  const stepDeg = 360 / Math.max(1, count);
  const gapDeg = count > 8 ? 2.4 : 3.2;
  const cx = 190;
  const cy = 190;
  const outerR = 176;
  const innerR = 92;
  const iconR = (outerR + innerR) / 2;

  const focusedEntry =
    ownedEmotes.find((e) => e.idx === (hoveredIdx ?? activeEmoteIdx)) ?? null;

  return (
    <div
      data-gp-scope="emote_wheel"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040814]/42 select-none pointer-events-auto"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="relative -mt-4 sm:-mt-6 w-[300px] h-[300px] sm:w-[384px] sm:h-[384px] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fortnite-Style Dark Radial Wedge Ring with Transparent Hollow Center over the Hero */}
        <svg
          viewBox="0 0 380 380"
          className="absolute inset-0 w-full h-full drop-shadow-[0_14px_34px_rgba(0,0,0,0.65)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="fnSliceActive" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00d2ff" />
              <stop offset="55%" stopColor="#1e90ff" />
              <stop offset="100%" stopColor="#0055d4" />
            </linearGradient>
            <linearGradient id="fnSliceIdle" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(16, 26, 48, 0.88)" />
              <stop offset="100%" stopColor="rgba(7, 13, 28, 0.92)" />
            </linearGradient>
          </defs>

          {ownedEmotes.map(({ idx }, i) => {
            const start = i * stepDeg + gapDeg / 2 - stepDeg / 2;
            const end = (i + 1) * stepDeg - gapDeg / 2 - stepDeg / 2;
            const isHighlighted = hoveredIdx === idx || activeEmoteIdx === idx;
            const d = describeArcSlice(cx, cy, innerR, outerR, start, end);
            return (
              <path
                key={`wedge-${idx}`}
                d={d}
                fill={isHighlighted ? 'url(#fnSliceActive)' : 'url(#fnSliceIdle)'}
                stroke={isHighlighted ? '#e0f7ff' : 'rgba(255,255,255,0.22)'}
                strokeWidth={isHighlighted ? 3 : 1.5}
              />
            );
          })}

          {/* Crisp thin outer ring highlight */}
          <circle
            cx={cx}
            cy={cy}
            r={outerR + 3}
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.5"
          />
          <circle
            cx={cx}
            cy={cy}
            r={innerR - 2}
            fill="none"
            stroke="rgba(255,255,255,0.26)"
            strokeWidth="1.5"
          />

          {/* Directional pointer arrow when aiming with Right Stick */}
          {aimDeg !== null && (
            <g transform={`rotate(${aimDeg.toFixed(1)} ${cx} ${cy})`}>
              <polygon
                points={`${cx},${cy - innerR + 10} ${cx - 8},${cy - innerR + 24} ${cx + 8},${cy - innerR + 24}`}
                fill="#00e5ff"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>

        {/* Interactive Wedge Icon Buttons */}
        {ownedEmotes.map(({ idx, item }, i) => {
          const midDeg = i * stepDeg;
          const rad = ((midDeg - 90) * Math.PI) / 180;
          const leftPct = 50 + (Math.cos(rad) * iconR * 100) / 380;
          const topPct = 50 + (Math.sin(rad) * iconR * 100) / 380;
          const isHighlighted = hoveredIdx === idx || activeEmoteIdx === idx;
          const iconPx = count > 9 ? 24 : 30;

          return (
            <button
              key={`wheel-em-${idx}`}
              type="button"
              data-gp-slice={idx}
              data-gp-active={hoveredIdx === idx ? 'true' : undefined}
              data-gp-default={isHighlighted ? 'true' : undefined}
              aria-label={item.n}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onClick={() => onSelectEmote(idx)}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                transform: `translate(-50%, -50%) scale(${isHighlighted ? 1.18 : 1})`,
              }}
              className="absolute z-10 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-transparent text-white transition-transform duration-100 cursor-pointer focus:outline-none"
            >
              <span className="relative flex items-center justify-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]">
                <DancerSilhouette styleId={item.style} size={iconPx} />
                {item.audioUrl && (
                  <span
                    className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#38bdf8] text-[#041428] shadow"
                    title="بالموسيقى"
                  >
                    <Music className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </span>
            </button>
          );
        })}

        {/* Floating Name Pill at Top of Ring (keeps center 100% transparent over dancing hero!) */}
        {focusedEntry && (
          <div className="pointer-events-none fixed left-1/2 top-[13%] sm:top-[11%] -translate-x-1/2 flex items-center gap-1.5 rounded-full border-2 border-[#38bdf8]/80 bg-[#071229]/90 px-4 py-1 text-xs sm:text-sm font-black text-white shadow-xl whitespace-nowrap">
            {focusedEntry.item.audioUrl && <Music className="w-3.5 h-3.5 text-[#38bdf8]" />}
            <span>{focusedEntry.item.n}</span>
          </div>
        )}

        {/* Minimal Center-Bottom Controls below ring */}
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2">
          {activeEmoteIdx !== null && (
            <button
              type="button"
              aria-label="إيقاف الرقصة"
              onClick={onStopEmote}
              className="flex items-center gap-1.5 rounded-full border-2 border-white/40 bg-[#f97316] px-4 py-1.5 text-xs font-black text-white shadow-lg hover:brightness-110 active:scale-95 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-white" />
              <span>إيقاف</span>
            </button>
          )}
          <button
            type="button"
            aria-label="إغلاق دائرة الرقصات"
            onClick={onClose}
            className="flex items-center gap-1 rounded-full border-2 border-white/40 bg-[#0a1833]/92 px-4 py-1.5 text-xs font-black text-white shadow-lg hover:bg-[#162d5a] active:scale-95 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[2.8]" />
            <span>إغلاق</span>
          </button>
        </div>
      </div>
    </div>
  );
};
