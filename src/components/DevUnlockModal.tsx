import React, { useState } from 'react';
import { Lock, Unlock, X } from 'lucide-react';
import { checkDevUnlockCode, setDevRoomUnlocked } from '../game/contentManifest';

interface DevUnlockModalProps {
  open: boolean;
  onUnlocked: () => void;
  onClose: () => void;
}

export const DevUnlockModal: React.FC<DevUnlockModalProps> = ({ open, onUnlocked, onClose }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checkDevUnlockCode(code)) {
      setDevRoomUnlocked(true);
      setCode('');
      setError(null);
      onUnlocked();
    } else {
      setError('رمز المطور غير صحيح.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 pointer-events-auto">
      <div className="w-full max-w-sm rounded-2xl border-2 border-[#38bdf8]/50 bg-[#0f172a] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-[#38bdf8]">
            <Lock className="w-5 h-5" />
            <h2 className="font-display text-lg font-black text-white">فتح غرفة المطور</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-[#ef4444] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <p className="text-xs font-bold text-white/75 leading-relaxed">
            هذا القسم مخصص للمطورين لاختبار السكنات (GLB)، الحركات، الأداء، واستيراد حزم المحتوى (.ZIP) بأمان.
          </p>
          <input
            type="password"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
            placeholder="أدخل رمز المطور"
            autoFocus
            className="w-full rounded-xl border border-white/20 bg-[#0b1121] px-3.5 py-2.5 text-sm font-bold text-white focus:border-[#38bdf8] focus:outline-none"
          />
          {error && <p className="text-xs font-black text-[#f87171]">{error}</p>}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0284c7] py-2.5 text-sm font-black text-white hover:bg-[#0ea5e9] cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            <span>تفعيل والدخول للـ Sandbox</span>
          </button>
        </form>
      </div>
    </div>
  );
};
