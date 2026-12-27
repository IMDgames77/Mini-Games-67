import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Bot,
  Check,
  ChevronDown,
  Copy,
  Crown,
  Eye,
  Link2,
  LogOut,
  Search,
  Send,
  Share2,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  buildInviteShareUrl,
  formatPresenceLabelArabic,
  groupFriendsByStatus,
  type FriendRequestRecord,
  type PlayerPresenceRecord,
  type SocialPreferences,
} from '../firebase/social';
import {
  MAX_SQUAD_SIZE,
  searchPublicPlayers,
  type FriendRecord,
  type SquadInviteRecord,
  type SquadState,
} from '../firebase/squad';
import { subscribeAnyGlbHatReady } from '../game/glbHatAdapter';
import { subscribeAnyGlbSkinReady } from '../game/glbRigAdapter';
import { getRankMetaForLevel } from '../game/profile';
import { getLevelInfo } from '../game/rules';
import { getSkinAvatar, invalidateAllThumbnails } from '../game/thumbnails';
import { type InspectedPlayerTarget } from './LeaderboardModal';
import {
  generateLanRoomCode,
  LanRoomSession,
  normalizeLanRoomCode,
  type LanPeerInfo,
} from '../game/lanMultiplayer';

export type SocialTab = 'friends' | 'add' | 'requests' | 'party';

interface SocialModalProps {
  open: boolean;
  initialTab?: SocialTab;
  selfUid: string;
  selfNumericUid: string;
  selfName: string;
  selfSk: number;
  isOnlineSignedIn: boolean;
  squad: SquadState;
  friends: FriendRecord[];
  blockedUids: string[];
  friendRequests: FriendRequestRecord[];
  squadInvites: SquadInviteRecord[];
  presenceMap?: Record<string, PlayerPresenceRecord>;
  socialPrefs: SocialPreferences;
  onUpdateSocialPrefs: (patch: Partial<SocialPreferences>) => void;
  onClose: () => void;
  onAddBotMate: () => void;
  onKickMember: (uid: string) => void;
  onToggleReady: () => void;
  onLeaveSquad: () => void;
  onAddFriend: (friend: FriendRecord) => void;
  onInspectPlayer?: (target: InspectedPlayerTarget) => void;
  onToggleBlockFriend: (uid: string) => void;
  onInviteFriend: (friend: FriendRecord) => void;
  onRespondFriendRequest: (req: FriendRequestRecord, accept: boolean) => void;
  onRespondSquadInvite: (invite: SquadInviteRecord, accept: boolean) => void;
  onNotify: (msg: string) => void;
}

