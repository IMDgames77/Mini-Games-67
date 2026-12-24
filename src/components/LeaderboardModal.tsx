import React, { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import { Trophy, X, RefreshCw } from 'lucide-react';
import { fetchLeaderboard, type LeaderboardRow } from '../firebase/storage';
import { getLevelInfo, SKINS, type PlayerSaveData } from '../game/rules';
import { GoogleLogoIcon } from './GameIcons';

interface LeaderboardModalProps {
  open: boolean;
  user: User | null;
  localSave: PlayerSaveData;
  onGoogleSignIn: () => void;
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

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  user,
  localSave,
  onGoogleSignIn,
  onClose,
}) => {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRows = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const timeoutPromise = new Promise<LeaderboardRow[]>((_, reject) => {
        window.setTimeout(() => reject(new Error('timeout')), 3000);
      });
      const data = await Promise.race([fetchLeaderboard(15), timeoutPromise]);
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

  if (!open) return null;

  const localRow = buildLocalFallbackRow(user?.uid || 'local-hero', localSave);
  const localSkin = SKINS[localRow.sk] || SKINS[0];
  const localSkinHex = `#${localSkin.c.toString(16).padStart(6, '0')}`;
  const localLvl = getLevelInfo(localRow.xp).level;

  return (
    <div data-gp-scope="leaderboard" className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/75 p-4 pointer-events-auto">
      <div className="anim-pop flex flex-col w-full max-w-lg max-h-[85vh] rounded-3xl border-2 border-[#4ade80]/60 bg-[#101933] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/15 bg-[#162346] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#ffd54f]" />
            <h2 className="font-display text-xl font-black text-[#ffd54f]">لوحة المتصدرين</h2>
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
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="arena-scroll overflow-y-auto p-4">
          {!user ? (
            <div className="flex flex-col items-center text-center py-5 px-4">
              <Trophy className="w-12 h-12 text-[#ffd54f] mb-3" />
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

              <div className="mt-5 w-full rounded-2xl border border-[#ffd54f]/50 bg-[#1c2b54] px-3.5 py-2.5 text-right">
                <div className="text-[10px] font-black text-[#ffd54f] mb-1.5">ملفك المحلي الحالي</div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ffd54f] font-display text-sm font-black text-[#281500]">
                      1
                    </span>
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-white/80"
                      style={{ backgroundColor: localSkinHex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-white">
                        {localRow.displayName} (محلي)
                      </div>
                      <div className="text-[11px] font-bold text-white/65 tabular-nums">
                        فوز {localRow.wins} · أهداف {localRow.goals} · قضاء {localRow.kills}
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-xs font-black text-[#ffd54f] tabular-nums">مستوى {localLvl}</div>
                    <div className="text-[11px] font-bold text-[#9be7ff] tabular-nums">{localRow.xp} XP</div>
                  </div>
                </div>
              </div>
            </div>
          ) : loading && rows.length === 0 ? (
            <div className="py-10 text-center text-sm font-bold text-white/70">جارٍ تحميل الترتيب...</div>
          ) : (
            <div className="space-y-2">
              {error && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#ffd54f]/40 bg-[#1c2440] px-3 py-2 text-xs font-bold text-[#ffe082]">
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
              {rows.map((row, idx) => {
                const isSelf = row.uid === user.uid;
                const skin = SKINS[row.sk] || SKINS[0];
                const skinHex = `#${skin.c.toString(16).padStart(6, '0')}`;
                const lvl = getLevelInfo(row.xp).level;

                return (
                  <div
                    key={row.uid}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                      isSelf
                        ? 'border-[#ffd54f] bg-[#1c2b54]'
                        : 'border-white/10 bg-[#152040]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-sm font-black tabular-nums ${
                          idx === 0
                            ? 'bg-[#ffd54f] text-[#281500]'
                            : idx === 1
                            ? 'bg-[#cfd8dc] text-[#102027]'
                            : idx === 2
                            ? 'bg-[#ffab91] text-[#3e1a00]'
                            : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/80"
                        style={{ backgroundColor: skinHex }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-white">
                          {row.displayName} {isSelf ? '(أنت)' : ''}
                        </div>
                        <div className="text-[11px] font-bold text-white/65 tabular-nums">
                          فوز {row.wins} · أهداف {row.goals} · قضاء {row.kills}
                        </div>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div className="text-xs font-black text-[#ffd54f] tabular-nums">مستوى {lvl}</div>
                      <div className="text-[11px] font-bold text-[#9be7ff] tabular-nums">{row.xp} XP</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
