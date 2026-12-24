import React from 'react';
import { Home, Play, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  open: boolean;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onOpenSettings?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToLobby: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  soundEnabled = true,
  onToggleSound,
  onOpenSettings,
  onResume,
  onRestart,
  onExitToLobby,
}) => {
  if (!open) return null;

  return (
    <div data-gp-scope="pause" className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/75 p-4 pointer-events-auto">
      <div className="anim-pop w-full max-w-xs rounded-3xl border-2 border-[#4cc9f0]/60 bg-[#101933] p-6 text-center shadow-2xl space-y-3">
        <h2 className="font-display text-2xl font-black text-[#ffd54f]">إيقاف مؤقت</h2>

        <div className="pt-1 space-y-2.5">
          <button
            type="button"
            data-gp-default="true"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 font-display text-base font-black text-[#052410] shadow-lg hover:brightness-105 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#052410]" />
            <span>متابعة اللعب</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-[#1a2749] py-2 text-xs font-black text-white hover:bg-[#233461] cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#7ee8fa]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#ff6b6b]" />
                )}
                <span>{soundEnabled ? 'الصوت: مفعّل' : 'الصوت: مكتوم'}</span>
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-[#1a2749] py-2 text-xs font-black text-white hover:bg-[#233461] cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#ffd54f]" />
                <span>الإعدادات</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-[#1a2749] py-2.5 text-sm font-black text-white hover:bg-[#233461] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#ffd54f]" />
            <span>إعادة الجولة</span>
          </button>

          <button
            type="button"
            onClick={onExitToLobby}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#ff5252]/40 bg-[#2d1420] py-2.5 text-sm font-black text-[#ff9e9e] hover:bg-[#3f1a2c] cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>العودة للوبي</span>
          </button>

          <div className="pt-1 text-[10px] font-bold text-white/50">
            Options / Esc للمتابعة · ○ للرجوع
          </div>
        </div>
      </div>
    </div>
  );
};
