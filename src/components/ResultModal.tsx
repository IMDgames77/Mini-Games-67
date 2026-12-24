import React, { useEffect, useState } from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { type MatchResultPayload } from '../game/modes/types';
import { CoinIcon, GemIcon, StarIcon } from './GameIcons';

interface ResultModalProps {
  result: (MatchResultPayload & { xpEarned: number; leveledUp: boolean; levelUpGems: number }) | null;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  result,
  onPlayAgain,
  onReturnToLobby,
}) => {
  const [counts, setCounts] = useState({ coins: 0, gems: 0, xp: 0 });

  useEffect(() => {
    if (!result) return;
    let raf = 0;
    const start = performance.now();
    const dur = 620;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      setCounts({
        coins: Math.round(result.coins * ease),
        gems: Math.round(result.gems * ease),
        xp: Math.round(result.xpEarned * ease),
      });
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [result]);

  if (!result) return null;

  return (
    <div data-gp-scope="result" className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/80 p-4 pointer-events-auto">
      <div
        className={`anim-pop w-full max-w-sm rounded-3xl border-2 p-6 text-center shadow-2xl space-y-4 ${
          result.won
            ? 'border-[#ffd54f] bg-gradient-to-b from-[#172852] to-[#0e1730]'
            : 'border-[#ff5252]/70 bg-gradient-to-b from-[#2b1525] to-[#11162a]'
        }`}
      >
        <div className="flex flex-col items-center">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 mb-2 ${
              result.won
                ? 'border-[#ffd54f] bg-[#ffd54f]/15 text-[#ffd54f]'
                : 'border-[#ff8a80] bg-[#ff5252]/15 text-[#ff8a80]'
            }`}
          >
            <Trophy className="w-8 h-8" />
          </div>
          <h2
            className={`font-display text-2xl sm:text-3xl font-black ${
              result.won ? 'text-[#ffd54f]' : 'text-[#ff8a80]'
            }`}
          >
            {result.title}
          </h2>
          {result.leveledUp && (
            <div className="mt-1 rounded-full bg-[#4ade80]/20 border border-[#4ade80] px-3 py-0.5 text-xs font-black text-[#4ade80]">
              ترقية مستوى! +{result.levelUpGems} جوهرة
            </div>
          )}
        </div>

        {/* Mastery Metrics */}
        <div className="grid grid-cols-2 gap-2">
          {result.metrics.map((m) => (
            <div key={m.label} className="rounded-2xl border border-white/15 bg-black/25 px-3 py-2">
              <div className="text-[11px] font-bold text-white/65">{m.label}</div>
              <div className="font-display text-lg font-black tabular-nums text-white">{m.value}</div>
            </div>
          ))}
        </div>

        {/* Rewards Earned */}
        <div className="flex items-center justify-center gap-4 rounded-2xl border border-white/15 bg-[#0b1224]/80 py-2.5 px-4">
          <div className="flex items-center gap-1.5 text-sm font-black tabular-nums text-[#ffe082]">
            <CoinIcon className="w-4 h-4" /> +{counts.coins}
          </div>
          {result.gems > 0 && (
            <div className="flex items-center gap-1.5 text-sm font-black tabular-nums text-[#f8bbd0]">
              <GemIcon className="w-4 h-4" /> +{counts.gems}
            </div>
          )}
          <div className="flex items-center gap-1.5 text-sm font-black tabular-nums text-[#9be7ff]">
            <StarIcon className="w-4 h-4" /> +{counts.xp} XP
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            data-start="true"
            data-gp-default="true"
            onClick={onPlayAgain}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#ffca28] to-[#ff6f00] py-2.5 font-display text-base font-black text-[#1f0f00] shadow-lg hover:brightness-105 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>العب مجدداً</span>
          </button>

          <button
            type="button"
            onClick={onReturnToLobby}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-[#162244] py-2.5 font-display text-base font-black text-white hover:bg-[#1f3060] cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>اللوبي</span>
          </button>
        </div>
      </div>
    </div>
  );
};
