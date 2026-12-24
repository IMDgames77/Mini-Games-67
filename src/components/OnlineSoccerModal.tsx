import React, { useEffect, useRef, useState } from 'react';
import { type User } from 'firebase/auth';
import { Copy, Check, Globe, Hash, Loader2, Users, X, Zap } from 'lucide-react';
import {
  createSoccerRoom,
  findAndJoinRoomByCode,
  findOrCreateQuickRoom,
  finishOrLeaveSoccerRoom,
  subscribeSoccerRoom,
  type OnlineSoccerRoom,
} from '../firebase/soccerOnline';
import { type SoccerMatchConfig } from '../game/modes/types';
import { type PlayerSaveData } from '../game/rules';
import { GoogleLogoIcon } from './GameIcons';

interface OnlineSoccerModalProps {
  open: boolean;
  user: User | null;
  authLoading: boolean;
  save: PlayerSaveData;
  onGoogleSignIn: () => void;
  onLaunchOnlineMatch: (cfg: SoccerMatchConfig) => void;
  onClose: () => void;
}

export const OnlineSoccerModal: React.FC<OnlineSoccerModalProps> = ({
  open,
  user,
  authLoading,
  save,
  onGoogleSignIn,
  onLaunchOnlineMatch,
  onClose,
}) => {
  const [busy, setBusy] = useState<'quick' | 'private' | 'join' | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [waitingRoom, setWaitingRoom] = useState<OnlineSoccerRoom | null>(null);
  const [copied, setCopied] = useState(false);

  const launchedRef = useRef(false);
  const waitingRoomRef = useRef<OnlineSoccerRoom | null>(null);
  waitingRoomRef.current = waitingRoom;

  useEffect(() => {
    if (!open) {
      setBusy(null);
      setErrorMsg(null);
      setCopied(false);
      launchedRef.current = false;
      const pending = waitingRoomRef.current;
      if (pending) {
        setWaitingRoom(null);
        void finishOrLeaveSoccerRoom(pending.roomId, true);
      }
    }
  }, [open]);

  useEffect(() => {
    if (!open || !waitingRoom) return;
    const unsub = subscribeSoccerRoom(
      waitingRoom.roomId,
      (room) => {
        if (!room) {
          setWaitingRoom(null);
          setErrorMsg('أُغلقت الغرفة.');
          return;
        }
        if (room.status === 'playing' && room.guestUid && !launchedRef.current) {
          launchedRef.current = true;
          const cfg: SoccerMatchConfig = {
            matchType: 'online',
            onlineRoomId: room.roomId,
            roomCode: room.code,
            isHost: true,
            opponentName: room.guestName || 'منافس أونلاين',
            opponentSk: room.guestSk,
            opponentHat: room.guestHat,
            arena: room.arena,
          };
          setWaitingRoom(null);
          onLaunchOnlineMatch(cfg);
        }
      },
      () => {
        setErrorMsg('انقطع الاتصال بالغرفة.');
        setWaitingRoom(null);
      }
    );
    return () => unsub();
  }, [open, waitingRoom, onLaunchOnlineMatch]);

  if (!open) return null;

  const launchAsGuest = (room: OnlineSoccerRoom) => {
    launchedRef.current = true;
    setWaitingRoom(null);
    onLaunchOnlineMatch({
      matchType: 'online',
      onlineRoomId: room.roomId,
      roomCode: room.code,
      isHost: false,
      opponentName: room.hostName || 'المضيف',
      opponentSk: room.hostSk,
      opponentHat: room.hostHat,
      arena: room.arena,
    });
  };

  const handleQuickMatch = async () => {
    setErrorMsg(null);
    setBusy('quick');
    try {
      const res = await findOrCreateQuickRoom(save);
      if (!res.isHost && res.room.status === 'playing') {
        launchAsGuest(res.room);
      } else {
        setWaitingRoom(res.room);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر بدء البحث عن مباراة.');
    } finally {
      setBusy(null);
    }
  };

  const handleCreatePrivate = async () => {
    setErrorMsg(null);
    setBusy('private');
    try {
      const room = await createSoccerRoom(save, 'private');
      setWaitingRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر إنشاء الغرفة الخاصة.');
    } finally {
      setBusy(null);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy('join');
    try {
      const room = await findAndJoinRoomByCode(codeInput, save);
      launchAsGuest(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'رمز الغرفة غير صالح أو انتهت.');
    } finally {
      setBusy(null);
    }
  };

  const handleCancelWaiting = async () => {
    const pending = waitingRoomRef.current;
    setWaitingRoom(null);
    if (pending) {
      await finishOrLeaveSoccerRoom(pending.roomId, true);
    }
  };

  const handleCopyCode = async () => {
    if (!waitingRoom) return;
    try {
      await navigator.clipboard.writeText(waitingRoom.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure in non-HTTPS environments
    }
  };

  return (
    <div
      data-gp-scope="online_soccer"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a16]/78 p-4 pointer-events-auto"
    >
      <div className="anim-pop flex flex-col w-full max-w-md rounded-3xl border-2 border-[#38bdf8]/45 bg-[#0f1a38] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/15 bg-[#15254d] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#38bdf8]" />
            <h2 className="font-display text-lg sm:text-xl font-black text-[#ffd54f]">
              كرة القدم أونلاين 1v1
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-[#ff5252]/50 bg-[#ff5252]/15 px-3 py-2 text-xs font-bold text-[#ff8a80]">
              {errorMsg}
            </div>
          )}

          {!user ? (
            <div className="rounded-2xl border border-white/15 bg-[#162449] p-5 text-center space-y-3">
              <Users className="w-9 h-9 text-[#38bdf8] mx-auto" />
              <div className="text-sm font-black text-white">سجّل دخولك للعب ضد لاعبين حقيقيين!</div>
              <p className="text-xs font-bold text-white/70">
                يتطلب اللعب الأونلاين ربط حسابك بحساب Google للمزامنة اللحظية وإنشاء الغرف.
              </p>
              <button
                type="button"
                data-gp-default="true"
                disabled={authLoading}
                onClick={onGoogleSignIn}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-black text-[#121a2e] hover:bg-[#eef4ff] cursor-pointer disabled:opacity-60"
              >
                <GoogleLogoIcon className="w-4 h-4" />
                <span>{authLoading ? 'جارٍ الاتصال...' : 'تسجيل الدخول بحساب Google'}</span>
              </button>
            </div>
          ) : waitingRoom ? (
            <div className="rounded-2xl border-2 border-[#38bdf8]/45 bg-[#132247] p-5 text-center space-y-4">
              <div className="flex items-center justify-center gap-2 text-[#4ade80]">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="font-display text-base font-black">
                  {waitingRoom.mode === 'private' ? 'بانتظار دخول صديقك...' : 'جارٍ البحث عن منافس...'}
                </span>
              </div>

              <div className="rounded-2xl border border-white/20 bg-[#0b142d] py-3 px-4 space-y-1.5">
                <div className="text-[11px] font-bold text-[#80e5ff]">رمز الغرفة للمشاركة</div>
                <div
                  dir="ltr"
                  className="font-display text-3xl font-black tracking-[0.22em] text-[#ffd54f] tabular-nums"
                >
                  {waitingRoom.code}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1 text-xs font-black text-white hover:bg-white/20 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'تم النسخ!' : 'نسخ الرمز'}</span>
                </button>
              </div>

              <button
                type="button"
                data-gp-default="true"
                onClick={() => void handleCancelWaiting()}
                className="w-full rounded-2xl border border-[#ff5252]/50 bg-[#ff5252]/20 py-2.5 text-xs font-black text-[#ff8a80] hover:bg-[#ff5252]/30 cursor-pointer"
              >
                إلغاء الانتظار
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                data-gp-default="true"
                disabled={busy !== null}
                onClick={() => void handleQuickMatch()}
                className="sg-btn-yellow flex w-full items-center justify-center gap-2.5 rounded-2xl py-3 px-4 font-display text-base font-black hover:brightness-105 cursor-pointer disabled:opacity-60"
              >
                {busy === 'quick' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Zap className="w-5 h-5" />
                )}
                <span>مباراة سريعة أونلاين</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/15 bg-[#152347] p-3.5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-[#80e5ff]">إنشاء غرفة خاصة</div>
                    <p className="text-[11px] font-bold text-white/65 mt-1">
                      احصل على رمز من 6 خانات وأرسله لصديقك للعب ضدك.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleCreatePrivate()}
                    className="sg-btn-blue flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-black text-white cursor-pointer disabled:opacity-60"
                  >
                    {busy === 'private' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
                    <span>إنشاء غرفة</span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => void handleJoinByCode(e)}
                  className="rounded-2xl border border-white/15 bg-[#152347] p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="text-xs font-black text-[#4ade80]">انضمام برمز</div>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={8}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                      placeholder="ABC123"
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#0b132b] px-3 py-1.5 text-center font-display text-sm font-black tracking-widest text-[#ffd54f] uppercase focus:border-[#4ade80] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy !== null || codeInput.trim().length < 4}
                    className="sg-btn-green flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {busy === 'join' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hash className="w-4 h-4" />}
                    <span>انضمام الآن</span>
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
