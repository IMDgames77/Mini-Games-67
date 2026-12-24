import React, { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Gamepad2,
  Globe,
  LogOut,
  Maximize2,
  Minimize2,
  Monitor,
  Music,
  RefreshCw,
  Save,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  isDevRoomBuildEnabled,
  isDevRoomUnlocked,
} from '../game/contentManifest';
import { type GamepadDeviceInfo } from '../game/gamepad';
import {
  computeGraphicsLoad,
  detectLowEndDevice,
  GRAPHICS_PRESETS,
  type AdvancedGraphicsConfig,
  type FpsCapStep,
  type QualityStep,
  type ResolutionStep,
} from '../game/profile';
import {
  DEFAULT_CONTROLLER_CFG,
  type ControllerAimCurve,
  type ControllerSettings,
  type PlayerSaveData,
} from '../game/rules';
import { GoogleLogoIcon } from './GameIcons';
import { PWAInstallButton } from './PWAInstallButton';

export type SettingsTab = 'graphics' | 'controller' | 'audio' | 'gameplay' | 'account';

interface SettingsModalProps {
  open: boolean;
  save: PlayerSaveData;
  user: User | null;
  numericUid: string;
  authLoading: boolean;
  isFullscreen: boolean;
  isStandalone?: boolean;
  canToggleFullscreen?: boolean;
  gamepad?: GamepadDeviceInfo | null;
  connectedPadCount?: number;
  appVersion: string;
  updateAvailable: boolean;
  checkingUpdate: boolean;
  advancedGraphics: AdvancedGraphicsConfig;
  onChangeAdvancedGraphics: (next: AdvancedGraphicsConfig) => void;
  onCheckUpdates: () => void;
  onApplyUpdate: () => void;
  onToggleFullscreen: () => void;
  onUpdateSave: (patch: Partial<PlayerSaveData>) => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onNotify?: (msg: string) => void;
  onOpenDevRoom?: () => void;
  onRequestDevUnlock?: () => void;
  onClose: () => void;
}

const QUALITY_ORDER: QualityStep[] = ['low', 'medium', 'high', 'ultra'];
const QUALITY_LABEL: Record<QualityStep, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'عالي',
  ultra: 'فائق',
};

const RES_ORDER: ResolutionStep[] = ['low', 'medium', 'high', 'native'];
const RES_LABEL: Record<ResolutionStep, string> = {
  low: 'اقتصادية',
  medium: 'متوازنة',
  high: 'عالية',
  native: 'أصلية (1.75x)',
};

const FPS_ORDER: FpsCapStep[] = [30, 60];
const DIFFICULTIES = [
  { id: 0, label: 'سهل' },
  { id: 1, label: 'عادي' },
  { id: 2, label: 'صعب' },
];

function cycleValue<T>(list: readonly T[], current: T, delta: -1 | 1): T {
  const idx = list.indexOf(current);
  const safe = idx >= 0 ? idx : 0;
  return list[(safe + delta + list.length) % list.length];
}

interface StepperRowProps {
  label: string;
  valueLabel: string;
  onPrev: () => void;
  onNext: () => void;
}

