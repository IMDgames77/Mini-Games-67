import React, { useEffect, useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import { Eye, RefreshCw, Search, Trophy, X } from 'lucide-react';
import { fetchLeaderboard, type LeaderboardRow } from '../firebase/storage';
import { subscribeAnyGlbHatReady } from '../game/glbHatAdapter';
import { subscribeAnyGlbSkinReady } from '../game/glbRigAdapter';
import { getLevelInfo, SKINS, type PlayerSaveData } from '../game/rules';
import { getSkinAvatar, invalidateAllThumbnails } from '../game/thumbnails';
import { GoogleLogoIcon } from './GameIcons';

type SortKey = 'xp' | 'wins' | 'goals' | 'kills';

export interface InspectedPlayerTarget {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
  xp: number;
  wins?: number;
  goals?: number;
  kills?: number;
}

interface LeaderboardModalProps {
  open: boolean;
  user: User | null;
  localSave: PlayerSaveData;
  onGoogleSignIn: () => void;
  onInspectPlayer?: (target: InspectedPlayerTarget) => void;
  onClose: () => void;
}

function buildLocalFallbackRow(uid: string, save: PlayerSaveData): LeaderboardRow {
  return {
    uid,
    displayName: save.displayName || 'بطل الساحة',
    xp: save.xp || 0,
    wins: save.st?.win || 0,
    goals: save.st?.goal || 0,
    kills: save.st?.kill || 0,
    sk: save.sk || 0,
    hat: save.hat || 0,
  };
}

const RowAvatar: React.FC<{ sk: number; hat: number; name: string }> = ({ sk, hat, name }) => {
  const [glbRev, setGlbRev] = useState(0);
  useEffect(() => {
    const bump = () => {
      invalidateAllThumbnails();
      setGlbRev((r) => r + 1);
    };
    const u1 = subscribeAnyGlbSkinReady(bump);
    const u2 = subscribeAnyGlbHatReady(bump);
    return () => {
      u1();
      u2();
    };
  }, []);
  const src = useMemo(() => {
    try {
      return getSkinAvatar(sk, { hat });
    } catch {
      return null;
    }
  }, [sk, hat, glbRev]);
  const skin = SKINS[sk] || SKINS[0];
  const hex = `#${skin.c.toString(16).padStart(6, '0')}`;
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="h-9 w-9 shrink-0 rounded-lg border border-white/25 bg-slate-900 object-cover object-top"
      />
    );
  }
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/40 text-xs font-black text-white"
      style={{ backgroundColor: hex }}
    >
      {name.slice(0, 1)}
    </span>
  );
};