const PlayerAvatar: React.FC<{
  sk: number;
  hat?: number;
  name: string;
  status?: 'online' | 'in_match' | 'in_squad' | 'offline' | 'blocked';
}> = ({ sk, hat = 0, name, status }) => {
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

  const dotColor =
    status === 'online'
      ? 'bg-[#4ade80]'
      : status === 'in_match'
        ? 'bg-[#38bdf8]'
        : status === 'in_squad'
          ? 'bg-[#fbbf24]'
          : status === 'blocked'
            ? 'bg-[#ef4444]'
            : 'bg-slate-400';

  return (
    <div className="relative shrink-0">
      {src ? (
        <img
          src={src}
          alt={name}
          className="h-11 w-11 rounded-lg border-2 border-white/20 bg-[#152a54] object-cover"
        />
      ) : (
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-white/20 bg-gradient-to-br from-[#0ea5e9] to-[#1e3a8a] text-base font-black text-white">
          {name.slice(0, 1)}
        </div>
      )}
      {status && (
        <span
          className={`absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-[#0b1b3a] ${dotColor}`}
        />
      )}
    </div>
  );
};

export const SocialModal: React.FC<SocialModalProps> = ({
  open,
  initialTab = 'party',
  selfUid,
  selfNumericUid,
  selfName,
  selfSk,
  isOnlineSignedIn,
  squad,
  friends,
  blockedUids,
  friendRequests,
  squadInvites,
  presenceMap,
  socialPrefs,
  onUpdateSocialPrefs,
  onClose,
  onAddBotMate,
  onKickMember,
  onToggleReady,
  onLeaveSquad,
  onAddFriend,
  onInspectPlayer,
  onToggleBlockFriend,
  onInviteFriend,
  onRespondFriendRequest,
  onRespondSquadInvite,
  onNotify,
}) => {
  const [tab, setTab] = useState<SocialTab>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<FriendRecord[]>([]);
  const [searching, setSearching] = useState(false);
  const [offlineExpanded, setOfflineExpanded] = useState(true);
  const [blockedExpanded, setBlockedExpanded] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const grouped = groupFriendsByStatus(friends, blockedUids);
  const pendingCount = friendRequests.length + squadInvites.length;
  const selfMember = squad.members.find((m) => m.uid === selfUid);
  const isSelfReady = selfMember?.ready ?? true;
  const isHost = squad.hostUid === selfUid;

  const handleSearch = async () => {
    const q = searchTerm.trim();
    if (!q) return;
    setSearching(true);
    try {
      const results = await searchPublicPlayers(q);
      const filtered = results.filter((p) => p.uid !== selfUid);
      setSearchResults(filtered);
      if (filtered.length === 0) {
        onNotify('لم يتم العثور على لاعبين مطابقين.');
      }
    } catch {
      onNotify('تعذّر البحث الآن — يمكنك اللعب مع الرفاق البوت أوفلاين.');
    } finally {
      setSearching(false);
    }
  };

  const handleCopyInviteLink = () => {
    const link = buildInviteShareUrl(selfNumericUid);
    try {
      void navigator.clipboard?.writeText(link);
    } catch {
      // Ignore clipboard failures on restricted webviews
    }
    onNotify('تم نسخ رابط الدعوة!');
  };

  const handleCopyUid = () => {
    try {
      void navigator.clipboard?.writeText(selfNumericUid);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedUid(true);
    onNotify(`تم نسخ معرّفك: ${selfNumericUid}`);
    window.setTimeout(() => setCopiedUid(false), 1500);
  };

  const handleShareNative = () => {
    const link = buildInviteShareUrl(selfNumericUid);
    const nav = navigator as Navigator & {
      share?: (data: { title: string; text: string; url: string }) => Promise<void>;
    };
    if (typeof nav.share === 'function') {
      void nav
        .share({
          title: 'ساحة الأبطال',
          text: `انضم إليّ في ساحة الأبطال! UID: ${selfNumericUid}`,
          url: link,
        })
        .catch(() => {});
    } else {
      handleCopyInviteLink();
    }
  };

  return (
    <div
      data-gp-scope="squad"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030b1c]/78 backdrop-blur-sm p-2 sm:p-4 pointer-events-auto"
    >
      <div className="anim-pop flex flex-col w-full max-w-2xl h-[88vh] max-h-[650px] rounded-2xl border-2 border-[#38bdf8]/45 bg-gradient-to-b from-[#133066] to-[#0a1a3a] shadow-[0_24px_60px_rgba(0,0,0,0.68)] overflow-hidden">
        {/* Fortnite-Style Header */}
        <div className="flex items-center justify-between bg-[#091836] px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar sk={selfSk} name={selfName} status={isOnlineSignedIn ? 'online' : 'offline'} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#ffd54f] shrink-0" />
                <span className="truncate font-display text-base sm:text-lg font-black text-white">
                  {selfName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="flex items-center gap-1 text-[#93c5fd]">
                  <Users className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>{squad.members.length}/{MAX_SQUAD_SIZE} في الفريق</span>
                </span>
                <span className="text-white/25">|</span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="flex items-center gap-1 text-white/65 hover:text-[#fde047] cursor-pointer tabular-nums"
                  dir="ltr"
                >
                  <span>UID: {selfNumericUid}</span>
                  {copiedUid ? <Check className="w-3 h-3 text-[#4ade80]" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-[#ef4444] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Clean Tabs (matches Fortnite Social + Free Fire Requests) */}
        <div className="grid grid-cols-4 bg-[#0d224a] border-b border-white/15">
          {(
            [
              { id: 'party', label: `الفريق (${squad.members.length}/${MAX_SQUAD_SIZE})`, icon: <Users className="w-4 h-4" /> },
              { id: 'friends', label: `الأصدقاء (${grouped.online.length + grouped.inMatch.length})`, icon: <Users className="w-4 h-4" /> },
              { id: 'add', label: 'إضافة صديق', icon: <UserPlus className="w-4 h-4" /> },
              {
                id: 'requests',
                label: pendingCount > 0 ? `الطلبات (${pendingCount})` : 'الطلبات',
                icon: <Send className="w-4 h-4" />,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 py-2.5 px-1 text-[11px] sm:text-xs font-black transition-all cursor-pointer border-b-[3px] ${
                  active
                    ? 'bg-[#22b8f5] text-[#05182e] border-[#fde047]'
                    : 'text-white/75 border-transparent hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="arena-scroll flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
          {/* TAB 1: PARTY UP */}
          {tab === 'party' && (
            <>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b1b3a]/90 px-3 py-2">
                <div className="flex items-center gap-2 text-xs font-black">
                  <span className={`h-2.5 w-2.5 rounded-full ${isOnlineSignedIn ? 'bg-emerald-400' : 'bg-slate-400'}`} />
                  <span className="text-white/90">
                    {isOnlineSignedIn ? 'الفريق متصل عبر السحابة' : 'وضع الفريق المحلي (غير متصل)'}
                  </span>
                </div>
                <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#93c5fd] tabular-nums">
                  {squad.members.length}/{MAX_SQUAD_SIZE}
                </span>
              </div>

              {/* Offline Local LAN Room (Wi-Fi / Same-Device Tabs) */}
              <LanPartyPanel
                selfUid={selfUid}
                selfName={selfName}
                selfSk={selfSk}
                onNotify={onNotify}
              />

              {/* 4 Squad Slots */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {Array.from({ length: MAX_SQUAD_SIZE }).map((_, slotIdx) => {
                  const member = squad.members[slotIdx];
                  if (!member) {
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={onAddBotMate}
                        className="flex flex-col items-center justify-center gap-1.5 min-h-[126px] rounded-xl border-2 border-dashed border-[#38bdf8]/45 bg-[#091836]/75 p-2 text-[#7dd3fc] hover:bg-[#10295a] hover:border-[#fde047] transition-all cursor-pointer"
                      >
                        <UserPlus className="w-6 h-6" />
                        <span className="text-xs font-black">إضافة بوت</span>
                        <span className="text-[10px] text-white/50">خانة {slotIdx + 1}</span>
                      </button>
                    );
                  }
                  return (
                    <div
                      key={member.uid}
                      className={`relative flex flex-col items-center justify-between min-h-[126px] rounded-xl border-2 p-2.5 ${
                        member.ready
                          ? 'border-[#4ade80]/70 bg-[#102a52]'
                          : 'border-white/15 bg-[#0c1d3d]'
                      }`}
                    >
                      {member.isHost && (
                        <span className="absolute top-1.5 right-1.5 rounded bg-[#fbbf24] px-1.5 py-0.5 text-[9px] font-black text-[#1f1200]">
                          قائد
                        </span>
                      )}
                      {member.uid !== selfUid && isHost && (
                        <button
                          type="button"
                          onClick={() => onKickMember(member.uid)}
                          aria-label={`إزالة ${member.displayName}`}
                          className="absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#ef4444]/85 text-white hover:bg-[#dc2626] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                      <PlayerAvatar
                        sk={member.sk}
                        hat={member.hat}
                        name={member.displayName}
                        status={member.ready ? 'online' : 'offline'}
                      />
                      <span className="mt-1.5 max-w-full truncate text-xs font-black text-white">
                        {member.displayName}
                      </span>
                      <div className="mt-1 flex items-center gap-1">
                        <span
                          className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                            member.ready
                              ? 'bg-[#4ade80]/20 text-[#86efac]'
                              : 'bg-white/10 text-white/60'
                          }`}
                        >
                          {member.isBot && <Bot className="w-3 h-3" />}
                          {member.ready ? 'جاهز' : 'انتظار'}
                        </span>
                        {onInspectPlayer && !member.isBot && member.uid !== selfUid && (
                          <button
                            type="button"
                            onClick={() =>
                              onInspectPlayer({
                                uid: member.uid,
                                displayName: member.displayName,
                                sk: member.sk,
                                hat: member.hat,
                                xp: 0,
                              })
                            }
                            aria-label={`عرض ملف ${member.displayName}`}
                            className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-amber-400/30 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Squad Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleReady}
                    className={`rounded-xl px-4 py-2 text-xs font-black shadow cursor-pointer ${
                      isSelfReady
                        ? 'bg-[#4ade80] text-[#052411]'
                        : 'bg-[#1e3a8a] text-white border border-white/20'
                    }`}
                  >
                    {isSelfReady ? 'أنا جاهز' : 'استعداد'}
                  </button>
                  {squad.members.length < MAX_SQUAD_SIZE && (
                    <button
                      type="button"
                      onClick={onAddBotMate}
                      className="flex items-center gap-1.5 rounded-xl bg-[#0284c7] px-3.5 py-2 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                    >
                      <Bot className="w-4 h-4" />
                      <span>إضافة رفيق بوت</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onLeaveSquad}
                  className="flex items-center gap-1.5 rounded-xl border border-[#ef4444]/40 bg-[#3a1220] px-3 py-2 text-xs font-black text-[#fca5a5] hover:bg-[#4e182b] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isHost ? 'إعادة ضبط الفريق' : 'مغادرة'}</span>
                </button>
              </div>
              <p className="text-[11px] font-bold text-[#93c5fd]/80">
                عندما يضغط قائد الفريق «العب!» في اللوبي، يدخل أعضاء الفريق الأونلاين فوراً إلى نفس المباراة دون انتظار.
              </p>
            </>
          )}

          {/* TAB 2: GROUPED FRIENDS LIST (matches ref 2) */}
          {tab === 'friends' && (
            <div className="space-y-3">
              {/* Online + In Match */}
              <div className="space-y-1.5">
                <div className="text-xs font-black text-[#7dd3fc]">
                  {grouped.online.length + grouped.inMatch.length} متصل الآن
                </div>
                {grouped.online.length + grouped.inMatch.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#0b1b3a]/60 p-4 text-center text-xs font-bold text-white/60">
                    لا يوجد أصدقاء متصلون حالياً — يمكنك إضافة صديق أو اللعب مع بوت!
                  </div>
                ) : (
                  [...grouped.online, ...grouped.inMatch].map((f) => {
                    const lvl = getLevelInfo(f.xp).level;
                    const rank = getRankMetaForLevel(lvl);
                    const pres = presenceMap?.[f.uid];
                    const presStatus = pres?.status ?? f.status;
                    return (
                      <div
                        key={f.uid}
                        className="flex items-center justify-between gap-2.5 rounded-xl bg-gradient-to-r from-[#0ea5e9]/25 to-[#163d7a]/90 border border-[#38bdf8]/30 p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar sk={f.sk} hat={f.hat} name={f.displayName} status={presStatus} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-black text-white">{f.displayName}</span>
                              <span className="text-[10px] font-bold text-amber-200">{rank.title}</span>
                            </div>
                            <span className="text-[11px] font-bold text-[#7dd3fc]">
                              {formatPresenceLabelArabic(presStatus, pres?.mode)} · مستوى {lvl}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onInspectPlayer && (
                            <button
                              type="button"
                              aria-label="عرض الملف"
                              onClick={() =>
                                onInspectPlayer({
                                  uid: f.uid,
                                  displayName: f.displayName,
                                  sk: f.sk,
                                  hat: f.hat,
                                  xp: f.xp,
                                })
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInviteFriend(f)}
                            className="rounded-lg bg-[#fbbf24] px-3 py-1.5 text-[11px] font-black text-[#1f1200] hover:brightness-110 cursor-pointer"
                          >
                            دعوة
                          </button>
                          <button
                            type="button"
                            aria-label="حظر"
                            onClick={() => onToggleBlockFriend(f.uid)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/60 hover:bg-[#ef4444]/30 hover:text-[#fca5a5] cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Offline Collapsible Group */}
              <div>
                <button
                  type="button"
                  onClick={() => setOfflineExpanded((v) => !v)}
                  className="flex w-full items-center justify-between py-1 text-xs font-black text-white/65 hover:text-white cursor-pointer"
                >
                  <span>{grouped.offline.length} غير متصل</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${offlineExpanded ? 'rotate-180' : ''}`} />
                </button>
                {offlineExpanded && grouped.offline.length > 0 && (
                  <div className="mt-1 space-y-1.5">
                    {grouped.offline.map((f) => (
                      <div
                        key={f.uid}
                        className="flex items-center justify-between gap-2.5 rounded-xl bg-[#0c1d3d]/80 border border-white/10 p-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 opacity-75">
                          <PlayerAvatar sk={f.sk} name={f.displayName} status="offline" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-white">{f.displayName}</div>
                            <div className="text-[10px] font-bold text-white/50">غير متصل</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onInviteFriend(f)}
                          className="rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-black text-white/80 hover:bg-white/20 cursor-pointer"
                        >
                          دعوة
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Blocked Collapsible Group */}
              <div>
                <button
                  type="button"
                  onClick={() => setBlockedExpanded((v) => !v)}
                  className="flex w-full items-center justify-between py-1 text-xs font-black text-white/55 hover:text-white cursor-pointer"
                >
                  <span>{grouped.blocked.length} محظور</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${blockedExpanded ? 'rotate-180' : ''}`} />
                </button>
                {blockedExpanded && grouped.blocked.length > 0 && (
                  <div className="mt-1 space-y-1.5">
                    {grouped.blocked.map((f) => (
                      <div
                        key={f.uid}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#2a121f]/65 border border-[#ef4444]/30 p-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PlayerAvatar sk={f.sk} name={f.displayName} status="blocked" />
                          <span className="truncate text-xs font-black text-white/80">{f.displayName}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleBlockFriend(f.uid)}
                          className="rounded-lg bg-white/15 px-2.5 py-1 text-[10px] font-black text-white hover:bg-white/25 cursor-pointer"
                        >
                          إلغاء الحظر
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ADD FRIENDS (Search by Name/UID + Share Buttons, matches refs 4 & 5) */}
          {tab === 'add' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSearch();
                    }}
                    placeholder="ابحث بالاسم أو رقم UID..."
                    className="w-full rounded-xl border border-white/20 bg-[#08152f] pr-9 pl-3 py-2.5 text-xs font-bold text-white focus:border-[#38bdf8] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={searching}
                  onClick={() => void handleSearch()}
                  className="rounded-xl bg-[#fbbf24] px-4 py-2.5 text-xs font-black text-[#1f1200] hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {searching ? 'جارٍ...' : 'بحث'}
                </button>
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-[#7dd3fc]">نتائج البحث</div>
                  {searchResults.map((p) => {
                    const lvl = getLevelInfo(p.xp).level;
                    const rank = getRankMetaForLevel(lvl);
                    const already = friends.some((f) => f.uid === p.uid);
                    const pres = presenceMap?.[p.uid];
                    return (
                      <div
                        key={p.uid}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#102652] p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            sk={p.sk}
                            hat={p.hat}
                            name={p.displayName}
                            status={pres?.status ?? p.status}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-black text-white">{p.displayName}</span>
                            </div>
                            <span className="text-[11px] font-bold text-white/65">
                              مستوى {lvl} · {rank.title}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onInspectPlayer && (
                            <button
                              type="button"
                              aria-label="عرض الملف"
                              onClick={() =>
                                onInspectPlayer({
                                  uid: p.uid,
                                  displayName: p.displayName,
                                  sk: p.sk,
                                  hat: p.hat,
                                  xp: p.xp,
                                })
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={already}
                            onClick={() => onAddFriend(p)}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-black cursor-pointer shrink-0 ${
                              already
                                ? 'bg-[#4ade80]/20 text-[#86efac] cursor-default'
                                : 'bg-[#22b8f5] text-[#05182e] hover:brightness-110'
                            }`}
                          >
                            {already ? 'صديق' : 'إرسال طلب'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Share Invite Link Bar (matches ref 4 bottom buttons) */}
              <div className="rounded-xl border border-white/15 bg-[#0b1b3a] p-3.5 space-y-2.5">
                <div className="text-xs font-black text-white">دعوة الأصدقاء عبر رابط سريع</div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] py-2 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                    <span>نسخ الرابط</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16a34a] py-2 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>نسخ UID</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareNative}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#f59e0b] py-2 text-xs font-black text-[#1f1200] hover:brightness-110 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>مشاركة</span>
                  </button>
                </div>
                {!isOnlineSignedIn && (
                  <p className="text-[11px] font-bold text-[#fde047]/85">
                    سجّل الدخول بحساب Google لإرسال واستقبال طلبات الصداقة الحقيقية أونلاين.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PENDING REQUESTS */}
          {tab === 'requests' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0b1b3a] px-3 py-2 text-xs font-bold text-white/80">
                <span>إيقاف إشعارات طلبات الصداقة</span>
                <input
                  type="checkbox"
                  checked={socialPrefs.muteFriendRequests}
                  onChange={(e) => onUpdateSocialPrefs({ muteFriendRequests: e.target.checked })}
                  className="h-4 w-4 accent-[#fbbf24] cursor-pointer"
                />
              </div>

              {pendingCount === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0b1b3a]/60 p-6 text-center text-xs font-bold text-white/60">
                  لا توجد طلبات صداقة أو دعوات فريق معلقة حالياً.
                </div>
              ) : (
                <>
                  {squadInvites.map((inv) => (
                    <div
                      key={inv.inviteId}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-[#fbbf24]/50 bg-[#1a223d] p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar sk={1} name={inv.fromName} status="online" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-[#fde68a]">{inv.fromName}</div>
                          <div className="text-[11px] font-bold text-white/70">دعوة للانضمام إلى فريقه</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRespondSquadInvite(inv, true)}
                          className="rounded-lg bg-[#fbbf24] px-3 py-1.5 text-xs font-black text-[#1f1200] cursor-pointer"
                        >
                          قبول
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondSquadInvite(inv, false)}
                          className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-black text-white cursor-pointer"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  ))}
                  {friendRequests.map((req) => (
                    <div
                      key={req.requestId}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-[#a855f7]/50 bg-[#1b1636] p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar sk={req.fromSk} name={req.fromName} status="online" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-white">{req.fromName}</div>
                          <div className="text-[11px] font-bold text-[#d8b4fe]">طلب صداقة جديد</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRespondFriendRequest(req, true)}
                          className="rounded-lg bg-[#a855f7] px-3 py-1.5 text-xs font-black text-white cursor-pointer"
                        >
                          قبول
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondFriendRequest(req, false)}
                          className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-black text-white cursor-pointer"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function LanPartyPanel({
  selfUid,
  selfName,
  selfSk,
  onNotify,
}: {
  selfUid: string;
  selfName: string;
  selfSk: number;
  onNotify: (msg: string) => void;
}) {
  const [session, setSession] = useState<LanRoomSession | null>(null);
  const [peers, setPeers] = useState<LanPeerInfo[]>([]);
  const [codeInput, setCodeInput] = useState('');

  React.useEffect(() => {
    return () => {
      session?.dispose();
    };
  }, [session]);

  const startRoom = (code: string, isHost: boolean) => {
    session?.dispose();
    const next = new LanRoomSession(
      {
        roomCode: code,
        peerId: selfUid,
        displayName: selfName,
        sk: selfSk,
        hat: 0,
        isHost,
      },
      {
        onPeersChange: (list) => setPeers(list),
        onStartMatch: (mode) => onNotify(`بدأت مباراة LAN في طور ${mode}`),
      }
    );
    setSession(next);
    setPeers(next.getPeers());
    onNotify(isHost ? `تم إنشاء غرفة LAN: ${next.roomCode}` : `انضممت إلى غرفة LAN: ${next.roomCode}`);
  };

  const handleJoin = () => {
    const clean = normalizeLanRoomCode(codeInput);
    if (!clean) {
      onNotify('أدخل رمز الغرفة الذي أنشأه مضيف الشبكة المحلية.');
      return;
    }
    startRoom(clean, false);
  };

  const handleLeave = () => {
    session?.dispose();
    setSession(null);
    setPeers([]);
    onNotify('تم الخروج من غرفة LAN');
  };

  return (
    <div className="rounded-xl border border-cyan-400/30 bg-[#081933]/90 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-cyan-200">
          <Wifi className="w-4 h-4 text-cyan-300" />
          <span>غرفة شبكة محلية (نفس المتصفح أو Wi-Fi)</span>
        </div>
        {session ? (
          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              className="rounded-md bg-cyan-500/20 border border-cyan-300/40 px-2 py-0.5 text-[11px] font-black text-cyan-100 tabular-nums"
            >
              {session.roomCode}
            </span>
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-md bg-rose-500/25 px-2 py-0.5 text-[10px] font-black text-rose-200 cursor-pointer"
            >
              مغادرة
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              dir="ltr"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="رمز الغرفة"
              className="w-24 h-7 rounded-md border border-white/15 bg-black/40 px-2 text-[11px] font-bold text-white uppercase placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={handleJoin}
              className="h-7 rounded-md bg-white/15 px-2.5 text-[11px] font-black text-white hover:bg-white/25 cursor-pointer"
            >
              انضمام
            </button>
            <button
              type="button"
              onClick={() => startRoom(generateLanRoomCode(), true)}
              className="h-7 rounded-md bg-cyan-500 px-2.5 text-[11px] font-black text-[#031326] hover:bg-cyan-400 cursor-pointer"
            >
              إنشاء غرفة
            </button>
          </div>
        )}
      </div>

      {session && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-200">
          <span className="text-slate-400">المتصلون ({peers.length}):</span>
          {peers.map((p) => (
            <span
              key={p.peerId}
              className="rounded bg-white/10 px-2 py-0.5 text-cyan-100"
            >
              {p.displayName} {p.isHost ? '(مضيف)' : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