const StepperRow: React.FC<StepperRowProps> = ({ label, valueLabel, onPrev, onNext }) => (
  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1a243d]/85 px-3.5 py-2.5">
    <span className="text-xs sm:text-sm font-black text-white/95 truncate">{label}</span>
    <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0d1426] p-0.5 shrink-0">
      <button
        type="button"
        onClick={onPrev}
        aria-label={`السابق ${label}`}
        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#38bdf8] hover:text-[#071426] transition-colors cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
      <span className="min-w-[86px] px-1 text-center text-xs font-black text-[#ffe082] tabular-nums">
        {valueLabel}
      </span>
      <button
        type="button"
        onClick={onNext}
        aria-label={`التالي ${label}`}
        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#38bdf8] hover:text-[#071426] transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
    </div>
  </div>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  save,
  user,
  numericUid,
  authLoading,
  isFullscreen,
  isStandalone = false,
  canToggleFullscreen = true,
  gamepad,
  connectedPadCount = 0,
  appVersion,
  updateAvailable,
  checkingUpdate,
  advancedGraphics,
  onChangeAdvancedGraphics,
  onCheckUpdates,
  onApplyUpdate,
  onToggleFullscreen,
  onUpdateSave,
  onGoogleSignIn,
  onGoogleSignOut,
  onNotify,
  onOpenDevRoom,
  onRequestDevUnlock,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('graphics');
  const [nameInput, setNameInput] = useState(save.displayName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [upToDateNotice, setUpToDateNotice] = useState(false);
  const [devTapCount, setDevTapCount] = useState(0);

  useEffect(() => {
    setNameInput(save.displayName);
  }, [save.displayName, open]);

  if (!open) return null;

  const lowEnd = detectLowEndDevice();
  const load = computeGraphicsLoad(advancedGraphics, lowEnd);
  const ctrlCfg = save.controllerCfg ?? DEFAULT_CONTROLLER_CFG;

  const updateCtrl = (patch: Partial<ControllerSettings>) => {
    onUpdateSave({ controllerCfg: { ...ctrlCfg, ...patch } });
  };

  const applyGfxPatch = (patch: Partial<AdvancedGraphicsConfig>) => {
    const next = { ...advancedGraphics, ...patch };
    onChangeAdvancedGraphics(next);
    onUpdateSave({
      graphicsQuality: next.quality === 'low' ? 'low' : next.quality === 'medium' ? 'medium' : 'ultra',
      gq: next.quality === 'low' ? 0 : 1,
    });
  };

  const applyQualityPreset = (q: QualityStep) => {
    const preset = { ...GRAPHICS_PRESETS[q] };
    onChangeAdvancedGraphics(preset);
    onUpdateSave({
      graphicsQuality: q === 'low' ? 'low' : q === 'medium' ? 'medium' : 'ultra',
      gq: q === 'low' ? 0 : 1,
    });
  };

  const commitName = () => {
    const clean = nameInput.trim().slice(0, 40) || 'بطل الساحة';
    onUpdateSave({ displayName: clean });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  const handleCopyUid = () => {
    try {
      void navigator.clipboard?.writeText(numericUid);
    } catch {
      // Fallback ignored on restricted webview
    }
    setCopiedUid(true);
    onNotify?.(`تم نسخ المعرّف: ${numericUid}`);
    window.setTimeout(() => setCopiedUid(false), 1600);
  };

  const navItems: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'graphics', label: 'الرسوميات', icon: <Monitor className="w-5 h-5" /> },
    { id: 'controller', label: 'التحكم', icon: <Gamepad2 className="w-5 h-5" /> },
    { id: 'audio', label: 'الصوت', icon: <Volume2 className="w-5 h-5" /> },
    { id: 'gameplay', label: 'اللعب', icon: <SlidersHorizontal className="w-5 h-5" /> },
    { id: 'account', label: 'الحساب', icon: <Shield className="w-5 h-5" /> },
  ];

  const getSegmentColor = (idx: number, total: number): string => {
    const ratio = idx / Math.max(1, total - 1);
    if (ratio < 0.35) return '#4ade80';
    if (ratio < 0.65) return '#facc15';
    if (ratio < 0.85) return '#fb923c';
    return '#ef4444';
  };

  return (
    <div
      data-gp-scope="settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040914]/82 backdrop-blur-sm p-2 sm:p-5 pointer-events-auto"
    >
      <div className="anim-pop flex w-full max-w-4xl h-[90vh] max-h-[640px] rounded-2xl border-2 border-[#38bdf8]/35 bg-[#0f172a] shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden">
        {/* Side Vertical Icon Rail (right side in RTL, clean AAA layout) */}
        <aside className="flex flex-col w-14 sm:w-20 shrink-0 border-e border-white/10 bg-[#0b1121] py-2 justify-between items-center">
          <div className="flex flex-col w-full gap-1 px-1">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  title={item.label}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#e2e8f0] text-[#0f172a] shadow-lg'
                      : 'text-white/55 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="hidden sm:block text-[10px] font-black leading-none">{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-[#ef4444] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </aside>

        {/* Main Content Area */}
        <div className="flex flex-col flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#131d35] px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2.5">
              <span className="font-display text-lg sm:text-xl font-black text-[#ffd54f]">
                {navItems.find((n) => n.id === tab)?.label}
              </span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#9be7ff]">
                إعدادات النظام
              </span>
            </div>

            {tab === 'graphics' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyQualityPreset(lowEnd ? 'low' : 'medium')}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-black text-white/85 hover:bg-white/15 cursor-pointer"
                >
                  إعادة ضبط
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="arena-scroll flex-1 overflow-y-auto px-4 sm:px-6 py-3.5 space-y-2.5">
            {tab === 'graphics' && (
              <>
                {/* Current Load Segmented Colored Bar */}
                <div className="rounded-xl border border-white/10 bg-[#141e36] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-white/90">الحِمل الحالي على الجهاز (Current load)</span>
                    <span
                      className="rounded-md px-2 py-0.5 text-[11px]"
                      style={{
                        color:
                          load.level === 'extreme'
                            ? '#fca5a5'
                            : load.level === 'high'
                              ? '#fdba74'
                              : load.level === 'medium'
                                ? '#fde047'
                                : '#86efac',
                        backgroundColor: 'rgba(255,255,255,0.06)',
                      }}
                    >
                      {load.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1" dir="ltr" aria-label={`GPU load ${Math.round(load.score01 * 100)}%`}>
                    {Array.from({ length: load.totalSegments }).map((_, idx) => {
                      const lit = idx < load.segments;
                      return (
                        <div
                          key={idx}
                          className="h-3 rounded-[3px] transition-all duration-200"
                          style={{
                            backgroundColor: lit ? getSegmentColor(idx, load.totalSegments) : 'rgba(255,255,255,0.08)',
                            boxShadow: lit ? `0 0 6px ${getSegmentColor(idx, load.totalSegments)}66` : 'none',
                          }}
                        />
                      );
                    })}
                  </div>
                  {load.warning && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#fb923c]/35 bg-[#331a08]/75 px-2.5 py-2">
                      <p className="text-[11px] font-bold text-[#fdba74]">{load.warning}</p>
                      <button
                        type="button"
                        onClick={() => applyQualityPreset(lowEnd ? 'low' : 'medium')}
                        className="rounded-lg bg-[#4ade80] px-2.5 py-1 text-[11px] font-black text-[#052411] hover:brightness-105 cursor-pointer shrink-0"
                      >
                        تطبيق إعداد متوازن تلقائياً
                      </button>
                    </div>
                  )}
                </div>

                {/* < value > Stepper Rows matching AAA mobile reference */}
                <StepperRow
                  label="جودة الرسوميات (Preset)"
                  valueLabel={QUALITY_LABEL[advancedGraphics.quality]}
                  onPrev={() => applyQualityPreset(cycleValue(QUALITY_ORDER, advancedGraphics.quality, -1))}
                  onNext={() => applyQualityPreset(cycleValue(QUALITY_ORDER, advancedGraphics.quality, 1))}
                />
                <StepperRow
                  label="دقة العرض (Resolution)"
                  valueLabel={RES_LABEL[advancedGraphics.resolution]}
                  onPrev={() => applyGfxPatch({ resolution: cycleValue(RES_ORDER, advancedGraphics.resolution, -1) })}
                  onNext={() => applyGfxPatch({ resolution: cycleValue(RES_ORDER, advancedGraphics.resolution, 1) })}
                />
                <StepperRow
                  label="معدل الإطارات (FPS)"
                  valueLabel={`${advancedGraphics.fpsCap} FPS`}
                  onPrev={() => applyGfxPatch({ fpsCap: cycleValue(FPS_ORDER, advancedGraphics.fpsCap, -1) })}
                  onNext={() => applyGfxPatch({ fpsCap: cycleValue(FPS_ORDER, advancedGraphics.fpsCap, 1) })}
                />
                <StepperRow
                  label="جودة الظلال"
                  valueLabel={QUALITY_LABEL[advancedGraphics.shadows]}
                  onPrev={() => applyGfxPatch({ shadows: cycleValue(QUALITY_ORDER, advancedGraphics.shadows, -1) })}
                  onNext={() => applyGfxPatch({ shadows: cycleValue(QUALITY_ORDER, advancedGraphics.shadows, 1) })}
                />
                <StepperRow
                  label="جودة الانعكاسات"
                  valueLabel={QUALITY_LABEL[advancedGraphics.reflections]}
                  onPrev={() => applyGfxPatch({ reflections: cycleValue(QUALITY_ORDER, advancedGraphics.reflections, -1) })}
                  onNext={() => applyGfxPatch({ reflections: cycleValue(QUALITY_ORDER, advancedGraphics.reflections, 1) })}
                />
                <StepperRow
                  label="جودة الشخصيات"
                  valueLabel={QUALITY_LABEL[advancedGraphics.characters]}
                  onPrev={() => applyGfxPatch({ characters: cycleValue(QUALITY_ORDER, advancedGraphics.characters, -1) })}
                  onNext={() => applyGfxPatch({ characters: cycleValue(QUALITY_ORDER, advancedGraphics.characters, 1) })}
                />
                <StepperRow
                  label="تفاصيل البيئة والملاعب"
                  valueLabel={QUALITY_LABEL[advancedGraphics.environment]}
                  onPrev={() => applyGfxPatch({ environment: cycleValue(QUALITY_ORDER, advancedGraphics.environment, -1) })}
                  onNext={() => applyGfxPatch({ environment: cycleValue(QUALITY_ORDER, advancedGraphics.environment, 1) })}
                />
                <StepperRow
                  label="جودة المؤثرات الخاصة (VFX)"
                  valueLabel={QUALITY_LABEL[advancedGraphics.vfx]}
                  onPrev={() => applyGfxPatch({ vfx: cycleValue(QUALITY_ORDER, advancedGraphics.vfx, -1) })}
                  onNext={() => applyGfxPatch({ vfx: cycleValue(QUALITY_ORDER, advancedGraphics.vfx, 1) })}
                />
              </>
            )}

            {tab === 'controller' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1a243d]/85 px-4 py-3">
                  <div className="flex items-center gap-2 text-sm font-black text-white">
                    <Gamepad2 className={`w-5 h-5 ${gamepad?.connected ? 'text-[#4ade80]' : 'text-[#9be7ff]'}`} />
                    <span>حالة يد التحكم</span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-black ${
                      gamepad?.connected ? 'bg-[#4ade80]/20 text-[#86efac]' : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {gamepad?.connected
                      ? connectedPadCount >= 2
                        ? `${gamepad.name} (+P2)`
                        : gamepad.name
                      : 'غير متصلة'}
                  </span>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#1a243d]/85 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-white/90">حساسية التصويب (FPS)</span>
                    <span className="tabular-nums text-[#38bdf8]">{save.sens.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.4"
                    max="2.0"
                    step="0.1"
                    value={save.sens}
                    onChange={(e) => onUpdateSave({ sens: Number(e.target.value) })}
                    className="w-full accent-[#38bdf8] cursor-pointer"
                  />
                </div>

                <div className="rounded-xl border border-white/10 bg-[#1a243d]/85 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-white/90">نطاق الخمول (Deadzone)</span>
                    <span className="tabular-nums text-[#38bdf8]">{Math.round(ctrlCfg.deadzone * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.30"
                    step="0.01"
                    value={ctrlCfg.deadzone}
                    onChange={(e) => updateCtrl({ deadzone: Number(e.target.value) })}
                    className="w-full accent-[#38bdf8] cursor-pointer"
                  />
                </div>

                <StepperRow
                  label="منحنى استجابة التصويب"
                  valueLabel={
                    ctrlCfg.aimCurve === 'linear' ? 'خطي' : ctrlCfg.aimCurve === 'smooth' ? 'ناعم' : 'سريع'
                  }
                  onPrev={() =>
                    updateCtrl({
                      aimCurve: cycleValue(['linear', 'smooth', 'snappy'] as ControllerAimCurve[], ctrlCfg.aimCurve, -1),
                    })
                  }
                  onNext={() =>
                    updateCtrl({
                      aimCurve: cycleValue(['linear', 'smooth', 'snappy'] as ControllerAimCurve[], ctrlCfg.aimCurve, 1),
                    })
                  }
                />

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['vibration', 'الاهتزاز (Rumble)'],
                      ['aimAssist', 'مساعدة التصويب'],
                      ['invertY', 'عكس محور Y'],
                      ['dpadEmotes', 'رقصات بالأسهم'],
                    ] as const
                  ).map(([field, label]) => {
                    const enabled = Boolean(ctrlCfg[field]);
                    return (
                      <button
                        key={field}
                        type="button"
                        onClick={() => updateCtrl({ [field]: !enabled })}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-black cursor-pointer transition-colors ${
                          enabled
                            ? 'border-[#4ade80]/50 bg-[#102e26] text-[#86efac]'
                            : 'border-white/10 bg-[#0d152a] text-white/60'
                        }`}
                      >
                        <span>{label}</span>
                        <span>{enabled ? 'مفعّل' : 'متوقف'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'audio' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => onUpdateSave({ snd: save.snd ? 0 : 1 })}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#1a243d]/85 px-4 py-3 cursor-pointer hover:border-white/25"
                >
                  <div className="flex items-center gap-2.5 text-sm font-black text-white">
                    {save.snd ? (
                      <Volume2 className="w-5 h-5 text-[#4ade80]" />
                    ) : (
                      <VolumeX className="w-5 h-5 text-[#ef4444]" />
                    )}
                    <span>المؤثرات الصوتية الرئيسية</span>
                  </div>
                  <span className={`text-xs font-black ${save.snd ? 'text-[#4ade80]' : 'text-[#ff8a80]'}`}>
                    {save.snd ? 'مفعّل' : 'مكتوم'}
                  </span>
                </button>

                <div className="rounded-xl border border-white/10 bg-[#1a243d]/85 p-4 space-y-3">
                  {(() => {
                    const rawVol = save.anthemVolume ?? 0.85;
                    const musicOn = (save.anthemEnabled ?? true) && rawVol > 0;
                    const displayPct = musicOn ? Math.round(rawVol * 100) : 0;
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-sm font-black text-white">
                            <Music className={`w-5 h-5 ${musicOn ? 'text-[#ffd54f]' : 'text-white/40'}`} />
                            <span>موسيقى الأهداف والاحتفالات</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (musicOn) {
                                onUpdateSave({ anthemEnabled: false });
                              } else {
                                onUpdateSave({
                                  anthemEnabled: true,
                                  anthemVolume: rawVol > 0 ? rawVol : 0.8,
                                });
                              }
                            }}
                            className={`rounded-lg px-3 py-1 text-xs font-black cursor-pointer ${
                              musicOn
                                ? 'bg-[#4ade80]/20 text-[#86efac] border border-[#4ade80]/40'
                                : 'bg-[#ef4444]/15 text-[#fca5a5] border border-[#ef4444]/35'
                            }`}
                          >
                            {musicOn ? 'مفعّلة' : 'مكتومة'}
                          </button>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                            <span className="text-white/75">مستوى صوت الموسيقى</span>
                            <span className={`tabular-nums ${musicOn ? 'text-[#ffd54f]' : 'text-white/45'}`}>
                              {displayPct}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1.0"
                            step="0.05"
                            value={musicOn ? rawVol : 0}
                            onChange={(e) => {
                              const nextVol = Number(e.target.value);
                              onUpdateSave({
                                anthemVolume: nextVol,
                                anthemEnabled: nextVol > 0,
                              });
                            }}
                            className="w-full accent-[#ffd54f] cursor-pointer"
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            {tab === 'gameplay' && (
              <div className="space-y-3">
                <StepperRow
                  label="صعوبة الذكاء الاصطناعي"
                  valueLabel={DIFFICULTIES.find((d) => d.id === save.df)?.label ?? 'عادي'}
                  onPrev={() => onUpdateSave({ df: (save.df + 2) % 3 })}
                  onNext={() => onUpdateSave({ df: (save.df + 1) % 3 })}
                />

                {canToggleFullscreen ? (
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#1a243d]/85 px-4 py-3 cursor-pointer hover:border-[#38bdf8]/50"
                  >
                    <span className="text-sm font-black text-white">وضع ملء الشاشة</span>
                    <span className="flex items-center gap-1.5 text-xs font-black text-[#9be7ff]">
                      {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#ffd54f]" /> : <Maximize2 className="w-4 h-4" />}
                      <span>{isFullscreen ? 'مفعّل' : 'تلقائي'}</span>
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#4ade80]/30 bg-[#102b24]/70 px-4 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white">طريقة العرض: ملء الشاشة</div>
                      <div className="text-[11px] font-bold text-white/65">
                        {isStandalone
                          ? 'وضع التطبيق المثبت بدون أشرطة المتصفح (Immersive)'
                          : 'ملء الشاشة الكامل داخل نافذة اللعب'}
                      </div>
                    </div>
                    <span className="flex items-center gap-1.5 text-xs font-black text-[#4ade80] shrink-0">
                      <Smartphone className="w-4 h-4" />
                      <span>{isStandalone ? 'Immersive' : 'Fullscreen'}</span>
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1a243d]/85 px-4 py-3">
                  <div className="flex items-center gap-2 text-sm font-black text-white">
                    <Globe className="w-4 h-4 text-[#38bdf8]" />
                    <span>اللغة</span>
                  </div>
                  <span className="rounded-lg bg-white/10 px-3 py-1 text-xs font-black text-[#ffe082]">
                    العربية (RTL)
                  </span>
                </div>

                <PWAInstallButton variant="settings" />
              </div>
            )}

            {tab === 'account' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-white/10 bg-[#1a243d]/85 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-black text-[#9be7ff]">
                      <Cloud className="w-4 h-4" />
                      <span>الحساب السحابي</span>
                    </div>
                    {user && (
                      <button
                        type="button"
                        onClick={onGoogleSignOut}
                        className="flex items-center gap-1 rounded-xl bg-[#ff5252]/20 px-2.5 py-1 text-[11px] font-black text-[#ff8a80] hover:bg-[#ff5252]/30 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>خروج</span>
                      </button>
                    )}
                  </div>

                  {!user ? (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={onGoogleSignIn}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-[#121a2e] hover:bg-[#eef4ff] cursor-pointer disabled:opacity-60"
                    >
                      <GoogleLogoIcon className="w-4 h-4" />
                      <span>{authLoading ? 'جارٍ الاتصال...' : 'ربط الحساب بحساب Google'}</span>
                    </button>
                  ) : (
                    <div className="text-xs font-bold text-[#4ade80]">
                      متصل ومُزامن سحابياً ({user.email || user.uid.slice(0, 8)})
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="اسم اللاعب"
                      className="flex-1 rounded-xl border border-white/20 bg-[#0d152a] px-3 py-2 text-xs font-bold text-white focus:border-[#38bdf8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={commitName}
                      className="flex items-center gap-1 rounded-xl bg-[#38bdf8] px-3.5 py-2 text-xs font-black text-[#081224] hover:brightness-105 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savedNotice ? 'تم!' : 'حفظ'}</span>
                    </button>
                  </div>
                </div>

                {/* App Version & Instant OTA Updates */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1a243d]/85 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white">إصدار اللعبة</div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isDevRoomBuildEnabled()) return;
                        if (isDevRoomUnlocked()) {
                          onOpenDevRoom?.();
                          return;
                        }
                        const next = devTapCount + 1;
                        setDevTapCount(next);
                        if (next >= 5) {
                          setDevTapCount(0);
                          onRequestDevUnlock?.();
                        }
                      }}
                      className="text-right text-[11px] font-bold text-[#9be7ff] tabular-nums cursor-pointer"
                    >
                      v{appVersion} · {upToDateNotice && !updateAvailable ? 'محدّث لآخر نسخة ✓' : 'تحديث تلقائي سريع'}
                    </button>
                  </div>
                  {updateAvailable ? (
                    <button
                      type="button"
                      onClick={onApplyUpdate}
                      className="flex items-center gap-1.5 rounded-xl bg-[#4ade80] px-3 py-1.5 text-xs font-black text-[#062413] hover:brightness-105 cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>تحديث الآن</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={checkingUpdate}
                      onClick={() => {
                        onCheckUpdates();
                        setUpToDateNotice(true);
                        window.setTimeout(() => setUpToDateNotice(false), 3000);
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-black text-white hover:bg-white/20 cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                      <span>{checkingUpdate ? 'جارٍ الفحص...' : 'التحقق من التحديث'}</span>
                    </button>
                  )}
                </div>

                {isDevRoomBuildEnabled() && isDevRoomUnlocked() && onOpenDevRoom && (
                  <button
                    type="button"
                    onClick={onOpenDevRoom}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#38bdf8]/45 bg-[#0c2340] px-4 py-3 text-xs font-black text-[#bae6fd] hover:bg-[#13335a] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-[#38bdf8]" />
                      <span>الدخول إلى غرفة المطور (Sandbox)</span>
                    </span>
                    <span className="rounded-md bg-[#0284c7] px-2 py-0.5 text-[10px] text-white">
                      DEV
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Corner UID Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0b1121] px-4 sm:px-6 py-2">
            <span className="text-[11px] font-bold text-white/50">
              {lowEnd ? 'وضع الأداء الذكي للأجهزة الاقتصادية' : 'تُحفظ الإعدادات تلقائياً'}
              {' · '}
              <span className="text-[#9be7ff]/80">LB/RB تبويب · D-Pad تنقل · ○ إغلاق</span>
            </span>
            <button
              type="button"
              onClick={handleCopyUid}
              data-testid="settings-uid-copy"
              className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 text-xs font-black text-white/80 hover:bg-white/15 cursor-pointer tabular-nums"
              dir="ltr"
            >
              <span>UID: {numericUid}</span>
              {copiedUid ? (
                <Check className="w-3.5 h-3.5 text-[#4ade80]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-white/60" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
