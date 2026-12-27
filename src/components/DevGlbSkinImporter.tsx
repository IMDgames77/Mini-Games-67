import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Trash2, Upload } from 'lucide-react';
import { auth } from '../firebase/config';
import { saveCatalogOverridesToCloud } from '../firebase/catalogCloud';
import {
  loadCatalogOverrides,
  makeOverrideKey,
  sanitizeOverride,
  type CatalogItemOverride,
} from '../game/catalogOverrides';
import {
  getCustomGlbSkins,
  hydrateCustomGlbSkins,
  removeCustomGlbSkin,
  saveCustomGlbSkin,
  subscribeCustomGlbSkins,
  validateGlbFileMeta,
  type CustomGlbSkinMeta,
} from '../game/customSkinsStore';
import { GLB_SKIN_URLS } from '../game/glbRigAdapter';
import { RARITY, SKINS, type RarityId } from '../game/rules';

interface DevGlbSkinImporterProps {
  onNotify: (msg: string) => void;
}

const RARITIES: RarityId[] = ['common', 'rare', 'epic', 'legend', 'mythic'];

const BUILT_IN_SKIN_FILES = Object.entries(GLB_SKIN_URLS).map(([key, url]) => ({
  key,
  url,
}));

export const DevGlbSkinImporter: React.FC<DevGlbSkinImporterProps> = ({ onNotify }) => {
  const [skins, setSkins] = useState<CustomGlbSkinMeta[]>(() => getCustomGlbSkins());
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [rarity, setRarity] = useState<RarityId>('epic');
  const [currency, setCurrency] = useState<'coins' | 'gems'>('coins');
  const [price, setPrice] = useState(1200);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [targetSkinIdx, setTargetSkinIdx] = useState<number>(SKINS.length > 0 ? SKINS.length - 1 : 0);
  const [builtInUrl, setBuiltInUrl] = useState<string>(BUILT_IN_SKIN_FILES[0]?.url ?? '');
  const [builtInName, setBuiltInName] = useState('');
  const [publishing, setPublishing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void hydrateCustomGlbSkins().then((list) => setSkins(list));
    return subscribeCustomGlbSkins((list) => setSkins(list));
  }, []);

  const acceptFile = (next: File | null) => {
    if (!next) return;
    const check = validateGlbFileMeta(next.name, next.size);
    if (!check.ok) {
      onNotify(check.error ?? 'ملف غير صالح');
      return;
    }
    setFile(next);
    if (!name.trim()) {
      setName(next.name.replace(/\.glb$/i, '').slice(0, 28));
    }
  };

  const handleSave = async () => {
    if (!file) {
      onNotify('اختر ملف .glb أولاً');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveCustomGlbSkin({
        file,
        name: name.trim() || file.name.replace(/\.glb$/i, ''),
        rarity,
        coinPrice: currency === 'coins' ? price : 0,
        gemPrice: currency === 'gems' ? price : 0,
      });
      setFile(null);
      setName('');
      onNotify(`تم حفظ السكن "${saved.name}" محلياً فقط (للمزامنة للجميع استخدم ملفاً داخل public/models/skins/)`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حفظ السكن');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishBuiltIn = async () => {
    if (!builtInUrl) {
      onNotify('اختر ملف GLB مدمج أولاً');
      return;
    }
    if (!auth.currentUser) {
      onNotify('سجّل الدخول بحساب المالك أولاً لنشر التعديلات لجميع اللاعبين');
      return;
    }
    setPublishing(true);
    try {
      const current = loadCatalogOverrides();
      const key = makeOverrideKey('sk', targetSkinIdx);
      const patch = sanitizeOverride({
        ...(current.items[key] ?? {}),
        name: builtInName.trim() || SKINS[targetSkinIdx]?.n || `سكن #${targetSkinIdx}`,
        rarity,
        currency,
        price,
        obtainMethod: price === 0 ? 'free' : 'shop',
        customGlbUrl: builtInUrl,
        deleted: false,
      });
      const nextItems: Record<string, CatalogItemOverride> = { ...current.items };
      if (patch) nextItems[key] = patch;
      const res = await saveCatalogOverridesToCloud({ version: 1, items: nextItems });
      if (res.ok) {
        onNotify(`تم نشر السكن #${targetSkinIdx} لجميع اللاعبين عبر السحابة بنجاح`);
      } else {
        onNotify(`تعذر النشر السحابي: ${res.error ?? 'خطأ غير معروف'}`);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async (id: string, skinName: string) => {
    await removeCustomGlbSkin(id);
    onNotify(`تم حذف السكن المخصص "${skinName}"`);
  };

  return (
    <div className="sm:col-span-2 rounded-xl border border-sky-400/35 bg-[#0f1d36] p-3 space-y-3">
      {/* Section 1: Cloud publish using built-in /models/skins/*.glb */}
      <div className="rounded-lg border border-emerald-400/30 bg-emerald-950/25 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black text-emerald-200 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              <span>نشر سكن مدمج لجميع اللاعبين (.GLB من الخادم)</span>
            </div>
            <div className="text-[10px] font-bold text-slate-300/80">
              اختر أحد ملفات <code>/models/skins/*.glb</code> المرفوعة في المشروع واربطه بأي خانة سكن ثم انشره للجميع.
            </div>
          </div>
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
              auth.currentUser
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
            }`}
          >
            {auth.currentUser ? 'متصل بالسحابة' : 'يتطلب تسجيل الدخول'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <label className="sm:col-span-4 space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">ملف GLB المدمج</span>
            <select
              value={builtInUrl}
              onChange={(e) => setBuiltInUrl(e.target.value)}
              className="w-full h-9 rounded-lg border border-white/15 bg-[#0b1326] px-2 text-xs font-bold text-white"
            >
              {BUILT_IN_SKIN_FILES.map((item) => (
                <option key={item.url} value={item.url}>
                  {item.key}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-3 space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">خانة السكن</span>
            <select
              value={targetSkinIdx}
              onChange={(e) => setTargetSkinIdx(Number(e.target.value))}
              className="w-full h-9 rounded-lg border border-white/15 bg-[#0b1326] px-2 text-xs font-bold text-white"
            >
              {SKINS.map((s, idx) => (
                <option key={idx} value={idx}>
                  #{idx} · {s.n}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-3 space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">الاسم المنشور</span>
            <input
              type="text"
              value={builtInName}
              onChange={(e) => setBuiltInName(e.target.value)}
              placeholder={SKINS[targetSkinIdx]?.n ?? 'اسم السكن'}
              className="w-full h-9 rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs font-bold text-white"
            />
          </label>
          <button
            type="button"
            disabled={publishing || !builtInUrl}
            onClick={() => void handlePublishBuiltIn()}
            className="sm:col-span-2 h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#031910] text-xs font-black disabled:opacity-45 cursor-pointer flex items-center justify-center gap-1"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{publishing ? 'جارٍ...' : 'نشر للجميع'}</span>
          </button>
        </div>
      </div>

      {/* Section 2: Local-only IndexedDB preview importer */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-black text-sky-200">
            مستورد السكنات المخصصة (.GLB) — معاينة محلية
          </div>
          <div className="text-[10px] font-bold text-slate-300/80">
            الملفات المرفوعة هنا تُحفظ محلياً في المتصفح فقط. لنشرها لجميع اللاعبين، ضع الملف داخل <code>public/models/skins/</code> ثم انشره من الأعلى.
          </div>
        </div>
        <span className="rounded-md border border-cyan-300/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
          IndexedDB ({skins.length})
        </span>
      </div>

      {/* Drag & drop zone + metadata */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            acceptFile(e.dataTransfer.files?.[0] ?? null);
          }}
          className={`md:col-span-4 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-3 text-center transition-colors cursor-pointer ${
            dragging
              ? 'border-amber-300 bg-amber-400/15 text-amber-100'
              : 'border-sky-400/45 bg-black/30 text-sky-200 hover:bg-sky-500/15'
          }`}
        >
          <Upload className="w-5 h-5" />
          <span className="text-[11px] font-black truncate max-w-full">
            {file ? file.name : 'اسحب ملف .glb أو اضغط للاختيار'}
          </span>
          {file && (
            <span className="text-[10px] text-slate-300 tabular-nums">
              {(file.size / 1024).toFixed(0)} KB
            </span>
          )}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".glb"
          className="hidden"
          onChange={(e) => {
            acceptFile(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />

        <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
          <label className="col-span-2 space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">اسم السكن</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: سكن النينجا"
              className="w-full h-9 rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs font-bold text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">الندرة</span>
            <select
              value={rarity}
              onChange={(e) => setRarity(e.target.value as RarityId)}
              className="w-full h-9 rounded-lg border border-white/15 bg-[#0b1326] px-2 text-xs font-bold text-white"
            >
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {RARITY[r].label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">العملة</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as 'coins' | 'gems')}
              className="w-full h-9 rounded-lg border border-white/15 bg-[#0b1326] px-2 text-xs font-bold text-white"
            >
              <option value="coins">عملات</option>
              <option value="gems">جواهر</option>
            </select>
          </label>

          <label className="col-span-2 space-y-1">
            <span className="block text-[10px] font-bold text-slate-300">السعر</span>
            <input
              type="number"
              min={0}
              max={999999}
              value={price}
              onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-9 rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs font-bold text-white tabular-nums"
            />
          </label>

          <button
            type="button"
            disabled={saving || !file}
            onClick={() => void handleSave()}
            className="col-span-2 h-9 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#031326] text-xs font-black disabled:opacity-45 cursor-pointer"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ محلياً في المتجر'}
          </button>
        </div>
      </div>

      {/* Existing custom skins list */}
      {skins.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 pt-1">
          {skins.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-black text-white truncate">{s.name}</div>
                <div className="text-[10px] font-bold text-slate-400 tabular-nums">
                  {RARITY[s.rarity].label} · {s.gemPrice > 0 ? `${s.gemPrice} جوهرة` : `${s.coinPrice} عملة`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(s.id, s.name)}
                aria-label={`حذف ${s.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-md bg-rose-500/20 text-rose-300 hover:bg-rose-500/40 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
