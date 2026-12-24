import React, { useMemo, useState } from 'react';
import { ChevronDown, ShieldAlert, UserPlus, Users, X } from 'lucide-react';
import {
  QUICK_REPLY_OPTIONS,
  type FriendRequestRecord,
} from '../firebase/social';
import { type SquadInviteRecord } from '../firebase/squad';
import { getRankMetaForLevel } from '../game/profile';
import { getSkinAvatar } from '../game/thumbnails';

interface InviteToastProps {
  friendRequest: FriendRequestRecord | null;
  squadInvite: SquadInviteRecord | null;
  inviteModeLabel?: string;
  onRespondFriendRequest: (req: FriendRequestRecord, accept: boolean, muteFuture: boolean) => void;
  onRespondSquadInvite: (
    invite: SquadInviteRecord,
    accept: boolean,
    opts?: { block5Min?: boolean; quickReply?: string }
  ) => void;
  onDismissFriendRequest: (muteFuture: boolean) => void;
  onDismissSquadInvite: (block5Min: boolean) => void;
}

const AvatarBox: React.FC<{ sk: number; name: string }> = ({ sk, name }) => {
  const src = useMemo(() => {
    try {
      return getSkinAvatar(sk);
    } catch {
      return null;
    }
  }, [sk]);

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="h-12 w-12 rounded-xl border-2 border-[#ffd54f]/70 bg-[#121f3d] object-cover shrink-0 shadow-inner"
      />
    );
  }
  return (
    <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#ffd54f]/70 bg-gradient-to-br from-[#3b82f6] to-[#1e3a8a] text-lg font-black text-white shrink-0">
      {name.slice(0, 1)}
    </div>
  );
};

