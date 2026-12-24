import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, X, Zap } from 'lucide-react';
import {
  ACHIEVEMENTS,
  claimAllRewards,
  MAX_DAILY_MISSION_REFRESHES,
  MISSION_POOL,
  type PlayerSaveData,
} from '../game/rules';
import { CoinIcon, GemIcon } from './GameIcons';

interface MissionsModalProps {
  open: boolean;
  save: PlayerSaveData;
  onClaimDaily: (slotIdx: number) => void;
  onReplaceDaily: (slotIdx: number) => void;
  onClaimAchievement: (achId: string) => void;
  onClaimAll: () => void;
  onClose: () => void;
}

const BURST_CLASSES = [
  'coin-burst-0',
  'coin-burst-1',
  'coin-burst-2',
  'coin-burst-3',
  'coin-burst-4',
  'coin-burst-5',
];

export const MissionsModal: React.FC<MissionsModalProps> = ({
  open,
  save,
  onClaimDaily,
  onReplaceDaily,
  onClaimAchievement,
  onClaimAll,
  onClose,
}) => {
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (!open) setBurstKey(0);
  }, [open]);

  if (!open) return null;

  const previewAll = claimAllRewards(save);
  const refreshesLeft = Math.max(
    0,
    Math.min(MAX_DAILY_MISSION_REFRESHES, save.ch.r ?? MAX_DAILY_MISSION_REFRESHES)
  );

  const triggerBurst = () => {
    setBurstKey((k) => k + 1);
  };

  return (
    <div data-gp-scope="missions" className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/75 p-4 pointer-events-auto">
      <div className="anim-pop relative flex flex-col w-full max-w-lg max-h-[88vh] rounded-3xl border-2 border-[#ce93d8]/65 bg-[#101933] shadow-2xl overflow-hidden">
        {/* Coin Celebration Burst Particles */}
        {burstKey > 0 && (
          <div
            key={burstKey}
            className="pointer-events-none fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2"
            aria-hidden="true"
          >
            {BURST_CLASSES.map((cls, idx) => (
              <div key={cls} className={`absolute ${cls}`}>
                {idx % 3 === 2 ? (
                  <GemIcon className="w-6 h-6 drop-shadow-lg" />
                ) : (
                  <CoinIcon className="w-6 h-6 drop-shadow-lg" />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-b border-white/15 bg-[#182449] px-5 py-3.5">
          <div>
            <h2 className="font-display text-xl font-black text-[#ffd54f]">التحديات والإنجازات</h2>
            <p className="text-xs font-bold text-white/70">
              سلسلة الدخول اليومي: <span className="text-[#4ade80] tabular-nums">{save.lg.s}</span> يوم
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="arena-scroll overflow-y-auto p-4 space-y-4">
          {/* Claim All Banner Button */}
          {previewAll.ok && (
            <button
              type="button"
              onClick={() => {
                triggerBurst();
                onClaimAll();
              }}
              className="sg-btn-green flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 font-display text-sm sm:text-base font-black hover:brightness-105 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Zap className="w-5 h-5 fill-current" />
                <span>استلام الكل ⚡ ({previewAll.claimedCount})</span>
              </span>
              <span className="flex items-center gap-2 text-xs sm:text-sm font-black tabular-nums">
                {previewAll.coinsAdded > 0 && (
                  <span className="flex items-center gap-1 rounded-xl bg-[#052e16]/80 px-2.5 py-0.5 text-[#ffe082]">
                    <CoinIcon className="w-3.5 h-3.5" />+{previewAll.coinsAdded}
                  </span>
                )}
                {previewAll.gemsAdded > 0 && (
                  <span className="flex items-center gap-1 rounded-xl bg-[#052e16]/80 px-2.5 py-0.5 text-[#f8bbd0]">
                    <GemIcon className="w-3.5 h-3.5" />+{previewAll.gemsAdded}
                  </span>
                )}
              </span>
            </button>
          )}

          {/* Daily Missions */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-black text-[#9be7ff]">تحديات اليوم</h3>
              <span className="rounded-lg border border-[#4cc9f0]/30 bg-[#0d152a] px-2 py-0.5 text-[11px] font-extrabold text-[#9be7ff] tabular-nums">
                تبديل متبقي: {refreshesLeft}/{MAX_DAILY_MISSION_REFRESHES}
              </span>
            </div>
            <div className="space-y-2">
              {save.ch.l.map((slot, idx) => {
                const mission = MISSION_POOL[slot.i];
                if (!mission) return null;
                const pct = Math.min(100, Math.round((slot.p / mission.g) * 100));
                const ready = !slot.c && slot.p >= mission.g;

                return (
                  <div
                    key={`${slot.i}-${idx}`}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-2xl border border-white/15 bg-[#162244] p-3"
                  >
                    <div className="flex-1 min-w-[160px]">
                      <div className="text-xs sm:text-sm font-extrabold text-white">{mission.n}</div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-white/15 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#4cc9f0] to-[#4ade80] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-black tabular-nums text-white/80">
                          {slot.p}/{mission.g}
                        </span>
                      </div>
                    </div>

                    {slot.c ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="flex items-center gap-1 rounded-xl bg-[#4ade80]/20 px-2.5 py-1.5 text-[11px] font-black text-[#4ade80]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> مكتمل
                        </span>
                        <button
                          type="button"
                          disabled={refreshesLeft <= 0}
                          onClick={() => onReplaceDaily(idx)}
                          className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition-all ${
                            refreshesLeft > 0
                              ? 'border border-[#4cc9f0]/60 bg-[#0f2f4d] text-[#9be7ff] hover:bg-[#16426b] cursor-pointer'
                              : 'bg-white/10 text-white/40 cursor-not-allowed'
                          }`}
                          title={refreshesLeft > 0 ? 'تبديل بتحدي يومي جديد فوراً' : 'تم استنفاد تبديلات اليوم (3/3)'}
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>{refreshesLeft > 0 ? 'تبديل بتحدي جديد 🔄' : 'انتهى اليوم'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => {
                          triggerBurst();
                          onClaimDaily(idx);
                        }}
                        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black tabular-nums transition-all shrink-0 ${
                          ready
                            ? 'bg-[#ffca28] text-[#261200] hover:brightness-105 cursor-pointer shadow-md'
                            : 'bg-white/10 text-white/50 cursor-not-allowed'
                        }`}
                      >
                        <CoinIcon className="w-3.5 h-3.5" />
                        <span>{ready ? `استلم ${mission.r}` : mission.r}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Achievements */}
          <div>
            <h3 className="text-xs font-black text-[#ce93d8] mb-2">الإنجازات الدائمة</h3>
            <div className="space-y-2">
              {ACHIEVEMENTS.map((ach) => {
                const val = Math.min(ach.g, save.st[ach.k] || 0);
                const claimed = Boolean(save.ac[ach.id]);
                const ready = !claimed && val >= ach.g;
                const pct = Math.min(100, Math.round((val / ach.g) * 100));

                return (
                  <div
                    key={ach.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#162244] p-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-white">{ach.n}</div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-white/15 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#ce93d8] to-[#e040fb]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-black tabular-nums text-white/80">
                          {val}/{ach.g}
                        </span>
                      </div>
                    </div>

                    {claimed ? (
                      <span className="flex items-center gap-1 rounded-xl bg-[#4ade80]/20 px-3 py-1.5 text-xs font-black text-[#4ade80]">
                        <CheckCircle2 className="w-4 h-4" /> تم
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => {
                          triggerBurst();
                          onClaimAchievement(ach.id);
                        }}
                        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black tabular-nums transition-all ${
                          ready
                            ? 'bg-[#e040fb] text-white hover:brightness-110 cursor-pointer shadow-md'
                            : 'bg-white/10 text-white/50 cursor-not-allowed'
                        }`}
                      >
                        <GemIcon className="w-3.5 h-3.5" />
                        <span>{ready ? `استلم ${ach.r}` : ach.r}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
