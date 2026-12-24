import React, { useEffect, useState } from 'react';
import { type GameMode } from '../game/rules';
import { HeroArenaEmblem, ModeEmblemIcon } from './GameIcons';

interface LoadingOverlayProps {
  visible: boolean;
  targetMode: GameMode;
  progress: number;
  stageLabel: string;
  isBoot?: boolean;
}

interface ModeLoadingTheme {
  title: string;
  subtitle: string;
  bgClass: string;
  rayColor: string;
  accentText: string;
  barGradient: string;
  badgeBorder: string;
  tips: string[];
}

const MODE_THEMES: Record<GameMode, ModeLoadingTheme> = {
  LOBBY: {
    title: 'ساحة الأبطال',
    subtitle: 'استعد للمنافسة في أضخم ساحة ثلاثية الأبعاد',
    bgClass:
      'bg-[radial-gradient(ellipse_at_top,#1e88ff_0%,#0d47a1_46%,#061b4d_100%)]',
    rayColor: 'rgba(255,224,102,0.14)',
    accentText: 'text-[#ffe066]',
    barGradient: 'from-[#00e5ff] via-[#ffe066] to-[#ff8f00]',
    badgeBorder: 'border-[#ffe066]',
    tips: [
      'جرّب السكنات والكارتات والأسلحة مباشرة على المنصة من المتجر!',
      'أكمل التحديات اليومية لتحصل على العملات والجواهر بسرعة!',
      'ادخل طور سوبر سوكر أو كلاش سكواد أو سباق الكارت بضغطة واحدة!',
    ],
  },
  HEADBALL: {
    title: 'سوبر سوكر',
    subtitle: 'مواجهة نارية بأجواء الملاعب العالمية',
    bgClass:
      'bg-[radial-gradient(ellipse_at_top,#10b981_0%,#065f46_46%,#062138_100%)]',
    rayColor: 'rgba(110,231,183,0.16)',
    accentText: 'text-[#7dffb3]',
    barGradient: 'from-[#38bdf8] via-[#4ade80] to-[#ffe066]',
    badgeBorder: 'border-[#4ade80]',
    tips: [
      'راقب حلقة الهبوط الذهبية واضغط القوة الخارقة عند اكتمال الشحن 100%!',
      'اضغط الاندفاع في اللحظة الحاسمة لتسديد قذيفة لا تُصد!',
      'كلما اقتربت الكرة من المرمى اشتعل حماس الجمهور داخل الملعب!',
    ],
  },
  LONEWOLF: {
    title: 'كلاش سكواد 4v4',
    subtitle: 'تكتيك، سرعة، وانتصارات متتالية',
    bgClass:
      'bg-[radial-gradient(ellipse_at_top,#ff8a00_0%,#b43403_46%,#2c1020_100%)]',
    rayColor: 'rgba(255,213,79,0.15)',
    accentText: 'text-[#ffd54f]',
    barGradient: 'from-[#ff5252] via-[#ff9100] to-[#ffe066]',
    badgeBorder: 'border-[#ffab40]',
    tips: [
      'استخدم الصناديق والحاويات كغطاء، واشترِ أسلحة أقوى بين الجولات!',
      'فز بأربع جولات قبل الخصم لتحقق الانتصار الكبير في المباراة!',
      'تنقّل فوق منصات القفز لمباغتة الخصم من الأعلى!',
    ],
  },
  RACING: {
    title: 'سباق الكارت',
    subtitle: 'سرعة خارقة وانجرافات أسطورية على المضمار',
    bgClass:
      'bg-[radial-gradient(ellipse_at_top,#00c6ff_0%,#005bea_46%,#1f1047_100%)]',
    rayColor: 'rgba(56,189,248,0.18)',
    accentText: 'text-[#7ce8ff]',
    barGradient: 'from-[#00e5ff] via-[#b388ff] to-[#ff4081]',
    badgeBorder: 'border-[#00e5ff]',
    tips: [
      'اجمع الحلقات الذهبية واشحن التيربو بالانجراف عند المنعطفات!',
      'حافظ على مسارك داخل الحلبة لتتفادى التباطؤ وتحقق أفضل وقت!',
      'اختر الكارت الذهبي أو الأسطوري لتتألق أثناء السباق!',
    ],
  },
  DEVROOM: {
    title: 'غرفة المطور',
    subtitle: 'Sandbox ثلاثي الأبعاد لمعاينة السكنات والحركات والأداء',
    bgClass:
      'bg-[radial-gradient(ellipse_at_top,#1e293b_0%,#0f172a_52%,#020617_100%)]',
    rayColor: 'rgba(56,189,248,0.12)',
    accentText: 'text-[#38bdf8]',
    barGradient: 'from-[#0ea5e9] via-[#38bdf8] to-[#4ade80]',
    badgeBorder: 'border-[#38bdf8]',
    tips: [
      'اضغط Wireframe وBounding Boxes لفحص كثافة المثلثات وحدود التصادم.',
      'استخدم محاكي الأجهزة الضعيفة DPR 1.0 لاختبار الأداء على هواتف Android المتوسطة.',
      'يمكنك استيراد حزم المحتوى (.ZIP) والتراجع فوراً بزر Rollback دون كسر التطبيق.',
    ],
  },
};

