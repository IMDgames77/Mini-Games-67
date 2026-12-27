import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  FileArchive,
  FolderOpen,
  Gamepad2,
  Layers,
  LogOut,
  Palette,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Smile,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { DevAccountsPanel } from './DevAccountsPanel';
import { DevCatalogCustomizer } from './DevCatalogCustomizer';
import { DevGlbSkinImporter } from './DevGlbSkinImporter';
import {
  type ContentManifest,
  type GlbAuditSummary,
  loadBaseContentManifest,
  mergeContentManifests,
} from '../game/contentManifest';
import {
  applyHotSwapPack,
  inspectAndUnpackContentArchive,
  loadActiveContentPack,
  loadBackupContentPack,
  resolvePackFileBlobUrl,
  rollbackContentPack,
  type PackInspectResult,
  type StoredContentPack,
} from '../game/contentPack';
import {
  clearDevLogs,
  getDevLogs,
  pushDevLog,
  subscribeDevLogs,
} from '../game/devLog';
import {
  type DevAnimState,
  type DevLightingPreset,
  type DevRoomApi,
  type DevRoomStats,
} from '../game/modes/types';
import { APP_VERSION, type PlayableModeId, SKINS } from '../game/rules';

type DevTab = 'scene' | 'assets' | 'catalog' | 'accounts' | 'anims' | 'sandbox' | 'pack' | 'console';

interface DevRoomOverlayProps {
  api: DevRoomApi | null;
  onExitToLobby: () => void;
  onSwitchPlayMode: (mode: PlayableModeId) => void;
  onOpenEmoteWheel: () => void;
  onGrantLocalCurrency: (coins: number, gems: number) => void;
  onUnlockAllLocalSession: () => void;
  onNotify: (msg: string) => void;
}

const LIGHTING_PRESETS: Array<{ id: DevLightingPreset; label: string }> = [
  { id: 'studio', label: 'استوديو' },
  { id: 'sunset', label: 'غروب' },
  { id: 'night', label: 'ليلي' },
  { id: 'flat', label: 'مسطح' },
];

const ANIM_STATES: Array<{ id: DevAnimState; label: string }> = [
  { id: 'idle', label: 'وقوف' },
  { id: 'run', label: 'ركض' },
  { id: 'jump', label: 'قفز' },
  { id: 'aim', label: 'تصويب' },
  { id: 'fall', label: 'سقوط' },
  { id: 'celebrate', label: 'احتفال' },
];

