import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'topbar' }) => {
  const { isInstallable, isInstalled, isIOS, isMobileBrowser, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  // Show in TopBar whenever native prompt is ready OR on mobile browser (iOS/Android)
  // Always show in Settings modal so desktop/mobile users can install anytime
  if (variant === 'topbar' && !isInstallable && !isMobileBrowser) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'topbar' ? (
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            void handleClick();
          }}
          className="flex items-center gap-1 rounded-xl sm:rounded-2xl border-2 border-[#4ade80]/65 bg-[#0f2922]/95 px-2 py-1 sm:px-3 sm:py-1.5 text-xs font-black text-[#86efac] hover:bg-[#173d33] transition-colors shadow-lg cursor-pointer shrink-0"
          title="تثبيت اللعبة كتطبيق على الهاتف"
          aria-label="تثبيت التطبيق"
        >
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="hidden sm:inline">تثبيت التطبيق</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#4ade80]/55 bg-[#102b24] px-4 py-2.5 text-xs font-black text-[#86efac] hover:bg-[#173b32] transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4" />
          <span>{isInstallable ? 'تثبيت ساحة الأبطال كتطبيق الآن' : 'طريقة تثبيت اللعبة على الهاتف (PWA)'}</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a16]/80 p-4 pointer-events-auto">
          <div className="anim-pop w-full max-w-sm rounded-3xl border-2 border-[#4ade80]/60 bg-[#101933] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#4ade80]" />
                <h3 className="font-display text-lg font-black text-[#ffd54f]">تثبيت التطبيق على الهاتف</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2.5 text-xs font-bold leading-relaxed text-white/90">
                <li className="flex items-center gap-2 rounded-xl bg-white/6 p-2.5">
                  <Share className="w-4 h-4 text-[#4cc9f0] shrink-0" />
                  <span>1. افتح اللعبة في متصفح Safari واضغط على زر «مشاركة».</span>
                </li>
                <li className="rounded-xl bg-white/6 p-2.5">
                  2. مرّر للأسفل واختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> (Add to Home Screen).
                </li>
                <li className="rounded-xl bg-white/6 p-2.5">
                  3. اضغط <strong>«إضافة»</strong> لتشغيل اللعبة بملء الشاشة كتطبيق مستقل.
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2.5 text-xs font-bold leading-relaxed text-white/90">
                <li className="rounded-xl bg-white/6 p-2.5">
                  1. اضغط على قائمة المتصفح (<strong>⋮</strong>) أعلى الشاشة في Chrome أو Edge.
                </li>
                <li className="rounded-xl bg-white/6 p-2.5">
                  2. اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.
                </li>
                <li className="rounded-xl bg-white/6 p-2.5">
                  3. استمتع باللعب بسرعة عالية ووضع الشاشة الكاملة مع حفظ الموارد محلياً!
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl bg-[#4ade80] py-2.5 text-xs font-black text-[#062413] hover:brightness-105 cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