const LOADING_STAGES: ReadonlyArray<{ threshold: number; label: string }> = [
  { threshold: 10, label: 'الرسوميات' },
  { threshold: 38, label: 'الأصوات' },
  { threshold: 68, label: 'الساحة' },
  { threshold: 90, label: 'المظللات' },
];

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  visible,
  targetMode,
  progress,
  stageLabel,
  isBoot = false,
}) => {
  const [rendered, setRendered] = useState(visible);
  const [tipIdx, setTipIdx] = useState(0);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      setTipIdx(0);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), 320);
    return () => window.clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      setTipIdx((prev) => prev + 1);
    }, 3200);
    return () => window.clearInterval(id);
  }, [visible, targetMode]);

  if (!rendered) return null;

  const theme = MODE_THEMES[targetMode] || MODE_THEMES.LOBBY;
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const activeTip = theme.tips[tipIdx % theme.tips.length];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden px-5 py-4 text-center ${
        theme.bgClass
      } ${
        visible
          ? 'opacity-100 scale-100 pointer-events-auto transition-none'
          : 'opacity-0 scale-[1.02] pointer-events-none transition-all duration-250 ease-out'
      }`}
    >
      {/* Rotating Sunburst Rays (GPU-only transform) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -ml-[75vmax] -mt-[75vmax] h-[150vmax] w-[150vmax] anim-loading-rays"
        style={{
          background: `repeating-conic-gradient(from 0deg, ${theme.rayColor} 0deg 14deg, transparent 14deg 30deg)`,
        }}
      />

      {/* Subtle Corner Highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(255,255,255,0.12)_0%,transparent_54%,rgba(4,9,24,0.58)_100%)]"
      />

      {/* Top Edition Tag */}
      <div className="relative z-10 flex items-center gap-2 rounded-full border-2 border-white/25 bg-[#07122e]/65 px-4 py-1 text-[11px] font-black tracking-wide text-white/95 shadow-lg">
        <span>{isBoot ? 'جارٍ تهيئة اللعبة' : 'جارٍ الدخول للطور'}</span>
        <span className={theme.accentText}>•</span>
        <span className={theme.accentText}>HERO ARENA 3D</span>
      </div>

      {/* Center Hero Crest & Mode Title */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto max-w-xl">
        <div
          className={`mb-2 sm:mb-3 flex items-center justify-center rounded-3xl border-[3px] ${theme.badgeBorder} bg-[#07132f]/75 p-3 sm:p-4 shadow-[0_8px_0_#061029,0_16px_36px_rgba(0,0,0,0.48)] anim-loading-float`}
        >
          {targetMode === 'LOBBY' || targetMode === 'DEVROOM' || isBoot ? (
            <HeroArenaEmblem className="w-14 h-14 sm:w-20 sm:h-20" />
          ) : (
            <ModeEmblemIcon mode={targetMode} className="w-12 h-12 sm:w-16 sm:h-16" />
          )}
        </div>

        <h1 className="font-display sg-title text-3xl sm:text-5xl font-black tracking-wide text-white leading-tight">
          {theme.title}
        </h1>
        <p className={`mt-1 text-xs sm:text-sm font-black txt-stroke ${theme.accentText}`}>
          {theme.subtitle}
        </p>

        {/* Stage Readiness Chips */}
        <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {LOADING_STAGES.map((st) => {
            const done = pct >= st.threshold;
            return (
              <span
                key={st.label}
                className={`inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-black transition-all duration-200 ${
                  done
                    ? 'border-[#ffe066] bg-[#0b234f]/90 text-[#ffe066] shadow-[0_2px_0_#050d21]'
                    : 'border-white/20 bg-[#050d21]/55 text-white/50'
                }`}
              >
                <span>{done ? '✓' : '○'}</span>
                <span>{st.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Bottom Arcade Progress Bar & Rotating Pro Tip */}
      <div className="relative z-10 w-full max-w-lg pb-1">
        <div className="flex items-center justify-between text-xs font-black text-white txt-stroke mb-1.5 px-1">
          <span className="truncate">{stageLabel || 'جارٍ التحميل...'}</span>
          <span className={`tabular-nums text-sm sm:text-base font-display ${theme.accentText}`}>
            {pct}%
          </span>
        </div>

        {/* Beveled Glossy Progress Track */}
        <div className="relative h-5 sm:h-6 w-full overflow-hidden rounded-full border-[3px] border-[#061029] bg-[#081534]/95 p-0.5 shadow-[0_4px_0_#061029,0_10px_22px_rgba(0,0,0,0.45)]">
          <div
            className={`relative h-full overflow-hidden rounded-full bg-gradient-to-r ${theme.barGradient} transition-[width] duration-150 ease-out`}
            style={{ width: `${Math.max(4, pct)}%` }}
          >
            {/* Top glossy specular bar */}
            <div className="absolute left-1.5 right-1.5 top-[2px] h-[36%] rounded-full bg-white/40" />
            {/* Moving shimmer highlight */}
            <div className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/55 to-transparent anim-loading-shimmer" />
          </div>
        </div>

        {/* Pro Tip Bar */}
        <div className="mt-2.5 sm:mt-3 rounded-2xl border-2 border-white/20 bg-[#06122d]/78 px-3.5 py-2 shadow-[0_4px_0_#050d21]">
          <p className="text-[11px] sm:text-xs font-extrabold leading-relaxed text-white/95">
            <span className={`ml-1.5 ${theme.accentText}`}>★ نصيحة: </span>
            <span>{activeTip}</span>
          </p>
        </div>
      </div>
    </div>
  );
};
