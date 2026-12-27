import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { Ban, LogIn, RefreshCw, Search, ShieldCheck, Trash2, UserCheck, Users } from 'lucide-react';
import { auth, googleProvider } from '../firebase/config';
import {
  applyTimedBan,
  fetchManagedPlayers,
  liftPlayerBan,
  requestPlayerResourceWipe,
  type ManagedPlayerSummary,
} from '../firebase/moderation';

interface DevAccountsPanelProps {
  onNotify: (msg: string) => void;
}

const BAN_PRESETS = [
  { label: 'ساعة', hours: 1 },
  { label: '24 ساعة', hours: 24 },
  { label: '7 أيام', hours: 24 * 7 },
  { label: '30 يوم', hours: 24 * 30 },
  { label: 'دائم', hours: 0 },
];

export const DevAccountsPanel: React.FC<DevAccountsPanelProps> = ({ onNotify }) => {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [players, setPlayers] = useState<ManagedPlayerSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [banHours, setBanHours] = useState(24);
  const [banReason, setBanReason] = useState('سلوك غير رياضي أو مخالفة قواعد الساحة');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadPlayers = async (term = search) => {
    if (!auth.currentUser) {
      setPlayers([]);
      return;
    }
    setLoading(true);
    try {
      const rows = await fetchManagedPlayers(term);
      setPlayers(rows);
      if (rows.length > 0 && !selectedUid) {
        setSelectedUid(rows[0].uid);
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const msg =
        code === 'permission-denied'
          ? 'تم رفض الصلاحية من قواعد السحابة — تأكد من تسجيل الدخول بحساب المالك المعتمد'
          : code
            ? `تعذر تحميل قائمة اللاعبين (${code})`
            : 'تعذر تحميل قائمة اللاعبين — تحقق من الاتصال بالإنترنت';
      onNotify(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void loadPlayers('');
      } else {
        setPlayers([]);
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify('تم تسجيل الدخول بحساب Google بنجاح');
    } catch {
      onNotify('تعذر إتمام تسجيل الدخول — تحقق من نافذة Google المنبثقة');
    } finally {
      setSigningIn(false);
    }
  };

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    if (!t) return players;
    return players.filter(
      (p) => p.displayName.toLowerCase().includes(t) || p.uid.toLowerCase().includes(t)
    );
  }, [players, search]);

  const selected = filtered.find((p) => p.uid === selectedUid) ?? filtered[0] ?? null;

  const handleBan = async (uid: string) => {
    setBusyUid(uid);
    const res = await applyTimedBan({
      targetUid: uid,
      durationHours: banHours,
      reason: banReason,
    });
    setBusyUid(null);
    if (res.ok) {
      setPlayers((prev) =>
        prev.map((p) =>
          p.uid === uid
            ? {
                ...p,
                banned: true,
                banReason,
                bannedUntilMs: banHours <= 0 ? 0 : Date.now() + banHours * 3600_000,
              }
            : p
        )
      );
      onNotify('تم تنفيذ الحظر وحفظ السبب سحابياً');
    } else {
      onNotify(res.error ?? 'تعذر تنفيذ الحظر');
    }
  };

  const handleUnban = async (uid: string) => {
    setBusyUid(uid);
    const res = await liftPlayerBan(uid);
    setBusyUid(null);
    if (res.ok) {
      setPlayers((prev) =>
        prev.map((p) => (p.uid === uid ? { ...p, banned: false, banReason: '', bannedUntilMs: 0 } : p))
      );
      onNotify('تم رفع الحظر بنجاح');
    } else {
      onNotify(res.error ?? 'تعذر رفع الحظر');
    }
  };

  const handleWipe = async (uid: string) => {
    setBusyUid(uid);
    const res = await requestPlayerResourceWipe(uid);
    setBusyUid(null);
    if (res.ok) {
      onNotify('تم إرسال أمر إعادة ضبط الموارد للاعب');
    } else {
      onNotify(res.error ?? 'تعذر إرسال أمر التصفير');
    }
  };

  const statusLabel = (st: ManagedPlayerSummary['status']) => {
    if (st === 'online') return { text: 'متصل', cls: 'text-emerald-300 bg-emerald-500/15' };
    if (st === 'in_match') return { text: 'في مباراة', cls: 'text-amber-300 bg-amber-500/15' };
    if (st === 'in_squad') return { text: 'في فريق', cls: 'text-sky-300 bg-sky-500/15' };
    return { text: 'غير متصل', cls: 'text-slate-400 bg-white/10' };
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* Auth Status Banner */}
      {authReady && !authUser ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2">
          <div className="text-[11px] font-bold text-amber-200">
            سجّل الدخول بحساب Google المالك لعرض حسابات اللاعبين وتنفيذ الحظر/التصفير والنشر للجميع.
          </div>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleSignIn()}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-black text-[#1f1200] hover:bg-amber-300 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{signingIn ? 'جارٍ الدخول...' : 'تسجيل الدخول بـ Google'}</span>
          </button>
        </div>
      ) : authUser ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-bold text-emerald-200">
          <span>متصل بالحساب: {authUser.email || authUser.uid.slice(0, 12)}</span>
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px]">صلاحية السحابة مفعلة</span>
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو UID..."
            className="w-full h-8 rounded-lg border border-white/15 bg-[#060d1d] pr-8 pl-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadPlayers(search)}
          disabled={loading}
          className="h-8 px-2.5 rounded-lg border border-sky-400/40 bg-sky-500/15 text-sky-200 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        {/* Players List */}
        <div className="arena-scroll sm:col-span-5 max-h-40 overflow-y-auto rounded-xl border border-white/10 bg-[#050b18] p-1.5 space-y-1">
          {filtered.length === 0 ? (
            <div className="text-center text-slate-400 py-6 flex flex-col items-center gap-1">
              <Users className="w-4 h-4 opacity-60" />
              <span>{loading ? 'جارٍ التحميل...' : 'لا يوجد لاعبون مطابقون'}</span>
            </div>
          ) : (
            filtered.map((p) => {
              const badge = statusLabel(p.status);
              const active = selected?.uid === p.uid;
              return (
                <button
                  key={p.uid}
                  type="button"
                  onClick={() => setSelectedUid(p.uid)}
                  className={`w-full text-right rounded-lg px-2 py-1.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-sky-500/20 border border-sky-400/50'
                      : 'bg-white/5 border border-transparent hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{p.displayName}</div>
                    <div className="text-[9px] text-slate-400 truncate font-mono" dir="ltr">
                      {p.uid.slice(0, 14)}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${badge.cls}`}>
                    {badge.text}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Account Inspection & Moderation */}
        <div className="sm:col-span-7 rounded-xl border border-white/10 bg-[#081226] p-2.5 space-y-2">
          {!selected ? (
            <div className="text-center text-slate-400 py-8">اختر لاعباً لعرض الإحصائيات والإدارة</div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <div>
                  <div className="font-extrabold text-sm text-white">{selected.displayName}</div>
                  <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                    UID: {selected.uid}
                  </div>
                </div>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-sky-300 tabular-nums">
                  المستوى {Math.max(1, Math.floor(selected.xp / 250) + 1)}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center">
                <div className="rounded-lg bg-white/5 p-1.5">
                  <div className="text-[9px] text-slate-400">XP</div>
                  <div className="font-black text-sky-300 tabular-nums">{selected.xp}</div>
                </div>
                <div className="rounded-lg bg-white/5 p-1.5">
                  <div className="text-[9px] text-slate-400">فوز</div>
                  <div className="font-black text-amber-300 tabular-nums">{selected.wins}</div>
                </div>
                <div className="rounded-lg bg-white/5 p-1.5">
                  <div className="text-[9px] text-slate-400">أهداف</div>
                  <div className="font-black text-emerald-300 tabular-nums">{selected.goals}</div>
                </div>
                <div className="rounded-lg bg-white/5 p-1.5">
                  <div className="text-[9px] text-slate-400">قتلات</div>
                  <div className="font-black text-rose-300 tabular-nums">{selected.kills}</div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex flex-wrap gap-1">
                  {BAN_PRESETS.map((pr) => (
                    <button
                      key={pr.hours}
                      type="button"
                      onClick={() => setBanHours(pr.hours)}
                      className={`rounded-md px-2 py-1 text-[10px] font-bold cursor-pointer ${
                        banHours === pr.hours
                          ? 'bg-rose-500/30 text-rose-200 border border-rose-400/60'
                          : 'bg-white/5 text-slate-300 border border-white/10'
                      }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  maxLength={240}
                  placeholder="سبب الحظر المخصص..."
                  className="w-full h-8 rounded-lg border border-white/15 bg-[#050b18] px-2.5 text-[11px] text-white placeholder:text-slate-500"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyUid === selected.uid}
                    onClick={() => void handleBan(selected.uid)}
                    className="flex-1 h-8 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>حظر مؤقت / دائم</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === selected.uid}
                    onClick={() => void handleUnban(selected.uid)}
                    className="h-8 px-2.5 rounded-lg bg-emerald-600/30 border border-emerald-400/40 text-emerald-200 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>فك</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === selected.uid}
                    onClick={() => void handleWipe(selected.uid)}
                    className="h-8 px-2.5 rounded-lg bg-amber-600/25 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>تصفير</span>
                  </button>
                </div>
                <div className="flex items-center gap-1 text-[9px] text-slate-400">
                  <ShieldCheck className="w-3 h-3 text-sky-400 shrink-0" />
                  <span>يُنفّذ الحظر والتصفير سحابياً لحساب المالك أو المشرفين المعتمدين فقط.</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