export const DevRoomOverlay: React.FC<DevRoomOverlayProps> = ({
  api,
  onExitToLobby,
  onSwitchPlayMode,
  onOpenEmoteWheel,
  onGrantLocalCurrency,
  onUnlockAllLocalSession,
  onNotify,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<DevTab>('scene');
  const [studioOpen, setStudioOpen] = useState(false);
  const [stats, setStats] = useState<DevRoomStats | null>(null);
  const [lighting, setLighting] = useState<DevLightingPreset>('studio');
  const [wireframe, setWireframe] = useState(false);
  const [showBounds, setShowBounds] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [turntableSpin, setTurntableSpin] = useState(true);
  const [sockets, setSockets] = useState({ back: false, head: false, hand: false });
  const [dprMode, setDprMode] = useState<'native' | '1.25' | '1'>('native');
  const [animState, setAnimState] = useState<DevAnimState>('idle');
  const [crossFade, setCrossFade] = useState(0.25);
  const [physics, setPhysics] = useState({ speed: 7.5, jumpForce: 10.5, gravity: 24 });
  const [glbClips, setGlbClips] = useState<string[]>([]);
  const [glbAudit, setGlbAudit] = useState<GlbAuditSummary | null>(null);
  const [thumbDataUrl, setThumbDataUrl] = useState<string | null>(null);
  const [skinIdx, setSkinIdx] = useState(0);

  const [baseManifest, setBaseManifest] = useState<ContentManifest | null>(null);
  const [activePack, setActivePack] = useState<StoredContentPack | null>(null);
  const [hasBackupPack, setHasBackupPack] = useState(false);
  const [pendingInspect, setPendingInspect] = useState<{
    result: PackInspectResult;
    fileName: string;
  } | null>(null);
  const [importProgress, setImportProgress] = useState<{ pct: number; stage: string } | null>(null);

  const [logsVersion, setLogsVersion] = useState(0);
  const [logFilter, setLogFilter] = useState<'all' | 'warn' | 'error'>('all');

  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const packInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeDevLogs(() => setLogsVersion((v) => v + 1));
    return unsub;
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (api) setStats(api.getStats());
    }, 500);
    return () => window.clearInterval(id);
  }, [api]);

  useEffect(() => {
    void (async () => {
      const [base, active, backup] = await Promise.all([
        loadBaseContentManifest(),
        loadActiveContentPack(),
        loadBackupContentPack(),
      ]);
      setBaseManifest(base);
      setActivePack(active);
      setHasBackupPack(Boolean(backup));
    })();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && document.activeElement?.tagName !== 'INPUT') {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const mergedManifest = baseManifest
    ? mergeContentManifests(baseManifest, activePack?.manifest ?? null)
    : null;

  const logs = getDevLogs().filter((l) => (logFilter === 'all' ? true : l.level === logFilter));
  void logsVersion;

  const handleGlbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !api) return;
    try {
      const res = await api.loadGlbFile(file);
      setGlbClips(res.clips);
      setGlbAudit(res.audit);
      onNotify(`تم تحميل ${file.name} (${res.audit.triangles} مثلث)`);
    } catch (err) {
      onNotify(`فشل تحميل GLB: ${err instanceof Error ? err.message : 'خطأ'}`);
    }
  };

  const handlePackFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportProgress({ pct: 5, stage: 'قراءة ملف الحزمة...' });
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const res = inspectAndUnpackContentArchive(bytes, file.name, APP_VERSION, (pct, stage) => {
        setImportProgress({ pct, stage });
      });
      setPendingInspect({ result: res, fileName: file.name });
      if (!res.ok) {
        pushDevLog('error', 'PackImport', res.error || 'فشل التحقق من الحزمة.');
        onNotify('تم رفض الحزمة — راجع السجل أو التفاصيل.');
      } else {
        pushDevLog(
          'info',
          'PackImport',
          `حزمة صالحة: ${file.name} (${res.entries.length} ملف، v${res.manifest?.packVersion})`
        );
      }
    } catch (err) {
      pushDevLog('error', 'PackImport', err instanceof Error ? err.message : String(err));
      onNotify('تعذر قراءة الملف المختار.');
    } finally {
      window.setTimeout(() => setImportProgress(null), 500);
    }
  };

  const handleApplyPack = async () => {
    if (!pendingInspect?.result.ok) return;
    try {
      const stored = await applyHotSwapPack(pendingInspect.result, pendingInspect.fileName);
      setActivePack(stored);
      setHasBackupPack(true);
      setPendingInspect(null);
      pushDevLog('info', 'HotSwap', `تم تطبيق الحزمة ${stored.packId} v${stored.packVersion}`);
      onNotify(`تم تطبيق حزمة ${stored.packId} v${stored.packVersion}!`);

      // If pack contains a GLB skin, preview the first one right away
      const firstGlb = stored.manifest.skins.find((s) => s.glbUrl);
      if (firstGlb?.glbUrl && api) {
        const blobUrl = resolvePackFileBlobUrl(stored, firstGlb.glbUrl);
        if (blobUrl) {
          try {
            const loaded = await api.loadGlbUrl(blobUrl, firstGlb.name);
            setGlbClips(loaded.clips);
            setGlbAudit(loaded.audit);
          } finally {
            URL.revokeObjectURL(blobUrl);
          }
        }
      }
    } catch (err) {
      pushDevLog('error', 'HotSwap', err instanceof Error ? err.message : String(err));
      onNotify('فشل تطبيق الحزمة — لم تتأثر النسخة الحالية.');
    }
  };

  const handleRollbackPack = async () => {
    try {
      const restored = await rollbackContentPack();
      setActivePack(restored);
      setHasBackupPack(Boolean(restored));
      api?.disposeCustomModel();
      setGlbClips([]);
      setGlbAudit(null);
      pushDevLog('info', 'Rollback', restored ? `تمت الاستعادة إلى ${restored.packId} v${restored.packVersion}` : 'تمت العودة للنسخة الأساسية المدمجة.');
      onNotify(restored ? `استُعيدت الحزمة v${restored.packVersion}` : 'تمت العودة للأصول الأساسية!');
    } catch (err) {
      pushDevLog('error', 'Rollback', err instanceof Error ? err.message : String(err));
      onNotify('تعذرت الاستعادة.');
    }
  };

  const handleCopyLogs = () => {
    const text = logs.map((l) => `[${l.ts}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`).join('\n');
    try {
      void navigator.clipboard?.writeText(text);
      onNotify('تم نسخ سجل المطور!');
    } catch {
      onNotify('تعذر النسخ التلقائي.');
    }
  };

  const tabs: Array<{ id: DevTab; label: string; icon: React.ReactNode }> = [
    { id: 'scene', label: 'المشهد', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'assets', label: 'GLB', icon: <Box className="w-3.5 h-3.5" /> },
    { id: 'catalog', label: 'تخصيص الكتالوج', icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'accounts', label: 'الحسابات والحظر', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'anims', label: 'الحركات', icon: <Play className="w-3.5 h-3.5" /> },
    { id: 'sandbox', label: 'الفيزياء', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'pack', label: 'الحزم', icon: <FileArchive className="w-3.5 h-3.5" /> },
    { id: 'console', label: 'السجل', icon: <Terminal className="w-3.5 h-3.5" /> },
  ];

  return (
    <div dir="rtl" className="fixed inset-0 z-30 pointer-events-none select-none flex flex-col justify-between p-2 sm:p-3">
      {/* Top Minimal Diagnostics Strip (zero blur over WebGL) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#38bdf8]/40 bg-[#0b1222]/90 px-3 py-1.5 text-white shadow-lg">
          <Wrench className="w-4 h-4 text-[#38bdf8]" />
          <span className="text-xs font-black text-[#bae6fd]">غرفة المطور</span>
          <span className="text-[10px] font-bold text-white/50">|</span>
          <span className="text-[11px] font-black tabular-nums text-[#4ade80]">
            {stats?.fps ?? '--'} FPS
          </span>
          <span className="hidden sm:inline text-[11px] font-bold tabular-nums text-white/80">
            Tris: {(stats?.triangles ?? 0).toLocaleString('en-US')}
          </span>
          <span className="hidden sm:inline text-[11px] font-bold tabular-nums text-white/80">
            DC: {stats?.calls ?? 0}
          </span>
          <span className="hidden md:inline text-[11px] font-bold tabular-nums text-[#fde047]">
            RAM: {stats?.jsHeapMb !== null && stats?.jsHeapMb !== undefined ? `${stats.jsHeapMb}MB` : `${stats?.geometries ?? 0}G/${stats?.textures ?? 0}T`}
          </span>
          <span className="hidden lg:inline text-[10px] font-bold text-[#94a3b8]">
            DPR: {(stats?.pixelRatio ?? 1).toFixed(2)}x
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => api?.spawnParticleBurst()}
            className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b1222]/90 px-2.5 py-1.5 text-[11px] font-black text-[#fde047] hover:bg-[#1e293b] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">مؤثرات</span>
          </button>
          <button
            type="button"
            onClick={onOpenEmoteWheel}
            className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b1222]/90 px-2.5 py-1.5 text-[11px] font-black text-[#38bdf8] hover:bg-[#1e293b] cursor-pointer"
          >
            <Smile className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">الرقصات</span>
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="flex items-center gap-1.5 rounded-xl border border-[#ef4444]/60 bg-[#450a0a]/90 px-3 py-1.5 text-[11px] font-black text-[#fecaca] hover:bg-[#7f1d1d] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {/* Bottom Collapsible Control Dock (leaves center 3D viewport 100% open) */}
      <div className="flex flex-col items-center w-full">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'إظهار أدوات المطور' : 'إخفاء أدوات المطور'}
          className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-xl border border-b-0 border-[#38bdf8]/40 bg-[#0f172a]/95 px-4 py-1 text-[11px] font-black text-[#bae6fd] hover:bg-[#1e293b] cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'أدوات المطور (H)' : 'إخفاء اللوحة (H)'}</span>
        </button>

        {!collapsed && (
          <div className="pointer-events-auto w-full max-w-[960px] rounded-2xl border border-[#38bdf8]/40 bg-[#0b1222]/94 shadow-2xl overflow-hidden">
            {/* Tab Bar */}
            <div className="flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#0f172a] px-2 py-1.5">
              {tabs.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(t.id);
                      if (t.id === 'catalog') setStudioOpen(true);
                    }}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-black whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0284c7] text-white'
                        : 'text-white/65 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Panel Body */}
            <div className="arena-scroll max-h-[34vh] overflow-y-auto p-3 text-white">
              {tab === 'scene' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="text-[11px] font-black text-[#bae6fd]">الإضاءة والمنصة</div>
                    <div className="grid grid-cols-2 gap-1">
                      {LIGHTING_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setLighting(p.id);
                            api?.setLighting(p.id);
                          }}
                          className={`rounded-lg py-1 text-[11px] font-black cursor-pointer ${
                            lighting === p.id ? 'bg-[#38bdf8] text-[#041221]' : 'bg-white/10 text-white/80'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !turntableSpin;
                          setTurntableSpin(next);
                          api?.setTurntableSpin(next);
                        }}
                        className={`flex-1 rounded-lg py-1 text-[10px] font-black cursor-pointer ${
                          turntableSpin ? 'bg-[#10b981]/25 text-[#6ee7b7]' : 'bg-white/10 text-white/65'
                        }`}
                      >
                        دوران المنصة: {turntableSpin ? 'يعمل' : 'متوقف'}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="text-[11px] font-black text-[#bae6fd]">الفحص البصري والربط</div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !wireframe;
                          setWireframe(next);
                          api?.setWireframe(next);
                        }}
                        className={`rounded-lg py-1 text-[10px] font-black cursor-pointer ${
                          wireframe ? 'bg-[#f59e0b] text-[#1c1000]' : 'bg-white/10 text-white/80'
                        }`}
                      >
                        Wireframe
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !showBounds;
                          setShowBounds(next);
                          api?.setShowBounds(next);
                        }}
                        className={`rounded-lg py-1 text-[10px] font-black cursor-pointer ${
                          showBounds ? 'bg-[#38bdf8] text-[#041221]' : 'bg-white/10 text-white/80'
                        }`}
                      >
                        Bounds
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !showSkeleton;
                          setShowSkeleton(next);
                          api?.setShowSkeleton(next);
                        }}
                        className={`rounded-lg py-1 text-[10px] font-black cursor-pointer ${
                          showSkeleton ? 'bg-[#a855f7] text-white' : 'bg-white/10 text-white/80'
                        }`}
                      >
                        Skeleton
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['back', 'head', 'hand'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            const next = { ...sockets, [s]: !sockets[s] };
                            setSockets(next);
                            api?.setSockets(next);
                          }}
                          className={`rounded-lg py-1 text-[10px] font-black cursor-pointer ${
                            sockets[s] ? 'bg-[#4ade80]/30 text-[#86efac]' : 'bg-white/10 text-white/70'
                          }`}
                        >
                          {s === 'back' ? 'ظهر' : s === 'head' ? 'رأس' : 'سلاح'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="text-[11px] font-black text-[#bae6fd]">محاكي الأجهزة + الأطوار</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['1', '1.25', 'native'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setDprMode(m);
                            api?.setPixelRatioOverride(m === 'native' ? null : Number(m));
                          }}
                          className={`rounded-lg py-1 text-[10px] font-black cursor-pointer ${
                            dprMode === m ? 'bg-[#0ea5e9] text-white' : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {m === 'native' ? 'أصلي' : `${m}x`}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => onSwitchPlayMode('HEADBALL')}
                        className="rounded-lg bg-[#1e3a8a] py-1 text-[10px] font-black text-white hover:bg-[#2563eb] cursor-pointer"
                      >
                        سوكر
                      </button>
                      <button
                        type="button"
                        onClick={() => onSwitchPlayMode('LONEWOLF')}
                        className="rounded-lg bg-[#7f1d1d] py-1 text-[10px] font-black text-white hover:bg-[#b91c1c] cursor-pointer"
                      >
                        شوتر
                      </button>
                      <button
                        type="button"
                        onClick={() => onSwitchPlayMode('RACING')}
                        className="rounded-lg bg-[#78350f] py-1 text-[10px] font-black text-white hover:bg-[#d97706] cursor-pointer"
                      >
                        سباق
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'assets' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-[#bae6fd]">سكنات مدمجة وملفات GLB</span>
                      <button
                        type="button"
                        onClick={() => {
                          const res = api?.disposeCustomModel();
                          setGlbClips([]);
                          setGlbAudit(null);
                          if (res) {
                            onNotify(`تم تحرير ${res.geometries} هندسة / ${res.textures} خامة`);
                          }
                        }}
                        className="flex items-center gap-1 rounded-lg bg-[#ef4444]/20 px-2 py-1 text-[10px] font-black text-[#fca5a5] hover:bg-[#ef4444]/35 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>dispose()</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={skinIdx}
                        onChange={(e) => {
                          const idx = Number(e.target.value);
                          setSkinIdx(idx);
                          api?.previewSkinIndex(idx);
                        }}
                        className="flex-1 rounded-lg border border-white/15 bg-[#0b1121] px-2 py-1.5 text-[11px] font-bold text-white"
                      >
                        {SKINS.map((s, idx) => (
                          <option key={idx} value={idx}>
                            #{idx} · {s.n}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => glbInputRef.current?.click()}
                        className="flex items-center gap-1 rounded-lg bg-[#0284c7] px-3 py-1.5 text-[11px] font-black text-white hover:bg-[#0ea5e9] cursor-pointer shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع GLB</span>
                      </button>
                      <input
                        ref={glbInputRef}
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        onChange={(e) => void handleGlbUpload(e)}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const url = api?.captureThumbnail() ?? null;
                          setThumbDataUrl(url);
                        }}
                        className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-black text-white hover:bg-white/20 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>التقاط لقطة مصغرة (WebP)</span>
                      </button>
                      {thumbDataUrl && (
                        <img
                          src={thumbDataUrl}
                          alt="معاينة مصغرة"
                          className="h-9 w-9 rounded-lg border border-[#38bdf8] object-cover"
                        />
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-1.5 text-[11px]">
                    <div className="font-black text-[#bae6fd]">تقرير فحص GLB والذاكرة</div>
                    {glbAudit ? (
                      <>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-white/85 font-bold tabular-nums">
                          <span>الحجم: {(glbAudit.bytes / 1024).toFixed(1)} KB</span>
                          <span>مثلثات: {glbAudit.triangles.toLocaleString('en-US')}</span>
                          <span>عظام: {glbAudit.bones}</span>
                          <span>خامات: {glbAudit.textures} (max {glbAudit.maxTextureDim}px)</span>
                          <span>NormalGL: {glbAudit.hasNormalMap ? '✓' : '—'}</span>
                          <span>ORM: {glbAudit.hasOrmMap ? '✓' : '—'}</span>
                        </div>
                        {glbAudit.warnings.length > 0 && (
                          <ul className="space-y-0.5 text-[10px] font-bold text-[#fdba74]">
                            {glbAudit.warnings.map((w, i) => (
                              <li key={i}>• {w}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    ) : (
                      <div className="text-[11px] font-bold text-white/55">
                        ارفع ملف .GLB لفحص حجمه وعدد المثلثات وخرائط NormalGL/ORM تلقائياً.
                      </div>
                    )}
                    {stats?.lastDisposed && (
                      <div className="text-[10px] font-bold text-[#6ee7b7]">
                        آخر تحرير RAM: {stats.lastDisposed.geometries}G · {stats.lastDisposed.materials}M · {stats.lastDisposed.textures}T
                      </div>
                    )}
                  </div>

                  <DevGlbSkinImporter onNotify={onNotify} />
                </div>
              )}

              {tab === 'catalog' && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#131e33] p-4">
                  <div className="space-y-1 text-center sm:text-right">
                    <div className="text-sm font-black text-white">استوديو تخصيص الكتالوج بملء الشاشة</div>
                    <div className="text-[11px] font-bold text-slate-300">
                      عدّل الأسماء، الأسعار، الندرة، المقاسات 3D ومجسمات GLB داخل مسودة مع زر حفظ صريح ومعاينة فورية.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStudioOpen(true)}
                    className="lg-cta-primary flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    <Palette className="w-4 h-4" />
                    <span>فتح الاستوديو الكامل</span>
                  </button>
                </div>
              )}

              {tab === 'anims' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ANIM_STATES.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setAnimState(a.id);
                          api?.setAnimState(a.id);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-black cursor-pointer ${
                          animState === a.id ? 'bg-[#38bdf8] text-[#041221]' : 'bg-white/10 text-white/85'
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onOpenEmoteWheel}
                      className="flex items-center gap-1 rounded-lg bg-[#f43f5e] px-3 py-1.5 text-[11px] font-black text-white cursor-pointer"
                    >
                      <Smile className="w-3.5 h-3.5" />
                      <span>عجلة الرقصات</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#131e33] px-3 py-2">
                    <span className="text-[11px] font-black text-[#bae6fd] whitespace-nowrap">
                      زمن الانتقال (CrossFade):
                    </span>
                    <input
                      type="range"
                      min="0.05"
                      max="1.2"
                      step="0.05"
                      value={crossFade}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCrossFade(v);
                        api?.setCrossFadeSec(v);
                      }}
                      className="flex-1 accent-[#38bdf8]"
                    />
                    <span className="text-[11px] font-black tabular-nums text-[#fde047] w-10 text-center">
                      {crossFade.toFixed(2)}s
                    </span>
                  </div>

                  {glbClips.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-black text-white/60">مقاطع GLB:</span>
                      {glbClips.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => api?.playGlbClip(name)}
                          className="rounded-md bg-[#4f46e5]/40 border border-[#818cf8]/40 px-2 py-1 text-[10px] font-black text-[#e0e7ff] cursor-pointer"
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'sandbox' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-black text-[#bae6fd]">
                      <span>فيزياء البطل التجريبي (WASD + Space)</span>
                      <button
                        type="button"
                        onClick={() => api?.resetRunner()}
                        className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-white cursor-pointer"
                      >
                        إعادة موضع
                      </button>
                    </div>
                    {(
                      [
                        ['speed', 'السرعة', 2, 20, 0.5],
                        ['jumpForce', 'قوة القفز', 4, 22, 0.5],
                        ['gravity', 'الجاذبية', 8, 50, 1],
                      ] as const
                    ).map(([key, label, min, max, step]) => (
                      <div key={key} className="flex items-center gap-2 text-[11px]">
                        <span className="w-16 font-bold text-white/80">{label}</span>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={step}
                          value={physics[key]}
                          onChange={(e) => {
                            const next = { ...physics, [key]: Number(e.target.value) };
                            setPhysics(next);
                            api?.setPhysics(next);
                          }}
                          className="flex-1 accent-[#38bdf8]"
                        />
                        <span className="w-10 text-center tabular-nums font-black text-[#fde047]">
                          {physics[key]}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-[#fde047]">
                      <Gamepad2 className="w-3.5 h-3.5" />
                      <span>أدوات اختبار محلية (لا تُرسل للسحابة)</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onGrantLocalCurrency(500, 0)}
                        className="rounded-lg bg-[#ca8a04] py-2 text-[11px] font-black text-[#1c1000] hover:brightness-110 cursor-pointer"
                      >
                        +500 عملة محلياً
                      </button>
                      <button
                        type="button"
                        onClick={() => onGrantLocalCurrency(0, 20)}
                        className="rounded-lg bg-[#9333ea] py-2 text-[11px] font-black text-white hover:brightness-110 cursor-pointer"
                      >
                        +20 جوهرة محلياً
                      </button>
                      <button
                        type="button"
                        onClick={onUnlockAllLocalSession}
                        className="col-span-2 rounded-lg bg-[#059669] py-2 text-[11px] font-black text-white hover:brightness-110 cursor-pointer"
                      >
                        فتح كل السكنات والرقصات محلياً (للاختبار)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'pack' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-[#bae6fd]">
                        استيراد حزمة نسخة (.ZIP / .RAR)
                      </span>
                      <button
                        type="button"
                        disabled={!hasBackupPack && !activePack}
                        onClick={() => void handleRollbackPack()}
                        className="flex items-center gap-1 rounded-lg bg-[#f59e0b]/25 border border-[#f59e0b]/50 px-2.5 py-1 text-[10px] font-black text-[#fde047] hover:bg-[#f59e0b]/40 cursor-pointer disabled:opacity-40"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>استعادة (Rollback)</span>
                      </button>
                    </div>
                    <p className="text-[10px] font-bold text-white/65 leading-relaxed">
                      تحذير: صيغة <b>.ZIP</b> أسرع وأكثر استقراراً على المتصفح وAndroid WebView. يتم فحص المسارات (منع ../) وحجم الملفات (سقف 40 MB) وحفظ نسخة احتياطية قبل الاستبدال.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => packInputRef.current?.click()}
                        className="flex items-center gap-1.5 rounded-lg bg-[#0284c7] px-3 py-1.5 text-[11px] font-black text-white hover:bg-[#0ea5e9] cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>اختر ملف .zip أو .rar</span>
                      </button>
                      <input
                        ref={packInputRef}
                        type="file"
                        accept=".zip,.rar"
                        className="hidden"
                        onChange={(e) => void handlePackFileSelect(e)}
                      />
                    </div>
                    {importProgress && (
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold text-[#9be7ff]">{importProgress.stage}</div>
                        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#38bdf8] transition-all"
                            style={{ width: `${importProgress.pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {pendingInspect && (
                      <div className="rounded-lg border border-white/15 bg-[#0b1121] p-2 space-y-1.5 text-[10px]">
                        <div className="flex items-center justify-between font-black">
                          <span className={pendingInspect.result.ok ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                            {pendingInspect.fileName} · {pendingInspect.result.ok ? 'صالحة للتطبيق' : 'مرفوضة'}
                          </span>
                          <span className="text-white/60">
                            {(pendingInspect.result.totalUncompressedBytes / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        {pendingInspect.result.error && (
                          <div className="text-[#fca5a5] font-bold">{pendingInspect.result.error}</div>
                        )}
                        {pendingInspect.result.ok && (
                          <>
                            <div className="text-white/75 font-bold">
                              {pendingInspect.result.manifest?.packId} v{pendingInspect.result.manifest?.packVersion} · {pendingInspect.result.entries.length} ملف
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleApplyPack()}
                              className="w-full rounded-md bg-[#10b981] py-1.5 text-[11px] font-black text-[#042416] cursor-pointer"
                            >
                              تطبيق الاستبدال الآمن (Hot-Swap)
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#131e33] p-2.5 space-y-1.5 text-[11px]">
                    <div className="flex items-center gap-1.5 font-black text-[#bae6fd]">
                      <Layers className="w-3.5 h-3.5" />
                      <span>محتوى content-manifest.json</span>
                    </div>
                    {mergedManifest ? (
                      <div className="space-y-1 text-[10px] font-bold text-white/80">
                        <div>الحزمة النشطة: {mergedManifest.packId} v{mergedManifest.packVersion}</div>
                        <div>
                          السكنات: {mergedManifest.skins.length} · الرقصات: {mergedManifest.emotes.length} · الأفاتارات: {mergedManifest.avatars.length} · الإكسسوارات: {mergedManifest.accessories.length} · العروض: {mergedManifest.showcases.length}
                        </div>
                        {activePack && (
                          <div className="text-[#6ee7b7]">
                            حزمة مستوردة نشطة: {activePack.sourceFileName}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] font-bold text-white/50">جارٍ قراءة الـ Manifest...</div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'console' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {(['all', 'warn', 'error'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setLogFilter(f)}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-black cursor-pointer ${
                            logFilter === f ? 'bg-[#38bdf8] text-[#041221]' : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {f === 'all' ? 'الكل' : f === 'warn' ? 'تحذيرات' : 'أخطاء'}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleCopyLogs}
                        className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[10px] font-black text-white cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>نسخ</span>
                      </button>
                      <button
                        type="button"
                        onClick={clearDevLogs}
                        className="rounded-md bg-[#ef4444]/25 px-2.5 py-1 text-[10px] font-black text-[#fca5a5] cursor-pointer"
                      >
                        مسح
                      </button>
                    </div>
                  </div>
                  <div className="arena-scroll max-h-32 overflow-y-auto rounded-xl border border-white/10 bg-[#050914] p-2 font-mono text-[10px] space-y-1" dir="ltr">
                    {logs.length === 0 ? (
                      <div className="text-white/40 text-center py-4">No logs yet.</div>
                    ) : (
                      logs.map((entry) => (
                        <div
                          key={entry.id}
                          className={
                            entry.level === 'error'
                              ? 'text-[#f87171]'
                              : entry.level === 'warn'
                                ? 'text-[#fbbf24]'
                                : 'text-[#93c5fd]'
                          }
                        >
                          [{entry.ts}] [{entry.source}] {entry.message}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
              {tab === 'accounts' && <DevAccountsPanel onNotify={onNotify} />}
            </div>
          </div>
        )}
      </div>

      {studioOpen && (
        <div className="pointer-events-auto">
          <DevCatalogCustomizer
            api={api}
            onNotify={onNotify}
            onClose={() => setStudioOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
