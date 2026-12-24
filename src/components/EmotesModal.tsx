import React, { useEffect, useState } from 'react';
import { Lock, Music, Play, Smile, Square, X } from 'lucide-react';
import { EMOTES, type EmoteStyleId } from '../game/rules';

interface EmotesModalProps {
  open: boolean;
  ownedIds: string[];
  activeEmoteIdx: number | null;
  onPlayEmote: (idx: number) => void;
  onStopEmote: () => void;
  onOpenShopEmotes: () => void;
  onClose: () => void;
}

type EmoteCategory = 'all' | 'greet' | 'celebrate' | 'dance' | 'ninja';

const CATEGORY_MAP: Record<EmoteStyleId, Exclude<EmoteCategory, 'all'>> = {
  wave: 'greet',
  crown: 'greet',
  laugh: 'greet',
  sui: 'celebrate',
  yamal: 'celebrate',
  neymar: 'celebrate',
  mbappe: 'celebrate',
  floss: 'dance',
  dancer: 'dance',
  swag: 'dance',
  hype: 'dance',
  alors: 'dance',
  festive: 'dance',
  captain: 'dance',
  groove: 'dance',
  boogie: 'dance',
  backflip: 'ninja',
  balltricks: 'ninja',
};

const CATEGORIES: Array<{ id: EmoteCategory; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'greet', label: 'تحية' },
  { id: 'celebrate', label: 'احتفال' },
  { id: 'dance', label: 'رقص إيقاعي' },
  { id: 'ninja', label: 'حركة نينجا' },
];

export const EmotesModal: React.FC<EmotesModalProps> = ({
  open,
  ownedIds,
  activeEmoteIdx,
  onPlayEmote,
  onStopEmote,
  onOpenShopEmotes,
  onClose,
}) => {
  const [category, setCategory] = useState<EmoteCategory>('all');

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

  const filtered = EMOTES.map((em, idx) => ({ em, idx })).filter(
    ({ em }) => category === 'all' || CATEGORY_MAP[em.style] === category
  );

  return (
    <div
      data-gp-scope="emotes"
      dir="rtl"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040a1a]/70 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="sg-panel flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#132d6b] to-[#0a1b42] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#081229] bg-[#0b1f4d] px-4 py-3">
          <div className="flex items-center gap-2">
            <Smile className="w-5 h-5 text-[#38bdf8]" />
            <h2 className="sg-title font-display text-lg sm:text-xl font-black text-[#ffe047]">
              الرقصات والحركات
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {activeEmoteIdx !== null && (
              <button
                type="button"
                onClick={onStopEmote}
                className="flex items-center gap-1 rounded-xl border-2 border-[#081229] bg-[#ef4444] px-3 py-1 text-xs font-black text-white shadow-[0_3px_0_#081229] hover:brightness-110 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-white" />
                <span>إيقاف</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#081229] bg-[#1b3c82] text-white hover:bg-[#244ea8] cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto arena-scroll border-b border-white/10 bg-[#0d2254] px-3 py-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 rounded-xl border border-[#081229] px-3 py-1 text-xs font-black transition cursor-pointer ${
                category === c.id
                  ? 'bg-[#ffd54f] text-[#221400]'
                  : 'bg-[#14306e] text-white/85 hover:bg-[#1c408f]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Emotes Grid */}
        <div className="arena-scroll flex-1 overflow-y-auto p-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {filtered.map(({ em, idx }) => {
              const owned = idx === 0 || em.p === 0 && !em.gemPrice || ownedIds.includes(`em${idx}`);
              const isPlaying = activeEmoteIdx === idx;
              const hex = `#${em.c.toString(16).padStart(6, '0')}`;
              return (
                <button
                  key={em.style}
                  type="button"
                  onClick={() => {
                    if (owned) {
                      onPlayEmote(idx);
                      onClose();
                    } else {
                      onClose();
                      onOpenShopEmotes();
                    }
                  }}
                  className={`relative flex flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-2.5 text-center transition cursor-pointer ${
                    isPlaying
                      ? 'border-[#ffd54f] bg-[#1d3f8a] shadow-[0_4px_0_#081229]'
                      : owned
                        ? 'border-[#081229] bg-[#102657] hover:bg-[#183880] shadow-[0_4px_0_#081229]'
                        : 'border-[#081229] bg-[#0b1838] opacity-80 hover:opacity-100'
                  }`}
                >
                  {em.audioUrl && (
                    <span className="absolute right-2 top-2 flex items-center gap-0.5 rounded-full bg-[#ffd54f] px-1.5 py-0.5 text-[9px] font-black text-[#221400]">
                      <Music className="w-2.5 h-2.5" />
                      صوت
                    </span>
                  )}
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/80 shadow"
                    style={{ backgroundColor: hex }}
                  >
                    {owned ? (
                      <Play className="w-5 h-5 fill-white text-white" />
                    ) : (
                      <Lock className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-black text-white leading-tight">{em.n}</p>
                    <p className="text-[10px] font-bold text-[#93c5fd] mt-0.5">
                      {isPlaying ? 'قيد التشغيل' : owned ? 'اضغط للعرض' : 'متاح في المتجر'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