export const InviteToast: React.FC<InviteToastProps> = ({
  friendRequest,
  squadInvite,
  inviteModeLabel = 'سوبر سوكر / كلاش سكواد',
  onRespondFriendRequest,
  onRespondSquadInvite,
  onDismissFriendRequest,
  onDismissSquadInvite,
}) => {
  const [muteFriendReq, setMuteFriendReq] = useState(false);
  const [block5Min, setBlock5Min] = useState(false);
  const [quickReplyOpen, setQuickReplyOpen] = useState(false);
  const [selectedReply, setSelectedReply] = useState(QUICK_REPLY_OPTIONS[0]);

  if (!friendRequest && !squadInvite) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-3 w-[320px] max-w-[calc(100vw-2rem)] pointer-events-none">
      {/* Glowing Purple/Gold Friend Request Popup (matches ref 1) */}
      {friendRequest && (
        <div
          data-testid="friend-request-toast"
          className="anim-pop pointer-events-auto rounded-2xl p-[2px] bg-gradient-to-r from-[#a855f7] via-[#f472b6] to-[#fbbf24] shadow-[0_0_24px_rgba(168,85,247,0.45),0_12px_32px_rgba(0,0,0,0.65)]"
        >
          <div className="rounded-[14px] bg-[#0c1020]/96 overflow-hidden">
            {/* Light top ribbon */}
            <div className="flex items-center justify-between bg-gradient-to-r from-[#e2e8f0] to-[#f8fafc] px-3 py-1.5 text-[#0f172a]">
              <div className="flex items-center gap-1.5 text-xs font-black">
                <UserPlus className="w-3.5 h-3.5 text-[#7e22ce]" />
                <span>طلب صداقة</span>
                <span className="rounded bg-[#0f172a] px-1.5 py-0.5 text-[9px] text-[#fde047]">
                  UID
                </span>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => onDismissFriendRequest(muteFriendReq)}
                className="text-[#0f172a]/70 hover:text-[#dc2626] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <AvatarBox sk={friendRequest.fromSk} name={friendRequest.fromName} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-black text-[#fde68a]">
                      {friendRequest.fromName}
                    </span>
                    <span className="text-xs" title="الرتبة">
                      {getRankMetaForLevel(friendRequest.fromLevel).badgeIcon}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white/85">طلب أن يكون صديقك</p>
                  <p className="text-[10px] font-bold text-white/45 tabular-nums" dir="ltr">
                    UID: {friendRequest.fromNumericUid}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onRespondFriendRequest(friendRequest, true, muteFriendReq)}
                  className="rounded-lg border border-[#fde047] bg-gradient-to-b from-[#fbbf24] to-[#d97706] py-1.5 text-xs font-black text-[#1c1000] shadow-[0_0_12px_rgba(251,191,36,0.45)] hover:brightness-110 cursor-pointer"
                >
                  قبول
                </button>
                <button
                  type="button"
                  onClick={() => onRespondFriendRequest(friendRequest, false, muteFriendReq)}
                  className="rounded-lg border border-white/20 bg-[#e2e8f0] py-1.5 text-xs font-black text-[#0f172a] hover:bg-white cursor-pointer"
                >
                  رفض
                </button>
              </div>

              <label className="flex items-center gap-2 text-[11px] font-bold text-white/65 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={muteFriendReq}
                  onChange={(e) => setMuteFriendReq(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#fbbf24] rounded"
                />
                <span>إيقاف إشعار طلب الصداقة</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Glowing Gold Squad Invite Popup (matches ref 3) */}
      {squadInvite && (
        <div
          data-testid="squad-invite-toast"
          className="anim-pop pointer-events-auto rounded-2xl p-[2px] bg-gradient-to-r from-[#fbbf24] via-[#fef08a] to-[#f59e0b] shadow-[0_0_24px_rgba(251,191,36,0.45),0_12px_32px_rgba(0,0,0,0.65)]"
        >
          <div className="rounded-[14px] bg-[#0c1020]/96 overflow-hidden">
            {/* Light top header */}
            <div className="flex items-center justify-between bg-gradient-to-r from-[#e2e8f0] to-[#f8fafc] px-3 py-1.5 text-[#0f172a]">
              <div className="flex items-center gap-1.5 text-xs font-black">
                <Users className="w-3.5 h-3.5 text-[#b45309]" />
                <span>دعوة فريق</span>
                <span className="rounded bg-[#1e293b] px-1.5 py-0.5 text-[9px] text-white/90">
                  مؤخراً
                </span>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => onDismissSquadInvite(block5Min)}
                className="text-[#0f172a]/70 hover:text-[#dc2626] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <AvatarBox sk={1} name={squadInvite.fromName} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-black text-[#fde68a]">
                    {squadInvite.fromName}
                  </div>
                  <p className="text-[11px] font-bold text-white/80 truncate">
                    {inviteModeLabel}
                  </p>
                </div>
              </div>

              {/* Quick Reply Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickReplyOpen((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg border border-white/15 bg-[#1e293b] px-2.5 py-1.5 text-[11px] font-bold text-white/85 hover:border-[#fbbf24]/50 cursor-pointer"
                >
                  <span className="truncate">{selectedReply}</span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#fde047]" />
                </button>
                {quickReplyOpen && (
                  <div className="mt-1 rounded-lg border border-white/15 bg-[#0f172a] overflow-hidden shadow-xl">
                    {QUICK_REPLY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedReply(opt);
                          setQuickReplyOpen(false);
                        }}
                        className="block w-full px-2.5 py-1.5 text-right text-[11px] font-bold text-white/85 hover:bg-[#1e293b] hover:text-[#fde047] cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onRespondSquadInvite(squadInvite, true, { block5Min })}
                  className="rounded-lg border border-[#fde047] bg-gradient-to-b from-[#fbbf24] to-[#d97706] py-1.5 text-xs font-black text-[#1c1000] shadow-[0_0_12px_rgba(251,191,36,0.45)] hover:brightness-110 cursor-pointer"
                >
                  قبول
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRespondSquadInvite(squadInvite, false, {
                      block5Min,
                      quickReply: selectedReply,
                    })
                  }
                  className="rounded-lg border border-white/20 bg-[#e2e8f0] py-1.5 text-xs font-black text-[#0f172a] hover:bg-white cursor-pointer"
                >
                  رفض
                </button>
              </div>

              <label className="flex items-center gap-2 text-[11px] font-bold text-white/65 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={block5Min}
                  onChange={(e) => setBlock5Min(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#fbbf24] rounded"
                />
                <ShieldAlert className="w-3 h-3 text-[#fbbf24]" />
                <span>حظر الدعوة لمدة 5 دقائق</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
