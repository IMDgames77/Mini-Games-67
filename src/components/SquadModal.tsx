import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  LogOut,
  Search,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  MAX_SQUAD_SIZE,
  searchPublicPlayers,
  type FriendRecord,
  type SquadInviteRecord,
  type SquadState,
} from '../firebase/squad';
import { SKINS } from '../game/rules';

interface SquadModalProps {
  open: boolean;
  selfUid: string;
  isOnlineSignedIn: boolean;
  squad: SquadState;
  friends: FriendRecord[];
  invites: SquadInviteRecord[];
  onClose: () => void;
  onAddBotMate: () => void;
  onKickMember: (uid: string) => void;
  onToggleReady: () => void;
  onLeaveSquad: () => void;
  onAddFriend: (friend: FriendRecord) => void;
  onInviteFriend: (friend: FriendRecord) => void;
  onRespondInvite: (invite: SquadInviteRecord, accept: boolean) => void;
  onNotify?: (msg: string) => void;
}

export const SquadModal: React.FC<SquadModalProps> = ({
  open,
  selfUid,
  isOnlineSignedIn,
  squad,
  friends,
  invites,
  onClose,
  onAddBotMate,
  onKickMember,
  onToggleReady,
  onLeaveSquad,
  onAddFriend,
  onInviteFriend,
  onRespondInvite,
  onNotify,
}) => {
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<FriendRecord[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selfMember = squad.members.find((m) => m.uid === selfUid);
  const isFull = squad.members.length >= MAX_SQUAD_SIZE;

  const handleSearch = async () => {
    if (!isOnlineSignedIn) {
      onNotify?.('سجّل الدخول بحساب جوجل للبحث عن اللاعبين أونلاين.');
      return;
    }
    setSearching(true);
    try {
      const list = await searchPublicPlayers(searchText);
      setSearchResults(list);
    } catch {
      onNotify?.('تعذر البحث حالياً — تحقق من الاتصال.');
    } finally {
      setSearching(false);
    }
  };

  const handleCopyId = () => {
    try {
      navigator.clipboard?.writeText(selfUid);
      onNotify?.('تم نسخ معرّفك لمشاركته مع أصدقائك!');
    } catch {
      onNotify?.(selfUid);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a1a]/88 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="sg-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#132d6b] to-[#0a1b42] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#081229] bg-[#0b1f4d] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#38bdf8]" />
            <div>
              <h2 className="sg-title font-display text-lg sm:text-2xl font-black text-[#ffe047] leading-none">
                الفريق والأصدقاء
              </h2>
              <p className="text-[11px] font-bold text-[#80e5ff] mt-0.5">
                {squad.members.length} / {MAX_SQUAD_SIZE} في الردهة · {isOnlineSignedIn ? 'متصل بالسحابة' : 'وضع أوفلاين (روبوتات جاهزة)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#081229] bg-[#ef4444] text-white shadow-[0_3px_0_#081229] hover:brightness-110 cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>
        </div>

        {/* Body */}
        <div className="arena-scroll flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
          {/* Pending Invites */}
          {invites.length > 0 && (
            <section className="rounded-2xl border-2 border-[#ffd54f] bg-[#1a2f63] p-3">
              <h3 className="text-xs font-black text-[#ffe047] mb-2">دعوات فريق واردة ({invites.length})</h3>
              <div className="space-y-2">
                {invites.map((inv) => (
                  <div
                    key={inv.inviteId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#081229] bg-[#0d1f48] px-3 py-2"
                  >
                    <span className="text-xs sm:text-sm font-black text-white truncate">
                      دعوة من {inv.fromName}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRespondInvite(inv, true)}
                        className="rounded-lg bg-[#26c94f] px-3 py-1 text-xs font-black text-[#052411] hover:brightness-110 cursor-pointer"
                      >
                        قبول
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondInvite(inv, false)}
                        className="rounded-lg bg-[#ef4444] px-2.5 py-1 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                      >
                        رفض
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Current Squad Slots (1..4) */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#80e5ff]">تشكيلة الفريق الحالية</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="flex items-center gap-1 rounded-xl border-2 border-[#081229] bg-[#0d2254] px-2.5 py-1 text-[11px] font-black text-[#dbeafe] hover:bg-[#17367d] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ معرّفي</span>
                </button>
                <button
                  type="button"
                  disabled={isFull}
                  onClick={onAddBotMate}
                  className="flex items-center gap-1 rounded-xl border-2 border-[#081229] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] px-3 py-1 text-[11px] font-black text-white shadow-[0_3px_0_#081229] hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>إضافة رفيق بوت (Bot Mate)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[0, 1, 2, 3].map((slotIdx) => {
                const m = squad.members.find((it) => it.slotIndex === slotIdx);
                if (!m) {
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={onAddBotMate}
                      className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#38bdf8]/70 bg-[#0b1c45]/80 text-[#80e5ff] hover:bg-[#122a63] cursor-pointer transition"
                    >
                      <UserPlus className="w-6 h-6" />
                      <span className="text-[11px] font-black">إضافة رفيق</span>
                    </button>
                  );
                }
                const skinHex = `#${(SKINS[m.sk]?.c ?? 0x3b82f6).toString(16).padStart(6, '0')}`;
                const isSelf = m.uid === selfUid;
                return (
                  <div
                    key={m.uid}
                    className={`relative flex h-28 flex-col items-center justify-between rounded-2xl border-2 p-2.5 ${
                      m.ready ? 'border-[#4ade80] bg-[#102b5e]' : 'border-[#081229] bg-[#0e224d]'
                    }`}
                  >
                    {m.isHost && (
                      <Crown className="absolute right-2 top-2 w-4 h-4 text-[#ffd54f]" />
                    )}
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => onKickMember(m.uid)}
                        aria-label={`إزالة ${m.displayName}`}
                        className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-[#ef4444]/90 text-white hover:brightness-110 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white shadow-md text-xs font-black"
                      style={{ backgroundColor: skinHex }}
                    >
                      {m.isBot ? <Bot className="w-5 h-5 text-white" /> : m.displayName.slice(0, 1)}
                    </div>
                    <div className="w-full text-center">
                      <p className="text-xs font-black text-white truncate">{m.displayName}</p>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold ${
                          m.ready ? 'text-[#4ade80]' : 'text-[#ffd54f]'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        {m.ready ? 'جاهز' : 'غير جاهز'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onToggleReady}
                className={`rounded-xl border-2 border-[#081229] px-4 py-1.5 text-xs font-black shadow-[0_3px_0_#081229] cursor-pointer ${
                  selfMember?.ready
                    ? 'bg-[#26c94f] text-[#052411]'
                    : 'bg-[#ffd54f] text-[#221400]'
                }`}
              >
                {selfMember?.ready ? 'حالتي: جاهز للعب ✓' : 'تفعيل حالة جاهز'}
              </button>
              {squad.members.length > 1 && (
                <button
                  type="button"
                  onClick={onLeaveSquad}
                  className="flex items-center gap-1 rounded-xl border-2 border-[#081229] bg-[#991b1b] px-3 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#081229] hover:bg-[#b91c1c] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>مغادرة / إعادة تعيين</span>
                </button>
              )}
            </div>
          </section>

          {/* Search & Friends */}
          <section className="space-y-2 border-t border-white/10 pt-3">
            <h3 className="text-sm font-black text-[#80e5ff]">البحث وإضافة أصدقاء</h3>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#80e5ff]" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearch();
                  }}
                  placeholder="ابحث بالاسم أو معرّف اللاعب..."
                  className="w-full rounded-xl border-2 border-[#081229] bg-[#071533] pr-9 pl-3 py-2 text-xs sm:text-sm font-bold text-white placeholder:text-white/45 focus:border-[#38bdf8] focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={searching}
                onClick={handleSearch}
                className="rounded-xl border-2 border-[#081229] bg-[#ffd54f] px-4 py-2 text-xs font-black text-[#221400] shadow-[0_3px_0_#081229] hover:brightness-105 cursor-pointer disabled:opacity-60"
              >
                {searching ? 'جارٍ...' : 'بحث'}
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="space-y-1.5 rounded-2xl border border-[#38bdf8]/40 bg-[#08193d] p-2.5">
                <p className="text-[11px] font-black text-[#80e5ff]">نتائج اللاعبين</p>
                {searchResults.map((p) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#0e2352] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate">{p.displayName}</p>
                      <p className="text-[10px] font-bold text-[#93c5fd]">XP: {p.xp}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAddFriend(p)}
                        className="rounded-lg bg-[#26c94f] px-2.5 py-1 text-[11px] font-black text-[#052411] cursor-pointer"
                      >
                        إضافة
                      </button>
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => onInviteFriend(p)}
                        className="rounded-lg bg-[#38bdf8] px-2.5 py-1 text-[11px] font-black text-[#061c2e] cursor-pointer disabled:opacity-50"
                      >
                        دعوة
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Saved Friends List */}
            {friends.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {friends.map((f) => (
                  <div
                    key={f.uid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#081229] bg-[#0e2352] px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                          f.status === 'online'
                            ? 'bg-[#4ade80]'
                            : f.status === 'in_match'
                              ? 'bg-[#ffd54f]'
                              : 'bg-slate-400'
                        }`}
                      />
                      <span className="text-xs font-black text-white truncate">{f.displayName}</span>
                    </div>
                    <button
                      type="button"
                      disabled={isFull}
                      onClick={() => onInviteFriend(f)}
                      className="rounded-lg border border-[#081229] bg-[#38bdf8] px-2.5 py-1 text-[11px] font-black text-[#061c2e] hover:brightness-110 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      دعوة
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-white/10 bg-[#08193d]/80 px-3 py-3 text-center text-xs font-bold text-[#93c5fd]">
                لا يوجد أصدقاء مضافون بعد. ابحث عن لاعبين أونلاين أو أضف رفاق بوت (Bot Mates) فوراً للردهة!
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