const SORT_TABS: Array<{ id: SortKey; label: string }> = [
  { id: 'xp', label: 'الخبرة XP' },
  { id: 'wins', label: 'الانتصارات' },
  { id: 'goals', label: 'الأهداف' },
  { id: 'kills', label: 'التصفيات' },
];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  user,
  localSave,
  onGoogleSignIn,
  onInspectPlayer,
  onClose,
}) => {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('xp');
  const [searchQuery, setSearchQuery] = useState('');

  const loadRows = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const timeoutPromise = new Promise<LeaderboardRow[]>((_, reject) => {
        window.setTimeout(() => reject(new Error('timeout')), 5000);
      });
      const data = await Promise.race([fetchLeaderboard(100), timeoutPromise]);
      setRows(data.length > 0 ? data : [buildLocalFallbackRow(user.uid, localSave)]);
    } catch {
      setRows([buildLocalFallbackRow(user.uid, localSave)]);
      setError('عرض ترتيبك المحلي الآن — تعذّر الاتصال بالخادم السحابي.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && user) {
      void loadRows();
    }
  }, [open, user]);

  const sortedFilteredRows = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const list = term
      ? rows.filter(
          (r) => r.displayName.toLowerCase().includes(term) || r.uid.toLowerCase().includes(term)
        )
      : [...rows];
    list.sort((a, b) => (b[sortKey] || 0) - (a[sortKey] || 0));
    return list;
  }, [rows, sortKey, searchQuery]);

  if (!open) return null;

  const localRow = buildLocalFallbackRow(user?.uid || 'local-hero', localSave);
  const localLvl = getLevelInfo(localRow.xp).level;

  return (
    <div
      data-gp-scope="leaderboard"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/78 backdrop-blur-sm p-3 sm:p-4 pointer-events-auto"
    >
      <div className="anim-pop flex flex-col w-full max-w-xl max-h-[88vh] rounded-3xl border border-amber-300/35 bg-[#0c1428]/95 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#111c36] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300" />
            <h2 className="font-display text-lg sm:text-xl font-black text-amber-200">
              لوحة المتصدرين
            </h2>
            {user && rows.length > 0 && (
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300 tabular-nums">
                {sortedFilteredRows.length} لاعب
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => void loadRows()}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                aria-label="تحديث"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-rose-500/80 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {user && (
          <div className="border-b border-white/10 bg-[#0d1730] px-4 py-2.5 space-y-2 shrink-0">
            <div className="grid grid-cols-4 gap-1.5">
              {SORT_TABS.map((t) => {
                const active = sortKey === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSortKey(t.id)}
                    className={`rounded-lg py-1.5 text-[11px] font-black transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-l from-amber-300 to-orange-500 text-[#1b1100]'
                        : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن لاعب بالاسم أو UID..."
                className="w-full rounded-xl border border-white/15 bg-black/35 pr-9 pl-3 py-1.5 text-xs font-bold text-white placeholder:text-slate-500 focus:border-amber-300/60 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="arena-scroll overflow-y-auto p-3.5 sm:p-4">
          {!user ? (
            <div className="flex flex-col items-center text-center py-5 px-4">
              <Trophy className="w-12 h-12 text-amber-300 mb-3" />
              <h3 className="font-display text-lg font-black text-white">نافس أبطال الساحة!</h3>
              <p className="mt-1 text-xs font-semibold text-white/75 max-w-xs">
                سجّل الدخول بحساب Google لحفظ مستواك وعملاتك سحابياً وظهور اسمك في لوحة المتصدرين.
              </p>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="mt-4 flex items-center gap-2 rounded-2xl border-2 border-white/30 bg-white px-5 py-2.5 text-sm font-black text-[#121a2e] shadow-lg hover:bg-[#eef4ff] cursor-pointer"
              >
                <GoogleLogoIcon className="w-5 h-5" />
                <span>تسجيل الدخول بحساب Google</span>
              </button>

              <div className="mt-5 w-full rounded-2xl border border-amber-300/45 bg-[#162346] px-3.5 py-2.5 text-right">
                <div className="text-[10px] font-black text-amber-300 mb-1.5">ملفك المحلي الحالي</div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-300 font-display text-sm font-black text-[#281500]">
                      1
                    </span>
                    <RowAvatar sk={localRow.sk} hat={localRow.hat} name={localRow.displayName} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-white">
                        {localRow.displayName} (محلي)
                      </div>
                      <div className="text-[11px] font-bold text-white/65 tabular-nums">
                        فوز {localRow.wins} · أهداف {localRow.goals} · تصفيات {localRow.kills}
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-xs font-black text-amber-300 tabular-nums">مستوى {localLvl}</div>
                    <div className="text-[11px] font-bold text-sky-200 tabular-nums">{localRow.xp} XP</div>
                  </div>
                </div>
              </div>
            </div>
          ) : loading && rows.length === 0 ? (
            <div className="py-10 text-center text-sm font-bold text-white/70">جارٍ تحميل الترتيب...</div>
          ) : (
            <div className="space-y-2">
              {error && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/40 bg-[#1c2440] px-3 py-2 text-xs font-bold text-amber-200">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void loadRows()}
                    className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-black text-white hover:bg-white/25 cursor-pointer shrink-0"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              )}
              {sortedFilteredRows.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-slate-400">
                  لا يوجد لاعبون مطابقون للبحث.
                </div>
              ) : (
                sortedFilteredRows.map((row, idx) => {
                  const isSelf = row.uid === user.uid;
                  const lvl = getLevelInfo(row.xp).level;
                  const primaryVal =
                    sortKey === 'wins'
                      ? `${row.wins} فوز`
                      : sortKey === 'goals'
                        ? `${row.goals} هدف`
                        : sortKey === 'kills'
                          ? `${row.kills} تصفية`
                          : `${row.xp.toLocaleString('en-US')} XP`;

                  return (
                    <div
                      key={row.uid}
                      onClick={() =>
                        onInspectPlayer?.({
                          uid: row.uid,
                          displayName: row.displayName,
                          sk: row.sk,
                          hat: row.hat,
                          xp: row.xp,
                          wins: row.wins,
                          goals: row.goals,
                          kills: row.kills,
                        })
                      }
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3 py-2 transition-colors ${
                        onInspectPlayer ? 'cursor-pointer hover:border-amber-300/60' : ''
                      } ${
                        isSelf
                          ? 'border-amber-300/75 bg-amber-500/12'
                          : 'border-white/10 bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-sm font-black tabular-nums ${
                            idx === 0
                              ? 'bg-amber-300 text-[#281500]'
                              : idx === 1
                                ? 'bg-slate-300 text-[#102027]'
                                : idx === 2
                                  ? 'bg-orange-300 text-[#3e1a00]'
                                  : 'bg-white/10 text-white/80'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <RowAvatar sk={row.sk} hat={row.hat} name={row.displayName} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-extrabold text-white">
                            {row.displayName} {isSelf ? '(أنت)' : ''}
                          </div>
                          <div className="text-[11px] font-bold text-slate-300/80 tabular-nums">
                            فوز {row.wins} · أهداف {row.goals} · تصفيات {row.kills}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-left">
                          <div className="text-xs font-black text-amber-200 tabular-nums">مستوى {lvl}</div>
                          <div className="text-[11px] font-bold text-sky-200 tabular-nums">{primaryVal}</div>
                        </div>
                        {onInspectPlayer && (
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-slate-200">
                            <Eye className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

