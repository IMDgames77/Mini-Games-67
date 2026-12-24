import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Save, Target, Trophy, UserCheck, X, Gamepad2, Coins } from 'lucide-react';
import { getLevelInfo, type PlayerSaveData } from '../game/rules';
import { getSkinAvatar } from '../game/thumbnails';
import { CoinIcon, GemIcon, StarIcon } from './GameIcons';

interface PlayerCardModalProps {
  open: boolean;
  save: PlayerSaveData;
  onUpdateName: (displayName: string) => void;
  onClose: () => void;
}

export const PlayerCardModal: React.FC<PlayerCardModalProps> = ({
  open,
  save,
  onUpdateName,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(save.displayName);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNameInput(save.displayName);
  }, [save.displayName, open]);

  const avatarUrl = useMemo(() => {
    if (!open) return null;
    return getSkinAvatar(save.sk, { guardMaskShape: save.guardMaskShape });
  }, [open, save.sk, save.guardMaskShape]);

  if (!open) return null;

  const { level, progressPct } = getLevelInfo(save.xp);

  const commitName = () => {
    const clean = nameInput.trim().slice(0, 40) || 'بطل الساحة';
    onUpdateName(clean);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  const stats = [
    { label: 'الانتصارات', value: save.st.win, icon: Trophy, color: '#ffd54f' },
    { label: 'الأهداف', value: save.st.goal, icon: Target, color: '#4ade80' },
    { label: 'عمليات القضاء', value: save.st.kill, icon: Flame, color: '#ff5252' },
    { label: 'المباريات', value: save.st.play, icon: Gamepad2, color: '#4cc9f0' },
    { label: 'عملات السباق', value: save.st.rcoin, icon: Coins, color: '#ffca28' },
    { label: 'أيام متتالية', value: save.lg.s, icon: UserCheck, color: '#ce93d8' },
  ];

  return (
    <div data-gp-scope="profile" className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/75 p-4 pointer-events-auto">
      <div className="anim-pop flex flex-col w-full max-w-md rounded-3xl border-2 border-[#4cc9f0]/65 bg-[#101933] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/15 bg-[#162346] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <StarIcon className="w-5 h-5" />
            <h2 className="font-display text-xl font-black text-[#ffd54f]">بطاقة اللاعب</h2>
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

        <div className="p-4 space-y-4">
          {/* Name & Level Summary */}
          <div className="rounded-2xl border border-white/15 bg-[#162244] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-[#ffd54f]/70 bg-gradient-to-b from-[#1e3a8a] to-[#0b1630] shadow-lg">
                  {avatarUrl && (
                    <img
                      src={avatarUrl}
                      alt={save.displayName}
                      className="h-full w-full object-cover object-top"
                    />
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold text-[#9be7ff]">المستوى {level}</div>
                  <div className="font-display text-lg font-black text-white">{save.displayName}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 text-xs font-black text-[#ffe082]">
                  <CoinIcon className="w-4 h-4" /> {save.coins.toLocaleString('en-US')}
                </div>
                <div className="flex items-center gap-1 text-xs font-black text-[#f8bbd0]">
                  <GemIcon className="w-4 h-4" /> {save.gems.toLocaleString('en-US')}
                </div>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ffd54f] to-[#ff9100]"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={40}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="اسم اللاعب"
                className="flex-1 rounded-xl border border-white/20 bg-[#0d152a] px-3 py-1.5 text-xs font-bold text-white focus:border-[#4cc9f0] focus:outline-none"
              />
              <button
                type="button"
                onClick={commitName}
                className="flex items-center gap-1 rounded-xl bg-[#4cc9f0] px-3 py-1.5 text-xs font-black text-[#081224] hover:brightness-105 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savedNotice ? 'تم!' : 'تحديث'}</span>
              </button>
            </div>
          </div>

          {/* Career Stats Grid */}
          <div className="grid grid-cols-3 gap-2">
            {stats.map((st) => {
              const Icon = st.icon;
              return (
                <div
                  key={st.label}
                  className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-[#162244]/90 p-2.5 text-center"
                >
                  <Icon className="w-4 h-4 mb-1" style={{ color: st.color }} />
                  <div className="font-display text-lg font-black tabular-nums text-white">
                    {st.value.toLocaleString('en-US')}
                  </div>
                  <div className="text-[10px] font-bold text-white/65">{st.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
