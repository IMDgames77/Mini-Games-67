import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { DevRoomOverlay } from './components/DevRoomOverlay';
import { DevUnlockModal } from './components/DevUnlockModal';
import { EmotesModal } from './components/EmotesModal';
import { EmoteWheel } from './components/EmoteWheel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { InviteToast } from './components/InviteToast';
import { Zap } from 'lucide-react';
import { LeaderboardModal, type InspectedPlayerTarget } from './components/LeaderboardModal';
import { LoadingOverlay } from './components/LoadingOverlay';
import { LobbyOverlay, type PlayableMode } from './components/LobbyOverlay';
import { MissionsModal } from './components/MissionsModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlineSoccerModal } from './components/OnlineSoccerModal';
import { PauseModal } from './components/PauseModal';
import { PlayerCardModal } from './components/PlayerCardModal';
import { ResultModal } from './components/ResultModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { SocialModal } from './components/SocialModal';
import { TopBar } from './components/TopBar';
import { TouchControls } from './components/TouchControls';
import { VaultModal, type ShowcaseControlDelta } from './components/VaultModal';
import {
  isDevRoomBuildEnabled,
  isDevRoomUnlocked,
} from './game/contentManifest';
import { installDevConsoleCapture, pushDevLog } from './game/devLog';
import { hydrateCustomGlbSkins } from './game/customSkinsStore';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useFullscreen } from './hooks/useFullscreen';
import { useGamepadUI } from './hooks/useGamepadUI';
import { auth } from './firebase/config';
import { subscribeCloudCatalogOverrides } from './firebase/catalogCloud';
import {
  fetchOwnModerationStatus,
  formatBanRemainingArabic,
  isBanCurrentlyActive,
  type ModerationRecord,
} from './firebase/moderation';
import {
  completePendingAuthRedirect,
  flushPendingCloudSave,
  hasPendingCloudSync,
  loadLocalSave,
  loadOrCreateCloudProfile,
  markCloudSyncPending,
  persistLocalSave,
  saveCloudProfile,
  signInWithGoogle,
  signOutUser,
} from './firebase/storage';
import {
  addBotMate,
  broadcastSquadEmote,
  broadcastSquadLaunch,
  buildSquadDisplayList,
  createInitialSquad,
  leaveOnlineSquad,
  loadLocalFriends,
  loadLocalSquad,
  removeSquadMember,
  respondToSquadInvite,
  saveLocalFriends,
  saveLocalSquad,
  sendSquadInvite,
  subscribeToSquad,
  subscribeToSquadInvites,
  syncOnlineSquadDocument,
  toggleMemberReady,
  type FriendRecord,
  type SquadInviteRecord,
  type SquadState,
} from './firebase/squad';
import { createSoccerRoom, fetchSoccerRoomById, joinSoccerRoomById } from './firebase/soccerOnline';
import {
  isSenderInviteMuted,
  loadBlockedUids,
  loadLocalFriendRequests,
  loadSocialPrefs,
  muteSenderInvitesFor5Min,
  respondToFriendRequestCloud,
  saveBlockedUids,
  saveLocalFriendRequests,
  saveSocialPrefs,
  sendFriendRequestCloud,
  setMyPresence,
  shouldPlaySquadEmote,
  subscribeToAcceptedOutgoingFriendRequests,
  subscribeToIncomingFriendRequests,
  subscribeToPresenceMap,
  type FriendRequestRecord,
  type PlayerPresenceRecord,
  type SocialPreferences,
} from './firebase/social';
import {
  getOrCreatePlayerNumericUid,
  loadAdvancedGraphics,
  saveAdvancedGraphics,
  type AdvancedGraphicsConfig,
} from './game/profile';
import {
  applyNativeImmersiveLandscape,
  exitNativeApp,
  getNativeNetworkConnected,
  isCapacitorNative,
  registerNativeShellListeners,
} from './native/capacitorBridge';
import { sfx } from './game/audio';
import { BeanArenaEngine } from './game/engine';
import { getConnectedGamepadsList } from './game/gamepad';
import {
  type DevRoomApi,
  type FloatingDamagePop,
  type HudSnapshot,
  type MatchResultPayload,
  type SoccerMatchConfig,
} from './game/modes/types';
import {
  applyDailyInit,
  applyMatchReward,
  claimAchievement,
  claimAllRewards,
  claimDailyChallenge,
  clamp,
  convertGemsToCoins,
  countClaimableRewards,
  EMOTES,
  equipShopItem,
  HATS,
  KARTS,
  MISSION_POOL,
  PLAYABLE_MODES,
  purchaseShopItem,
  recordChallengeEventWithDiff,
  replaceDailyChallenge,
  sanitizeSaveData,
  shouldFlushPendingCloudSync,
  SKINS,
  TRAILS,
  WEAPON_SKINS,
  type GameMode,
  type PlayerSaveData,
  type ShopCategory,
  type SoccerMatchType,
} from './game/rules';
import { CoinIcon } from './components/GameIcons';

type ActiveModal =
  | null
  | 'shop'
  | 'closet'
  | 'missions'
  | 'leaderboard'
  | 'settings'
  | 'profile'
  | 'online_soccer'
  | 'mode_select'
  | 'squad'
  | 'emotes';

function BeanArenaApp() {
  const [save, setSave] = useState<PlayerSaveData>(() => {
    const initial = applyDailyInit(loadLocalSave());
    persistLocalSave(initial.data);
    return initial.data;
  });
  const saveRef = useRef<PlayerSaveData>(save);
  saveRef.current = save;

  const [mode, setMode] = useState<GameMode>('LOBBY');
  const modeRef = useRef<GameMode>('LOBBY');
  modeRef.current = mode;

  const [selectedMode, setSelectedMode] = useState<PlayableMode>('HEADBALL');
  const selectedModeRef = useRef<PlayableMode>('HEADBALL');
  selectedModeRef.current = selectedMode;

  const [soccerMatchType, setSoccerMatchType] = useState<SoccerMatchType>('solo');
  const soccerMatchTypeRef = useRef<SoccerMatchType>('solo');
  soccerMatchTypeRef.current = soccerMatchType;

  const [connectedPadCount, setConnectedPadCount] = useState<number>(() =>
    getConnectedGamepadsList(typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null).length
  );
  const prevPadCountRef = useRef<number>(connectedPadCount);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [activeBan, setActiveBan] = useState<ModerationRecord | null>(null);
  const activeModalRef = useRef<ActiveModal>(null);
  activeModalRef.current = activeModal;

  const [vaultCat, setVaultCat] = useState<ShopCategory>('sk');
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const emoteWheelOpenRef = useRef(false);
  emoteWheelOpenRef.current = emoteWheelOpen;
  const [activeLobbyEmoteIdx, setActiveLobbyEmoteIdx] = useState<number | null>(null);
  const [devRoomApi, setDevRoomApi] = useState<DevRoomApi | null>(null);
  const [devUnlockOpen, setDevUnlockOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(null);
  const hudRef = useRef<HudSnapshot>(null);
  hudRef.current = hud;
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [questToast, setQuestToast] = useState<{
    slotIdx: number;
    title: string;
    reward: number;
  } | null>(null);
  const [floatingPops, setFloatingPops] = useState<FloatingDamagePop[]>([]);
  const [shaking, setShaking] = useState(false);

  const [matchResult, setMatchResult] = useState<
    (MatchResultPayload & { xpEarned: number; leveledUp: boolean; levelUpGems: number }) | null
  >(null);
  const matchResultRef = useRef(matchResult);
  matchResultRef.current = matchResult;

  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const [authLoading, setAuthLoading] = useState(false);

  const [squad, setSquad] = useState<SquadState>(() =>
    loadLocalSquad({
      uid: 'local_player',
      displayName: saveRef.current.displayName,
      sk: saveRef.current.sk,
      hat: saveRef.current.hat,
    })
  );
  const squadRef = useRef<SquadState>(squad);
  squadRef.current = squad;

  const [friends, setFriends] = useState<FriendRecord[]>(() => loadLocalFriends());
  const [blockedUids, setBlockedUids] = useState<string[]>(() => loadBlockedUids());
  const [friendRequests, setFriendRequests] = useState<FriendRequestRecord[]>(() =>
    loadLocalFriendRequests()
  );
  const [presenceMap, setPresenceMap] = useState<Record<string, PlayerPresenceRecord>>({});
  const [inspectedPlayer, setInspectedPlayer] = useState<InspectedPlayerTarget | null>(null);
  const [socialPrefs, setSocialPrefs] = useState<SocialPreferences>(() => loadSocialPrefs());
  const [dismissedInviteIds, setDismissedInviteIds] = useState<string[]>([]);
  const [advancedGraphics, setAdvancedGraphics] = useState<AdvancedGraphicsConfig>(() =>
    loadAdvancedGraphics()
  );
  const [squadInvites, setSquadInvites] = useState<SquadInviteRecord[]>([]);
  const lastSeenEmoteKeyRef = useRef<string | null>(null);
  const lastSeenLaunchIdRef = useRef<string | null>(null);
  const squadCosmeticSyncTimerRef = useRef<number | null>(null);
  const [portraitHintDismissed, setPortraitHintDismissed] = useState(false);
  const [isMobilePortrait, setIsMobilePortrait] = useState(false);
  const [loadingState, setLoadingState] = useState<{
    visible: boolean;
    targetMode: GameMode;
    progress: number;
    stageLabel: string;
    isBoot?: boolean;
  }>(() => {
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    const paramMode = params.get('mode');
    const bootMode: GameMode =
      params.get('autostart') === '1' &&
      (paramMode === 'HEADBALL' || paramMode === 'LONEWOLF' || paramMode === 'RACING')
        ? paramMode
        : params.get('autostart') === '1'
          ? 'HEADBALL'
          : 'LOBBY';
    return {
      visible: true,
      targetMode: bootMode,
      progress: 6,
      stageLabel: 'تهيئة محرك اللعبة...',
      isBoot: true,
    };
  });
  const loadingVisibleRef = useRef(true);
  loadingVisibleRef.current = loadingState.visible;
  const [sceneReadyMode, setSceneReadyMode] = useState<GameMode | null>(null);
  const switchSeqRef = useRef(0);
  const { isFullscreen, isStandalone, canToggleFullscreen, enterFullscreen, toggleFullscreen } = useFullscreen();
  const { appVersion, updateAvailable, checking: checkingUpdate, checkForUpdates, applyUpdate } = useAppUpdate();

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;
  const lastRootBackRef = useRef<number>(0);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const bigMapRef = useRef<HTMLCanvasElement | null>(null);
  const [bigMapOpen, setBigMapOpen] = useState(false);
  const bigMapOpenRef = useRef(false);
  bigMapOpenRef.current = bigMapOpen;
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const forceTouch = new URLSearchParams(window.location.search).get('touch') === '1';
    return (
      forceTouch ||
      (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
      (navigator.maxTouchPoints ?? 0) > 0
    );
  });
  const engineRef = useRef<BeanArenaEngine | null>(null);
  const cloudDebounceRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const questToastTimerRef = useRef<number | null>(null);

  const showBanner = useCallback((text: string) => {
    setBannerMsg(text);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setBannerMsg(null);
    }, 2200);
  }, []);

  const showQuestToast = useCallback((slotIdx: number, title: string, reward: number) => {
    setQuestToast({ slotIdx, title, reward });
    if (questToastTimerRef.current) window.clearTimeout(questToastTimerRef.current);
    questToastTimerRef.current = window.setTimeout(() => {
      setQuestToast(null);
    }, 5800);
  }, []);

  const syncSave = useCallback(
    (
      updater: (prev: PlayerSaveData) => PlayerSaveData,
      options?: { debounceCloud?: boolean; preview?: { cat: ShopCategory; index: number } | null }
    ) => {
      const next = sanitizeSaveData(updater(saveRef.current), saveRef.current.displayName);
      saveRef.current = next;
      setSave(next);
      persistLocalSave(next);
      sfx.setEnabled(Boolean(next.snd));
      sfx.setAnthemSettings?.(next.anthemEnabled ?? true, next.anthemVolume ?? 0.85);
      engineRef.current?.notifySaveChanged(next, options?.preview);

      const currentUser = userRef.current;
      const attemptCloudWrite = async (dataToSave: PlayerSaveData) => {
        if (!currentUser) return;
        if (!isOnlineRef.current) {
          markCloudSyncPending(true);
          return;
        }
        try {
          await saveCloudProfile(currentUser.uid, dataToSave);
          markCloudSyncPending(false);
        } catch {
          markCloudSyncPending(true);
        }
      };

      if (currentUser) {
        if (cloudDebounceRef.current) window.clearTimeout(cloudDebounceRef.current);
        if (options?.debounceCloud) {
          cloudDebounceRef.current = window.setTimeout(() => {
            void attemptCloudWrite(saveRef.current);
          }, 900);
        } else {
          void attemptCloudWrite(next);
        }
      } else {
        // Track offline/guest progress so if player logs in later it syncs cleanly
        markCloudSyncPending(true);
      }
      return next;
    },
    []
  );

  // Sync document.body.dataset.state for testability & clean game lifecycle
  useEffect(() => {
    let state: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
    if (mode === 'LOBBY') {
      state = 'title';
    } else if (matchResult) {
      state = 'gameover';
    } else if (paused) {
      state = 'paused';
    } else {
      state = 'playing';
    }
    document.body.dataset.state = state;
  }, [mode, paused, matchResult]);

  // Track coarse-pointer portrait orientation & touch device state during matches
  useEffect(() => {
    const checkOrientation = () => {
      const forceTouch = new URLSearchParams(window.location.search).get('touch') === '1';
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsTouchDevice(forceTouch || coarse || (navigator.maxTouchPoints ?? 0) > 0);
      setIsMobilePortrait(coarse && window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  // Keep minimap canvas synced whenever active mode mounts/unmounts GameHud
  useEffect(() => {
    engineRef.current?.setMinimapCanvas(minimapRef.current);
    if (mode !== 'LONEWOLF') {
      setBigMapOpen(false);
    }
  }, [mode, hud?.mode]);

  // Keep expanded tactical map canvas synced whenever toggled in shooter mode
  useEffect(() => {
    engineRef.current?.setBigMapCanvas(bigMapOpen && mode === 'LONEWOLF' ? bigMapRef.current : null);
  }, [bigMapOpen, mode]);

  const handleToggleFullscreen = useCallback(async () => {
    sfx.click();
    const ok = await toggleFullscreen();
    if (!ok) {
      showBanner('تعذّر تفعيل ملء الشاشة هنا — افتح التطبيق في نافذة مستقلة');
    }
  }, [toggleFullscreen, showBanner]);

  // Track connected controller count & auto-enable Local 2P when 2 pads attach in Lobby
  useEffect(() => {
    const syncPadCount = () => {
      const count = getConnectedGamepadsList(navigator.getGamepads?.()).length;
      const prev = prevPadCountRef.current;
      prevPadCountRef.current = count;
      setConnectedPadCount(count);
      if (count >= 2 && prev < 2 && modeRef.current === 'LOBBY') {
        setSoccerMatchType((cur) => (cur === 'online' ? cur : 'local2p'));
        showBanner('تم اكتشاف يدي تحكم — وضع لاعبين جاهز!');
      } else if (count < 2 && prev >= 2 && modeRef.current === 'LOBBY') {
        setSoccerMatchType((cur) => (cur === 'local2p' ? 'solo' : cur));
      }
    };
    syncPadCount();
    window.addEventListener('gamepadconnected', syncPadCount);
    window.addEventListener('gamepaddisconnected', syncPadCount);
    return () => {
      window.removeEventListener('gamepadconnected', syncPadCount);
      window.removeEventListener('gamepaddisconnected', syncPadCount);
    };
  }, [showBanner]);

  // Launch a playable mode with automatic mobile fullscreen & async chunk loading screen
  const startMode = useCallback(
    (targetMode: PlayableMode, customSoccerCfg?: SoccerMatchConfig) => {
      const seq = ++switchSeqRef.current;
      sfx.click();
      setActiveModal(null);
      setEmoteWheelOpen(false);
      setActiveLobbyEmoteIdx(null);
      setMatchResult(null);
      setPaused(false);
      setBannerMsg(null);
      setQuestToast(null);
      setFloatingPops([]);
      setHud(null);
      setPortraitHintDismissed(false);
      setSelectedMode(targetMode);
      setSceneReadyMode(null);
      setLoadingState({
        visible: true,
        targetMode,
        progress: 8,
        stageLabel: 'تحضير موارد الطور...',
      });
      if (window.matchMedia?.('(pointer: coarse)').matches) {
        void enterFullscreen(false);
      }
      const engine = engineRef.current;
      if (!engine) {
        setMode('LOBBY');
        setSceneReadyMode('LOBBY');
        setLoadingState((prev) => ({ ...prev, visible: false }));
        return;
      }
      if (targetMode === 'HEADBALL') {
        if (customSoccerCfg) {
          engine.setSoccerMatchConfig(customSoccerCfg);
        } else {
          const fallbackType =
            soccerMatchTypeRef.current === 'online' ? 'solo' : soccerMatchTypeRef.current;
          engine.setSoccerMatchConfig({ matchType: fallbackType });
        }
      }
      void (async () => {
        try {
          const ok = await engine.switchModeAsync(targetMode, (progress, stageLabel) => {
            if (seq !== switchSeqRef.current) return;
            engine.setMinimapCanvas(minimapRef.current);
            setLoadingState({
              visible: true,
              targetMode,
              progress,
              stageLabel,
            });
          });
          if (seq !== switchSeqRef.current) return;
          if (ok) {
            setMode(targetMode);
            setSceneReadyMode(targetMode);
            engine.setMinimapCanvas(minimapRef.current);
            setLoadingState((prev) => ({ ...prev, progress: 100, visible: false }));
          }
        } catch (err) {
          console.error('Failed to launch mode:', err);
          if (seq !== switchSeqRef.current) return;
          setMode('LOBBY');
          showBanner('تعذر تحميل الطور — جارٍ العودة للوبي');
          try {
            const recovered = await engine.switchModeAsync('LOBBY');
            if (seq === switchSeqRef.current && recovered) {
              setSceneReadyMode('LOBBY');
            }
          } catch {
            // Keep lobby fallback UI active
          }
          if (seq === switchSeqRef.current) {
            setLoadingState((prev) => ({ ...prev, visible: false }));
          }
        }
      })();
    },
    [enterFullscreen, showBanner]
  );

  const handleLobbyPlay = useCallback(() => {
    sfx.click();
    setActiveModal('mode_select');
  }, []);

  const handleLaunchModeFromPicker = useCallback(
    (targetMode: PlayableMode) => {
      setSelectedMode(targetMode);
      const currentUser = userRef.current;
      const sq = squadRef.current;
      const isSquadHostOnline =
        sq.isOnline &&
        sq.hostUid === (currentUser?.uid ?? 'local_player') &&
        Boolean(currentUser?.emailVerified);
      const humanMembers = sq.members.filter((m) => !m.isBot);
      const allHumansReady = humanMembers.length >= 2 && humanMembers.every((m) => m.ready);

      // 1-click auto-launch online 1v1 soccer when squad has >=2 ready humans (no room codes!)
      if (targetMode === 'HEADBALL' && isSquadHostOnline && allHumansReady && navigator.onLine) {
        setActiveModal(null);
        showBanner('جارٍ إنشاء مباراة 1 ضد 1 للفريق...');
        void createSoccerRoom(saveRef.current, 'private')
          .then(async (room) => {
            const sent = await broadcastSquadLaunch(sq.squadId, {
              mode: 'HEADBALL',
              arena: saveRef.current.soccerArena ?? 'classic',
              matchType: 'online',
              roomId: room.roomId,
            });
            if (sent) lastSeenLaunchIdRef.current = sent.launchId;
            startMode('HEADBALL', {
              matchType: 'online',
              onlineRoomId: room.roomId,
              isHost: true,
              roomCode: room.code,
              arena: room.arena,
            });
          })
          .catch(() => {
            showBanner('تعذّر إنشاء مباراة 1 ضد 1 الآن — تم فتح نافذة الأونلاين.');
            setActiveModal('online_soccer');
          });
        return;
      }

      if (targetMode === 'HEADBALL' && soccerMatchTypeRef.current === 'online') {
        sfx.click();
        setActiveModal('online_soccer');
        return;
      }
      setActiveModal(null);
      if (isSquadHostOnline) {
        void broadcastSquadLaunch(sq.squadId, {
          mode: targetMode,
          arena: saveRef.current.soccerArena ?? 'classic',
          matchType: soccerMatchTypeRef.current === 'online' ? 'online' : 'solo',
        }).then((sent) => {
          if (sent) lastSeenLaunchIdRef.current = sent.launchId;
        });
      } else if (sq.isOnline && sq.members.some((m) => !m.isBot && m.uid !== sq.hostUid && m.uid === currentUser?.uid)) {
        void leaveOnlineSquad(sq).catch(() => {});
        const solo = createInitialSquad({
          uid: currentUser?.uid ?? 'local_player',
          displayName: saveRef.current.displayName,
          sk: saveRef.current.sk,
          hat: saveRef.current.hat,
        });
        setSquad(solo);
        saveLocalSquad(solo);
      }
      startMode(targetMode);
    },
    [startMode, showBanner]
  );

  const handleLaunchOnlineSoccer = useCallback(
    (cfg: SoccerMatchConfig) => {
      setSoccerMatchType('online');
      startMode('HEADBALL', cfg);
    },
    [startMode]
  );

  const returnToLobby = useCallback(() => {
    const seq = ++switchSeqRef.current;
    if (document.pointerLockElement) document.exitPointerLock();
    setMatchResult(null);
    setPaused(false);
    setActiveModal(null);
    setEmoteWheelOpen(false);
    setActiveLobbyEmoteIdx(null);
    sfx.stopEmoteTrack(0.08);
    setHud(null);
    setBannerMsg(null);
    setQuestToast(null);
    setFloatingPops([]);
    setSceneReadyMode(null);
    setLoadingState({
      visible: true,
      targetMode: 'LOBBY',
      progress: 12,
      stageLabel: 'جارٍ العودة للساحة الرئيسية...',
    });
    const engine = engineRef.current;
    if (!engine) {
      setMode('LOBBY');
      setSceneReadyMode('LOBBY');
      setLoadingState((prev) => ({ ...prev, visible: false }));
      return;
    }
    void (async () => {
      try {
        const ok = await engine.switchModeAsync('LOBBY', (progress, stageLabel) => {
          if (seq !== switchSeqRef.current) return;
          setLoadingState({
            visible: true,
            targetMode: 'LOBBY',
            progress,
            stageLabel,
          });
        });
        if (seq !== switchSeqRef.current) return;
        if (ok) {
          setMode('LOBBY');
          setSceneReadyMode('LOBBY');
          setLoadingState((prev) => ({ ...prev, progress: 100, visible: false }));
        }
      } catch (err) {
        console.error('Failed to return to lobby:', err);
        if (seq !== switchSeqRef.current) return;
        setMode('LOBBY');
        setSceneReadyMode('LOBBY');
        setLoadingState((prev) => ({ ...prev, visible: false }));
      }
    })();
  }, []);

  const togglePause = useCallback(() => {
    if (modeRef.current === 'LOBBY' || matchResultRef.current) return;
    const nextPaused = !pausedRef.current;
    if (nextPaused) {
      setEmoteWheelOpen(false);
      sfx.stopEmoteTrack(0.08);
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    }
    setPaused(nextPaused);
    engineRef.current?.setPaused(nextPaused);
  }, []);

  const handleChangeVaultCat = useCallback((cat: ShopCategory) => {
    setVaultCat(cat);
    engineRef.current?.setVaultOpen(true, { cat, index: saveRef.current[cat] });
  }, []);

  const handleCycleLobbyMode = useCallback((delta: -1 | 1) => {
    const idx = PLAYABLE_MODES.findIndex((m) => m.id === selectedModeRef.current);
    const next = PLAYABLE_MODES[(idx + delta + PLAYABLE_MODES.length) % PLAYABLE_MODES.length];
    if (next) {
      setSelectedMode(next.id);
      engineRef.current?.preloadMode(next.id);
    }
  }, []);

  const handleGamepadLockChange = useCallback((locked: boolean) => {
    engineRef.current?.setGamepadUiLocked(locked);
  }, []);

  const handleToggleClashShop = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.input.justPressed.toggleShop = true;
    }
  }, []);

  const handleOpenEmoteWheel = useCallback(() => {
    if (activeModalRef.current || pausedRef.current || matchResultRef.current) return;
    if (modeRef.current === 'LONEWOLF') {
      const curHud = hudRef.current;
      if (curHud?.mode === 'LONEWOLF' && (curHud.spectating || curHud.knocked || curHud.shopOpen)) {
        return;
      }
      sfx.click();
      setEmoteWheelOpen((prev) => !prev);
      return;
    }
    if (modeRef.current === 'LOBBY' || modeRef.current === 'DEVROOM') {
      sfx.click();
      setEmoteWheelOpen((prev) => !prev);
    }
  }, []);

  const handleSelectEmote = useCallback((idx: number) => {
    sfx.click();
    setEmoteWheelOpen(false);
    if (modeRef.current === 'LOBBY' || modeRef.current === 'DEVROOM') {
      setActiveLobbyEmoteIdx((prev) => {
        const next = prev === idx ? null : idx;
        engineRef.current?.playEmote(next);
        if (modeRef.current === 'LOBBY' && squadRef.current.isOnline && userRef.current?.emailVerified) {
          void broadcastSquadEmote(squadRef.current.squadId, next).catch(() => {});
        }
        return next;
      });
    } else if (modeRef.current === 'LONEWOLF' && engineRef.current) {
      engineRef.current.input.justPressed.playEmoteIdx = idx;
    }
  }, []);

  const handleStopEmote = useCallback(() => {
    sfx.click();
    setEmoteWheelOpen(false);
    if (modeRef.current === 'LOBBY' || modeRef.current === 'DEVROOM') {
      setActiveLobbyEmoteIdx(null);
      engineRef.current?.playEmote(null);
      if (modeRef.current === 'LOBBY' && squadRef.current.isOnline && userRef.current?.emailVerified) {
        void broadcastSquadEmote(squadRef.current.squadId, null).catch(() => {});
      }
    } else if (modeRef.current === 'LONEWOLF' && engineRef.current) {
      engineRef.current.input.justPressed.stopEmote = true;
    }
    sfx.stopEmoteTrack(0.12);
  }, []);

  const openDevRoom = useCallback(() => {
    if (!isDevRoomBuildEnabled()) return;
    if (!isDevRoomUnlocked()) {
      setDevUnlockOpen(true);
      return;
    }
    const seq = ++switchSeqRef.current;
    sfx.click();
    setActiveModal(null);
    setEmoteWheelOpen(false);
    setPaused(false);
    setMatchResult(null);
    setHud(null);
    setSceneReadyMode(null);
    setLoadingState({
      visible: true,
      targetMode: 'DEVROOM',
      progress: 12,
      stageLabel: 'تجهيز غرفة المطور...',
    });
    const engine = engineRef.current;
    if (!engine) return;
    void (async () => {
      try {
        const ok = await engine.switchModeAsync('DEVROOM', (progress, stageLabel) => {
          if (seq !== switchSeqRef.current) return;
          setLoadingState({ visible: true, targetMode: 'DEVROOM', progress, stageLabel });
        });
        if (seq !== switchSeqRef.current) return;
        if (ok) {
          setMode('DEVROOM');
          setSceneReadyMode('DEVROOM');
          setLoadingState((prev) => ({ ...prev, progress: 100, visible: false }));
        }
      } catch (err) {
        pushDevLog('error', 'DevRoom', err instanceof Error ? err.message : String(err));
        setLoadingState((prev) => ({ ...prev, visible: false }));
        showBanner('تعذر فتح غرفة المطور');
      }
    })();
  }, [showBanner]);

  // Global keyboard shortcut (Ctrl+Shift+D) to unlock/open Developer Room
  useEffect(() => {
    installDevConsoleCapture();
    if (!isDevRoomBuildEnabled()) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        openDevRoom();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDevRoom]);

  const selfUid = user?.uid ?? 'local_player';
  const selfNumericUid = getOrCreatePlayerNumericUid(user?.uid);

  // Keep self profile synced inside squad state & push live display list into 3D Lobby engine
  useEffect(() => {
    setSquad((prev) => {
      const updatedMembers = prev.members.map((m) =>
        m.uid === selfUid || (!m.isBot && m.isHost && prev.hostUid === 'local_player')
          ? {
              ...m,
              uid: selfUid,
              displayName: save.displayName,
              sk: save.sk,
              hat: save.hat,
            }
          : m
      );
      const nextHost = prev.hostUid === 'local_player' ? selfUid : prev.hostUid;
      const changed =
        nextHost !== prev.hostUid ||
        updatedMembers.some(
          (m, idx) =>
            m.uid !== prev.members[idx]?.uid ||
            m.displayName !== prev.members[idx]?.displayName ||
            m.sk !== prev.members[idx]?.sk ||
            m.hat !== prev.members[idx]?.hat
        );
      if (!changed) return prev;
      const next: SquadState = { ...prev, hostUid: nextHost, members: updatedMembers };
      saveLocalSquad(next);
      // Sync skin/hat/name updates to online squad so teammates see changes immediately
      if (next.isOnline && userRef.current?.emailVerified && navigator.onLine) {
        if (squadCosmeticSyncTimerRef.current !== null) {
          window.clearTimeout(squadCosmeticSyncTimerRef.current);
        }
        squadCosmeticSyncTimerRef.current = window.setTimeout(() => {
          squadCosmeticSyncTimerRef.current = null;
          void syncOnlineSquadDocument(squadRef.current).catch(() => {});
        }, 420);
      }
      return next;
    });
  }, [selfUid, save.displayName, save.sk, save.hat]);

  useEffect(() => {
    const displayList = buildSquadDisplayList(squad, selfUid, activeLobbyEmoteIdx);
    engineRef.current?.setSquadMembers(displayList);
  }, [squad, selfUid, activeLobbyEmoteIdx, sceneReadyMode, mode]);

  // Firestore real-time Squad, Invites, Friend Requests & Presence sync
  useEffect(() => {
    if (!user || !isOnline || !user.emailVerified) return;
    const unsubInv = subscribeToSquadInvites(user.uid, (list) => {
      setSquadInvites(list);
    });
    const unsubReq = subscribeToIncomingFriendRequests(user.uid, (list) => {
      setFriendRequests(list);
      saveLocalFriendRequests(list);
    });
    const unsubAccepted = subscribeToAcceptedOutgoingFriendRequests(user.uid, (acceptedList) => {
      setFriends((prev) => {
        let changed = false;
        const next = [...prev];
        for (const req of acceptedList) {
          const targetUid = req.toUid || '';
          if (!targetUid || next.some((f) => f.uid === targetUid)) continue;
          next.unshift({
            uid: targetUid,
            displayName: req.toName || 'صديق',
            sk: req.toSk ?? 0,
            hat: req.toHat ?? 0,
            xp: 0,
            status: 'online',
          });
          changed = true;
        }
        if (changed) {
          const trimmed = next.slice(0, 40);
          saveLocalFriends(trimmed);
          return trimmed;
        }
        return prev;
      });
    });
    const unsubPresence = subscribeToPresenceMap((map) => {
      setPresenceMap(map);
    });
    const unsubSq = squad.isOnline
      ? subscribeToSquad(squad.squadId, (remote) => {
          // Deduplicated squad emote playback
          const emCheck = shouldPlaySquadEmote(lastSeenEmoteKeyRef.current, remote.activeEmote);
          if (emCheck.shouldPlay) {
            lastSeenEmoteKeyRef.current = emCheck.nextKey;
          }
          setSquad((prev) => {
            const next: SquadState = {
              ...prev,
              hostUid: remote.hostUid || prev.hostUid,
              members: remote.members.length > 0 ? remote.members : prev.members,
              activeEmote: emCheck.shouldPlay || !remote.activeEmote ? remote.activeEmote : prev.activeEmote,
              pendingLaunch: remote.pendingLaunch ?? prev.pendingLaunch,
            };
            saveLocalSquad(next);
            return next;
          });
          // Instant squad match launch triggered by squad host
          const pl = remote.pendingLaunch;
          if (
            pl &&
            pl.launchId &&
            pl.launchId !== lastSeenLaunchIdRef.current &&
            remote.hostUid !== user.uid &&
            Date.now() - pl.launchedAtMs < 25_000 &&
            modeRef.current === 'LOBBY'
          ) {
            lastSeenLaunchIdRef.current = pl.launchId;
            setActiveModal(null);
            showBanner('انطلق قائد الفريق — جارٍ الدخول للمباراة!');
            if (pl.mode === 'HEADBALL' && pl.matchType === 'online' && pl.roomId) {
              const targetRoomId = pl.roomId;
              void fetchSoccerRoomById(targetRoomId)
                .then(async (room) => {
                  if (room && room.status === 'waiting' && !room.guestUid) {
                    await joinSoccerRoomById(room, saveRef.current);
                  }
                  startMode('HEADBALL', {
                    matchType: 'online',
                    onlineRoomId: targetRoomId,
                    isHost: false,
                    roomCode: room?.code,
                    arena: pl.arena === 'auto' ? 'classic' : pl.arena,
                  });
                })
                .catch(() => {
                  showBanner('تعذر الانضمام لمباراة الفريق تلقائياً.');
                });
            } else {
              startMode(
                pl.mode,
                pl.mode === 'HEADBALL'
                  ? {
                      matchType: pl.matchType,
                      onlineRoomId: pl.roomId,
                      isHost: pl.matchType === 'online' ? false : undefined,
                      arena: pl.arena === 'auto' ? 'classic' : pl.arena,
                    }
                  : undefined
              );
            }
          }
        }, () => {
          const solo = createInitialSquad({
            uid: user.uid,
            displayName: saveRef.current.displayName,
            sk: saveRef.current.sk,
            hat: saveRef.current.hat,
          });
          setSquad(solo);
          saveLocalSquad(solo);
        })
      : () => {};
    return () => {
      unsubInv();
      unsubReq();
      unsubAccepted();
      unsubPresence();
      unsubSq();
    };
  }, [user, isOnline, squad.isOnline, squad.squadId, showBanner, startMode]);

  // Real online presence heartbeat (on mode/squad changes, every 45s, and offline/leave squad on pagehide/beforeunload)
  useEffect(() => {
    if (!user || !isOnline || !user.emailVerified) return;
    const status =
      mode !== 'LOBBY' ? 'in_match' : squad.isOnline && squad.members.length > 1 ? 'in_squad' : 'online';
    const send = () => {
      void setMyPresence({
        status,
        mode,
        squadId: squad.isOnline ? squad.squadId : '',
      });
    };
    send();
    const timer = window.setInterval(send, 45_000);
    const cleanupOnExit = () => {
      void setMyPresence({ status: 'offline', mode: 'LOBBY', squadId: '' });
      if (squadRef.current.isOnline && squadRef.current.members.length > 1) {
        void leaveOnlineSquad(squadRef.current).catch(() => {});
      }
    };
    window.addEventListener('pagehide', cleanupOnExit);
    window.addEventListener('beforeunload', cleanupOnExit);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', cleanupOnExit);
      window.removeEventListener('beforeunload', cleanupOnExit);
    };
  }, [user, isOnline, mode, squad.isOnline, squad.squadId, squad.members.length]);

  // Prune human squadmates who went offline or entered a separate solo match while we wait in Lobby
  useEffect(() => {
    if (!user || !isOnline || mode !== 'LOBBY' || !squad.isOnline || squad.hostUid !== user.uid) return;
    const others = squad.members.filter((m) => !m.isBot && m.uid !== user.uid);
    if (others.length === 0) return;
    const now = Date.now();
    const stale = others.filter((m) => {
      const pres = presenceMap[m.uid];
      if (!pres) return false;
      const isStale = pres.updatedAtMs > 0 && now - pres.updatedAtMs > 120_000;
      const leftSquad =
        pres.status === 'offline' ||
        (pres.status === 'in_match' && pres.squadId !== squad.squadId) ||
        (pres.status === 'online' && pres.squadId && pres.squadId !== squad.squadId);
      return isStale || leftSquad;
    });
    if (stale.length === 0) return;
    const staleIds = new Set(stale.map((s) => s.uid));
    setSquad((prev) => {
      const nextMembers = prev.members.filter((m) => !staleIds.has(m.uid));
      if (nextMembers.length === prev.members.length) return prev;
      const next = { ...prev, members: nextMembers };
      saveLocalSquad(next);
      return next;
    });
  }, [user, isOnline, mode, squad.isOnline, squad.hostUid, squad.squadId, squad.members, presenceMap]);

  // Merge live presence status into friends list display
  const friendsWithPresence = React.useMemo(() => {
    return friends.map((f) => {
      const pres = presenceMap[f.uid];
      if (!pres) return f;
      const mappedStatus: FriendRecord['status'] =
        pres.status === 'in_match'
          ? 'in_match'
          : pres.status === 'online' || pres.status === 'in_squad'
            ? 'online'
            : 'offline';
      return { ...f, status: mappedStatus };
    });
  }, [friends, presenceMap]);

  const commitSquad = useCallback((next: SquadState, syncCloud = false) => {
    setSquad(next);
    saveLocalSquad(next);
    if (syncCloud && userRef.current?.emailVerified && navigator.onLine) {
      void syncOnlineSquadDocument(next).catch(() => {});
    }
  }, []);

  const handleAddBotMate = useCallback(() => {
    sfx.click();
    const next = addBotMate(squadRef.current);
    if (next.members.length === squadRef.current.members.length) {
      showBanner('الفريق مكتمل (4/4)!');
      return;
    }
    commitSquad(next, squadRef.current.isOnline);
    showBanner('تمت إضافة رفيق بوت إلى فريقك!');
  }, [commitSquad, showBanner]);

  const handleKickSquadMember = useCallback(
    (uid: string) => {
      sfx.click();
      const next = removeSquadMember(squadRef.current, uid);
      commitSquad(next, squadRef.current.isOnline);
    },
    [commitSquad]
  );

  const handleToggleSquadReady = useCallback(() => {
    sfx.click();
    const next = toggleMemberReady(squadRef.current, selfUid);
    commitSquad(next, squadRef.current.isOnline);
  }, [commitSquad, selfUid]);

  const handleLeaveSquad = useCallback(() => {
    sfx.click();
    const prev = squadRef.current;
    if (prev.isOnline && userRef.current?.emailVerified) {
      void leaveOnlineSquad(prev).catch(() => {});
    }
    const fresh = createInitialSquad({
      uid: selfUid,
      displayName: saveRef.current.displayName,
      sk: saveRef.current.sk,
      hat: saveRef.current.hat,
    });
    commitSquad(fresh, false);
    showBanner('تمت إعادة تعيين الفريق.');
  }, [commitSquad, selfUid, showBanner]);

  const handleAddFriend = useCallback(
    (friend: FriendRecord) => {
      sfx.click();
      if (userRef.current?.emailVerified && navigator.onLine && !friend.isLocalBot) {
        void sendFriendRequestCloud({
          toUid: friend.uid,
          toName: friend.displayName,
          toSk: friend.sk,
          toHat: friend.hat,
          fromName: saveRef.current.displayName,
          fromSk: saveRef.current.sk,
          fromHat: saveRef.current.hat,
          fromLevel: Math.max(1, Math.floor((saveRef.current.xp || 0) / 100) + 1),
          fromNumericUid: selfNumericUid,
        })
          .then((res) => {
            if (res.alreadyPending) {
              showBanner(`طلب الصداقة مُرسل مسبقاً إلى ${friend.displayName}.`);
            } else if (res.ok) {
              showBanner(`تم إرسال طلب صداقة إلى ${friend.displayName}!`);
            } else {
              showBanner('تعذّر إرسال طلب الصداقة الآن.');
            }
          })
          .catch(() => showBanner('تعذّر إرسال طلب الصداقة الآن.'));
        return;
      }
      setFriends((prev) => {
        if (prev.some((f) => f.uid === friend.uid)) return prev;
        const next = [friend, ...prev].slice(0, 40);
        saveLocalFriends(next);
        return next;
      });
      showBanner(`تمت إضافة ${friend.displayName} محلياً.`);
    },
    [showBanner, selfNumericUid]
  );

  const handleInviteFriend = useCallback(
    (friend: FriendRecord) => {
      sfx.click();
      if (!userRef.current?.emailVerified || !navigator.onLine) {
        showBanner('سجّل الدخول بحساب جوجل لإرسال دعوات أونلاين.');
        return;
      }
      const ensuredOnline: SquadState = squadRef.current.isOnline
        ? squadRef.current
        : { ...squadRef.current, isOnline: true };
      commitSquad(ensuredOnline, true);
      void sendSquadInvite({
        squadId: ensuredOnline.squadId,
        fromName: saveRef.current.displayName,
        toUid: friend.uid,
      })
        .then(() => showBanner(`تم إرسال دعوة إلى ${friend.displayName}!`))
        .catch(() => showBanner('تعذر إرسال الدعوة حالياً.'));
    },
    [commitSquad, showBanner]
  );

  const handleRespondInvite = useCallback(
    (
      invite: SquadInviteRecord,
      accept: boolean,
      opts?: { block5Min?: boolean; quickReply?: string }
    ) => {
      sfx.click();
      if (opts?.block5Min) {
        setSocialPrefs((prev) => {
          const next = muteSenderInvitesFor5Min(prev, invite.fromUid);
          saveSocialPrefs(next);
          return next;
        });
      }
      if (!accept && opts?.quickReply) {
        showBanner(`تم الرد: ${opts.quickReply}`);
      }
      void respondToSquadInvite(invite, accept, {
        displayName: saveRef.current.displayName,
        sk: saveRef.current.sk,
        hat: saveRef.current.hat,
      })
        .then((joined) => {
          setSquadInvites((prev) => prev.filter((it) => it.inviteId !== invite.inviteId));
          if (joined) {
            commitSquad(joined, false);
            showBanner(`انضممت إلى فريق ${invite.fromName}!`);
          }
        })
        .catch(() => showBanner('تعذر الرد على الدعوة حالياً.'));
    },
    [commitSquad, showBanner]
  );

  const handleUpdateSocialPrefs = useCallback((patch: Partial<SocialPreferences>) => {
    setSocialPrefs((prev) => {
      const next: SocialPreferences = { ...prev, ...patch };
      saveSocialPrefs(next);
      return next;
    });
  }, []);

  const handleToggleBlockFriend = useCallback(
    (uid: string) => {
      sfx.click();
      setBlockedUids((prev) => {
        const exists = prev.includes(uid);
        const next = exists ? prev.filter((id) => id !== uid) : [...prev, uid];
        saveBlockedUids(next);
        showBanner(exists ? 'تم إلغاء حظر اللاعب.' : 'تم حظر اللاعب.');
        return next;
      });
    },
    [showBanner]
  );

  const handleRespondFriendRequest = useCallback(
    (req: FriendRequestRecord, accept: boolean, muteFuture = false) => {
      sfx.click();
      if (muteFuture) {
        handleUpdateSocialPrefs({ muteFriendRequests: true });
      }
      setFriendRequests((prev) => {
        const next = prev.filter((it) => it.requestId !== req.requestId);
        saveLocalFriendRequests(next);
        return next;
      });
      if (userRef.current?.emailVerified && navigator.onLine) {
        void respondToFriendRequestCloud(req, accept).catch(() => {});
      }
      if (accept) {
        setFriends((prev) => {
          if (prev.some((f) => f.uid === req.fromUid)) return prev;
          const next: FriendRecord[] = [
            {
              uid: req.fromUid,
              displayName: req.fromName,
              sk: req.fromSk,
              hat: req.fromHat ?? 0,
              xp: Math.max(0, (req.fromLevel - 1) * 100),
              status: 'online' as const,
            },
            ...prev,
          ].slice(0, 40);
          saveLocalFriends(next);
          return next;
        });
        showBanner(`أصبحت صديقاً مع ${req.fromName}!`);
      }
    },
    [handleUpdateSocialPrefs, showBanner]
  );

  const handleChangeAdvancedGraphics = useCallback((next: AdvancedGraphicsConfig) => {
    setAdvancedGraphics(next);
    saveAdvancedGraphics(next);
    engineRef.current?.applyAdvancedGraphics(next);
  }, []);

  const clashShopOpen = mode === 'LONEWOLF' && hud?.mode === 'LONEWOLF' && Boolean(hud.shopOpen);

  const gamepadInfo = useGamepadUI({
    mode,
    paused,
    clashShopOpen,
    hasMatchResult: Boolean(matchResult),
    loadingVisible: loadingState.visible,
    activeModal:
      emoteWheelOpen &&
      !loadingState.visible &&
      !activeModal &&
      !paused &&
      !matchResult &&
      (mode === 'LOBBY' || mode === 'LONEWOLF')
        ? 'emote_wheel'
        : activeModal,
    vaultCat,
    onSetActiveModal: (nextModal) => {
      if (nextModal === 'emote_wheel') {
        setEmoteWheelOpen(true);
        return;
      }
      setEmoteWheelOpen(false);
      setActiveModal(nextModal);
    },
    onToggleEmoteWheel: () => setEmoteWheelOpen((prev) => !prev),
    onCloseEmoteWheel: () => setEmoteWheelOpen(false),
    onToggleClashShop: handleToggleClashShop,
    onChangeVaultCat: handleChangeVaultCat,
    onTogglePause: togglePause,
    onResumePause: () => {
      setPaused(false);
      engineRef.current?.setPaused(false);
    },
    onReturnToLobby: returnToLobby,
    onLaunchSelectedMode: handleLobbyPlay,
    onCycleLobbyMode: handleCycleLobbyMode,
    onBanner: showBanner,
    onGamepadLockChange: handleGamepadLockChange,
  });

  // Mount Three.js engine once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    sfx.setEnabled(Boolean(saveRef.current.snd));
    sfx.setAnthemSettings?.(
      saveRef.current.anthemEnabled ?? true,
      saveRef.current.anthemVolume ?? 0.85
    );

    const triggerChallengeProgress = (eventKey: string, amount = 1, extraCoins = 0) => {
      let newlyCompleted: number[] = [];
      const updated = syncSave(
        (prev) => {
          const base = extraCoins > 0 ? { ...prev, coins: prev.coins + extraCoins } : prev;
          const res = recordChallengeEventWithDiff(base, eventKey, amount);
          newlyCompleted = res.newlyCompletedSlots;
          return res.data;
        },
        { debounceCloud: true }
      );
      if (
        newlyCompleted.length > 0 &&
        modeRef.current !== 'LOBBY' &&
        !matchResultRef.current
      ) {
        const slotIdx = newlyCompleted[0];
        const slot = updated.ch.l[slotIdx];
        const mission = slot ? MISSION_POOL[slot.i] : null;
        if (mission) {
          sfx.pickup();
          showQuestToast(slotIdx, mission.n, mission.r);
        }
      }
    };

    const engine = new BeanArenaEngine(mountEl, {
      getSave: () => saveRef.current,
      onChallengeEvent: (eventKey, amount = 1) => {
        triggerChallengeProgress(eventKey, amount, 0);
      },
      onCoinPickup: (amount) => {
        triggerChallengeProgress('coins', amount, amount);
      },
      onMatchEnd: (payload) => {
        if (document.pointerLockElement) document.exitPointerLock();
        engine.setOver(true);
        let outcome = { xpEarned: 40, leveledUp: false, levelUpGems: 0 };
        let nextSoccerStreak = 0;
        syncSave((prev) => {
          const applied = applyMatchReward(
            prev,
            payload.mode,
            payload.coins,
            payload.gems,
            payload.won
          );
          if (payload.mode === 'HEADBALL' && engine.getSoccerMatchConfig().matchType !== 'local2p') {
            nextSoccerStreak = payload.won ? (prev.soccerStreak ?? 0) + 1 : 0;
            applied.data.soccerStreak = nextSoccerStreak;
          }
          outcome = {
            xpEarned: applied.xpEarned,
            leveledUp: applied.leveledUp,
            levelUpGems: applied.levelUpGems,
          };
          return applied.data;
        });
        if (payload.mode === 'HEADBALL' && payload.won && nextSoccerStreak >= 3) {
          showBanner(`سلسلة انتصارات ×${nextSoccerStreak}! +50% عملات!`);
        }
        setMatchResult({ ...payload, ...outcome });
      },
      onBannerMsg: (text) => showBanner(text),
      onHudUpdate: (snapshot) => setHud(snapshot),
      onFloatingPop: (pop) => {
        setFloatingPops((prev) => [...prev.slice(-8), pop]);
        window.setTimeout(() => {
          setFloatingPops((prev) => prev.filter((item) => item.id !== pop.id));
        }, 720);
      },
      onTriggerHitstop: () => {
        // 3D camera trauma shake in the engine handles impacts cleanly without stalling WebGL compositing
        setShaking(false);
      },
      onHeroTapped: () => {
        if (modeRef.current === 'LOBBY' && !activeModalRef.current && !pausedRef.current && !matchResultRef.current) {
          sfx.click();
          setEmoteWheelOpen((prev) => !prev);
        }
      },
      onEmoteAutoStop: () => {
        setActiveLobbyEmoteIdx(null);
      },
    }, { deferInitialMode: true });

    engine.setMinimapCanvas(minimapRef.current);
    engine.setDevRoomApiListener(setDevRoomApi);
    engineRef.current = engine;
    void hydrateCustomGlbSkins();

    // Expose clean helper bridge for scripting/testing
    const w = window as unknown as {
      __heroArena?: {
        setLobbyCharacter: (glbUrl: string, slotIndex?: number) => Promise<void>;
        setPlayerStats: (name: string, level: number, gems: number, coins: number) => void;
        setSquadCount: (count: number) => void;
        updateProfileUI?: (data: Record<string, unknown>) => void;
      };
      updateProfileUI?: (data: Record<string, unknown>) => void;
    };
    w.__heroArena = {
      setLobbyCharacter: async (glbUrl: string, slotIndex = 0) => {
        await engine.setLobbyCharacter(glbUrl, slotIndex);
      },
      setPlayerStats: (name: string, level: number, gems: number, coins: number) => {
        syncSave((prev) => ({
          ...prev,
          displayName: name || prev.displayName,
          xp: Math.max(0, (Math.max(1, Math.round(level)) - 1) * 100),
          gems: Math.max(0, Math.round(gems)),
          coins: Math.max(0, Math.round(coins)),
        }));
      },
      setSquadCount: (count: number) => {
        engine.setSquadCount(Math.max(1, Math.min(4, Math.round(count))));
      },
      updateProfileUI: (data: Record<string, unknown>) => {
        w.updateProfileUI?.(data);
      },
    };

    // Optional ?autostart=1 or ?mode=HEADBALL|LONEWOLF|RACING or ?dev=1
    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get('mode');
    const validMode: PlayableMode | null =
      paramMode === 'HEADBALL' || paramMode === 'LONEWOLF' || paramMode === 'RACING'
        ? paramMode
        : null;
    if (validMode) {
      setSelectedMode(validMode);
    }

    const wantsDevBoot = isDevRoomBuildEnabled() && params.get('dev') === '1' && isDevRoomUnlocked();
    const initialBootMode: GameMode = wantsDevBoot
      ? 'DEVROOM'
      : params.get('autostart') === '1'
        ? validMode || 'HEADBALL'
        : 'LOBBY';
    if (initialBootMode !== 'LOBBY') {
      setMode(initialBootMode);
      if (initialBootMode !== 'DEVROOM') setSelectedMode(initialBootMode);
      engine.setMinimapCanvas(minimapRef.current);
    }

    let bootCancelled = false;
    const bootSafetyTimer = window.setTimeout(() => {
      if (!bootCancelled) {
        setLoadingState((prev) => (prev.isBoot ? { ...prev, visible: false } : prev));
      }
    }, 12000);

    void (async () => {
      try {
        const ok = await engine.bootAsync(initialBootMode, (progress, stageLabel) => {
          if (bootCancelled) return;
          engine.setMinimapCanvas(minimapRef.current);
          setLoadingState({
            visible: true,
            targetMode: initialBootMode,
            progress,
            stageLabel,
            isBoot: true,
          });
        });
        if (!bootCancelled && ok) {
          setMode(initialBootMode);
          setSceneReadyMode(initialBootMode);
          setLoadingState((prev) => ({ ...prev, progress: 100, visible: false }));
        }
      } catch (err) {
        console.error('Boot error:', err);
        if (!bootCancelled) {
          setMode('LOBBY');
          setSceneReadyMode('LOBBY');
          showBanner('حدث خطأ أثناء تحميل المشهد الأولي');
          setLoadingState((prev) => ({ ...prev, visible: false }));
        }
      } finally {
        window.clearTimeout(bootSafetyTimer);
      }
    })();

    return () => {
      bootCancelled = true;
      window.clearTimeout(bootSafetyTimer);
      engine.dispose();
      engineRef.current = null;
    };
  }, [showBanner, showQuestToast, syncSave]);

  // Firebase Auth sync & automatic offline -> online cloud reconciliation
  useEffect(() => {
    void completePendingAuthRedirect();

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && isOnlineRef.current) {
        try {
          const hadPending = hasPendingCloudSync();
          const cloudData = await loadOrCreateCloudProfile(nextUser, saveRef.current);
          const daily = applyDailyInit(cloudData);
          saveRef.current = daily.data;
          setSave(daily.data);
          persistLocalSave(daily.data);
          markCloudSyncPending(false);
          sfx.setEnabled(Boolean(daily.data.snd));
          sfx.setAnthemSettings?.(
            daily.data.anthemEnabled ?? true,
            daily.data.anthemVolume ?? 0.85
          );
          engineRef.current?.notifySaveChanged(daily.data);
          if (hadPending) {
            window.dispatchEvent(new Event('ba-cloud-synced'));
          }
          if (daily.dailyBonus > 0) {
            showBanner(`مكافأة الدخول اليومي +${daily.dailyBonus} عملة!`);
          }
          // Check moderation ban & remote account wipe requests
          const mod = await fetchOwnModerationStatus(nextUser.uid);
          if (isBanCurrentlyActive(mod)) {
            setActiveBan(mod);
          } else {
            setActiveBan(null);
          }
          const wipeTs = mod?.wipeRequestedAtMs ?? 0;
          if (wipeTs > 0) {
            const wipeKey = `ba6_last_wipe_ms_${nextUser.uid}`;
            const lastApplied = Number(window.localStorage.getItem(wipeKey) || '0');
            if (wipeTs > lastApplied) {
              window.localStorage.setItem(wipeKey, String(wipeTs));
              const wiped = {
                ...daily.data,
                coins: 0,
                gems: 0,
                xp: 0,
                sk: 0,
                hat: 0,
                tr: 0,
                kt: 0,
                wp: 0,
                own: ['sk0', 'hat0', 'tr0', 'kt0', 'wp0'],
                soccerStreak: 0,
              };
              saveRef.current = wiped;
              setSave(wiped);
              persistLocalSave(wiped);
              void saveCloudProfile(nextUser.uid, wiped).catch(() => {});
              engineRef.current?.notifySaveChanged(wiped);
              showBanner('تم تنفيذ إعادة ضبط الحساب بطلب من الإدارة.');
            }
          }
        } catch (err) {
          markCloudSyncPending(true);
          console.error('Cloud profile load failed:', err);
        }
      } else {
        setActiveBan(null);
      }
    });
    const unsubCatalog = subscribeCloudCatalogOverrides();
    return () => {
      unsub();
      unsubCatalog();
    };
  }, [showBanner]);

  // Network connectivity listener & auto-flush pending cloud saves on reconnect
  useEffect(() => {
    const handleConnectivity = async (connected: boolean) => {
      setIsOnline(connected);
      isOnlineRef.current = connected;
      if (
        shouldFlushPendingCloudSync({
          dirty: hasPendingCloudSync(),
          isOnline: connected,
          isSignedIn: Boolean(userRef.current),
        }) &&
        userRef.current
      ) {
        const res = await flushPendingCloudSave(userRef.current, saveRef.current);
        if (res.synced) {
          saveRef.current = res.data;
          setSave(res.data);
          engineRef.current?.notifySaveChanged(res.data);
          window.dispatchEvent(new Event('ba-cloud-synced'));
        }
      }
    };

    void getNativeNetworkConnected().then((connected) => {
      void handleConnectivity(connected);
    });

    const onOnline = () => void handleConnectivity(true);
    const onOffline = () => void handleConnectivity(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const removeNative = registerNativeShellListeners({
      onNetworkChange: (connected) => {
        void handleConnectivity(connected);
      },
      onAppActiveChange: (isActive) => {
        if (!isActive) {
          sfx.setBackgroundSuspended(true);
          engineRef.current?.clearHeldInputs();
          if (modeRef.current !== 'LOBBY' && !pausedRef.current && !matchResultRef.current) {
            setPaused(true);
            engineRef.current?.setPaused(true);
          }
        } else {
          sfx.setBackgroundSuspended(false);
          void applyNativeImmersiveLandscape();
          void checkForUpdates();
        }
      },
      onBackButton: () => {
        if (loadingVisibleRef.current) return;
        if (emoteWheelOpenRef.current) {
          sfx.click();
          setEmoteWheelOpen(false);
          return;
        }
        if (activeModalRef.current) {
          sfx.click();
          setActiveModal(null);
          return;
        }
        if (matchResultRef.current) {
          sfx.click();
          returnToLobby();
          return;
        }
        if (modeRef.current !== 'LOBBY') {
          const curHud = hudRef.current;
          if (curHud?.mode === 'LONEWOLF' && curHud.shopOpen && engineRef.current) {
            sfx.click();
            engineRef.current.input.justPressed.toggleShop = true;
            return;
          }
          if (!pausedRef.current) {
            sfx.click();
            togglePause();
          } else {
            sfx.click();
            returnToLobby();
          }
          return;
        }
        const now = Date.now();
        if (now - lastRootBackRef.current < 2200) {
          void exitNativeApp();
        } else {
          lastRootBackRef.current = now;
          showBanner('اضغط رجوع مرة أخرى للخروج من اللعبة');
        }
      },
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      removeNative();
    };
  }, [checkForUpdates, returnToLobby, showBanner, togglePause]);

  // Vault camera & non-3D Lobby modal suspension sync
  useEffect(() => {
    if (activeModal !== null) {
      setEmoteWheelOpen(false);
      if (mode === 'LOBBY') {
        setActiveLobbyEmoteIdx(null);
        if (activeModal !== 'shop' && activeModal !== 'closet') {
          engineRef.current?.playEmote(null);
        }
      }
    }
    if (mode === 'LOBBY') {
      const isVault = activeModal === 'closet';
      const isStaticModal =
        activeModal === 'shop' ||
        activeModal === 'missions' ||
        activeModal === 'leaderboard' ||
        activeModal === 'settings' ||
        activeModal === 'profile' ||
        activeModal === 'online_soccer';
      sfx.setLobbyBgmDucked(activeModal !== null);
      engineRef.current?.setVaultOpen(isVault);
      engineRef.current?.setLobbySuspended(isStaticModal);
    } else {
      sfx.setLobbyBgmDucked(false);
      engineRef.current?.setLobbySuspended(false);
    }
  }, [activeModal, mode]);

  // Browser Hardware / System Back Button interception (for PWA / mobile Web browsers)
  useEffect(() => {
    if (isCapacitorNative()) return;

    const pushBackTrap = () => {
      try {
        const st = window.history.state as { arenaBackGuard?: boolean } | null;
        if (!st?.arenaBackGuard) {
          window.history.pushState({ arenaBackGuard: true }, '');
        }
      } catch {
        // Ignore restricted history frames
      }
    };

    if (activeModal !== null || mode !== 'LOBBY') {
      pushBackTrap();
    }

    const onPopState = () => {
      if (loadingVisibleRef.current) {
        pushBackTrap();
        return;
      }
      if (activeModalRef.current) {
        sfx.click();
        setActiveModal(null);
        if (modeRef.current !== 'LOBBY') {
          pushBackTrap();
        }
        return;
      }
      if (matchResultRef.current) {
        sfx.click();
        returnToLobby();
        return;
      }
      if (modeRef.current !== 'LOBBY') {
        const curHud = hudRef.current;
        if (curHud?.mode === 'LONEWOLF' && curHud.shopOpen && engineRef.current) {
          sfx.click();
          engineRef.current.input.justPressed.toggleShop = true;
          pushBackTrap();
          return;
        }
        if (!pausedRef.current) {
          sfx.click();
          togglePause();
          pushBackTrap();
        } else {
          sfx.click();
          returnToLobby();
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activeModal, mode, returnToLobby, togglePause]);

  // Keyboard, Pointer Lock & Mouse Look/Fire Listeners
  useEffect(() => {
    const mapActionKey = (code: string, down: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.input.keys[code] = down;

      if (code === 'Space' || (modeRef.current !== 'LONEWOLF' && (code === 'KeyW' || code === 'ArrowUp'))) {
        engine.input.held.A = down;
      }
      if (code === 'KeyJ' || code === 'KeyF') {
        engine.input.held.B = down;
      }
      if (code === 'KeyK' || code === 'KeyQ') {
        engine.input.held.C = down;
      }
      if (code === 'KeyL' || code === 'KeyE') {
        engine.input.held.D = down;
      }
      if (code === 'KeyR' && modeRef.current === 'LONEWOLF') {
        engine.input.held.E = down;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        engine.input.held.dash = down;
        engine.input.held.sprint = down;
      }
      if (code === 'KeyC' || code === 'ControlLeft') {
        engine.input.held.crouch = down;
      }
      if (code === 'ArrowLeft' || code === 'KeyA') {
        engine.input.held.L = down;
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        engine.input.held.R = down;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'KeyM') {
        if (
          modeRef.current === 'LONEWOLF' &&
          !activeModalRef.current &&
          !pausedRef.current &&
          !matchResultRef.current
        ) {
          e.preventDefault();
          setBigMapOpen((v) => !v);
          return;
        }
        syncSave((prev) => ({ ...prev, snd: prev.snd ? 0 : 1 }));
        return;
      }

      if (e.code === 'KeyG' && !e.repeat && !activeModalRef.current && !pausedRef.current && !matchResultRef.current) {
        if (modeRef.current === 'LOBBY' || modeRef.current === 'LONEWOLF') {
          e.preventDefault();
          handleOpenEmoteWheel();
          return;
        }
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (e.code === 'Escape' && emoteWheelOpenRef.current) {
          e.preventDefault();
          setEmoteWheelOpen(false);
          return;
        }
        if (e.code === 'Escape' && bigMapOpenRef.current) {
          e.preventDefault();
          setBigMapOpen(false);
          return;
        }
        if (activeModalRef.current) {
          setActiveModal(null);
          return;
        }
        if (modeRef.current !== 'LOBBY' && !matchResultRef.current) {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (modeRef.current === 'LOBBY' && !activeModalRef.current) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleLobbyPlay();
          return;
        }
      }

      if (
        (e.code === 'Space' ||
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight') &&
        modeRef.current !== 'LOBBY'
      ) {
        e.preventDefault();
      }

      if (
        e.code === 'KeyR' &&
        modeRef.current !== 'LOBBY' &&
        modeRef.current !== 'LONEWOLF' &&
        modeRef.current !== 'DEVROOM'
      ) {
        if (!e.repeat && !pausedRef.current) {
          const isOnlineMatch =
            modeRef.current === 'HEADBALL' &&
            engineRef.current?.getSoccerMatchConfig().matchType === 'online';
          if (!isOnlineMatch) {
            startMode(modeRef.current);
          }
        }
        return;
      }

      if (modeRef.current === 'HEADBALL' && engineRef.current) {
        if (e.code === 'Digit1') engineRef.current.input.justPressed.quickChat = 'fire';
        if (e.code === 'Digit2') engineRef.current.input.justPressed.quickChat = 'clap';
        if (e.code === 'Digit3') engineRef.current.input.justPressed.quickChat = 'laugh';
        if (e.code === 'Digit4') engineRef.current.input.justPressed.quickChat = 'shield';
      }

      if (modeRef.current === 'LONEWOLF' && engineRef.current) {
        if (e.code === 'Digit1') engineRef.current.input.justPressed.weaponIdx = 0;
        if (e.code === 'Digit2') engineRef.current.input.justPressed.weaponIdx = 1;
        if (e.code === 'Digit3') engineRef.current.input.justPressed.weaponIdx = 2;
        if (e.code === 'Digit4') engineRef.current.input.justPressed.weaponIdx = 3;
        if (e.code === 'Digit5') engineRef.current.input.justPressed.weaponIdx = 4;
        if (e.code === 'Digit6') engineRef.current.input.justPressed.weaponIdx = 5;
        if (e.code === 'KeyB' && !e.repeat) {
          engineRef.current.input.justPressed.toggleShop = true;
        }
        if ((e.code === 'KeyQ' || e.code === 'KeyK') && !e.repeat) {
          engineRef.current.input.justPressed.toggleAds = true;
        }
        if (e.code === 'KeyV' && !e.repeat) {
          engineRef.current.input.justPressed.deployGlooWall = true;
        }
      }

      mapActionKey(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      mapActionKey(e.code, false);
    };

    let lobbyDragging = false;
    let lobbyButton = 0;
    let lastX = 0;
    let lastY = 0;

    const applyShowcaseDelta = (delta: ShowcaseControlDelta) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (delta.dYaw) engine.input.lobbySpin += delta.dYaw;
      if (delta.dPitch) engine.input.lobbyPitch = clamp(engine.input.lobbyPitch + delta.dPitch, -0.55, 0.75);
      if (delta.dPanX) engine.input.lobbyMoveX = clamp(engine.input.lobbyMoveX + delta.dPanX, -2.5, 2.5);
      if (delta.dPanY) engine.input.lobbyMoveY = clamp(engine.input.lobbyMoveY + delta.dPanY, -1.2, 1.8);
      if (delta.dZoom) engine.input.lobbyZoom = clamp(engine.input.lobbyZoom + delta.dZoom, -2.6, 2.8);
      engine.input.lobbyInteractAt = performance.now();
    };

    const onMouseDown = (e: MouseEvent) => {
      const mount = canvasMountRef.current;
      if (!mount || e.target !== mount.querySelector('canvas')) return;

      if (modeRef.current === 'LOBBY') {
        lobbyDragging = true;
        lobbyButton = e.button;
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }

      if (modeRef.current === 'LONEWOLF' && !pausedRef.current && !matchResultRef.current) {
        const isTouchLike =
          typeof window !== 'undefined' &&
          (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
        if (!isTouchLike && document.pointerLockElement !== e.target) {
          try {
            (e.target as HTMLElement).requestPointerLock?.();
          } catch {
            // Pointer lock may be unavailable in headless mode
          }
        }
        if (e.button === 0 && engineRef.current) engineRef.current.input.held.B = true;
        if (e.button === 2 && engineRef.current) engineRef.current.input.justPressed.toggleAds = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      lobbyDragging = false;
      if (modeRef.current === 'LONEWOLF' && engineRef.current) {
        if (e.button === 0) engineRef.current.input.held.B = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (modeRef.current === 'LOBBY' && lobbyDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (lobbyButton === 2 || e.shiftKey) {
          applyShowcaseDelta({ dPanX: -dx * 0.008, dPanY: dy * 0.008 });
        } else {
          applyShowcaseDelta({ dYaw: dx * 0.011, dPitch: dy * 0.008 });
        }
        return;
      }
      if (modeRef.current === 'LONEWOLF' && document.pointerLockElement) {
        engine.input.lookDx += e.movementX;
        engine.input.lookDy += e.movementY;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== 'LOBBY' || activeModalRef.current) return;
      const mount = canvasMountRef.current;
      if (!mount || e.target !== mount.querySelector('canvas')) return;
      applyShowcaseDelta({ dZoom: e.deltaY * 0.0035 });
    };

    const onContextMenu = (e: MouseEvent) => {
      if (modeRef.current === 'LONEWOLF' || modeRef.current === 'LOBBY') {
        const mount = canvasMountRef.current;
        if (modeRef.current === 'LONEWOLF' || (mount && e.target === mount.querySelector('canvas'))) {
          e.preventDefault();
        }
      }
    };

    const onBlur = () => {
      engineRef.current?.clearHeldInputs();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        sfx.setBackgroundSuspended(true);
        engineRef.current?.clearHeldInputs();
        if (modeRef.current !== 'LOBBY' && !pausedRef.current && !matchResultRef.current) {
          setPaused(true);
          engineRef.current?.setPaused(true);
        }
      } else {
        sfx.setBackgroundSuspended(false);
      }
    };

    const onPageHide = () => {
      sfx.setBackgroundSuspended(true);
      engineRef.current?.clearHeldInputs();
      if (modeRef.current !== 'LOBBY' && !pausedRef.current && !matchResultRef.current) {
        setPaused(true);
        engineRef.current?.setPaused(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [handleLobbyPlay, handleOpenEmoteWheel, startMode, syncSave, togglePause]);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      showBanner('تم تسجيل الدخول وحفظ التقدم سحابياً!');
    } catch {
      showBanner('تم إلغاء تسجيل الدخول.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutUser();
      showBanner('تم تسجيل الخروج.');
    } catch {
      showBanner('تعذّر تسجيل الخروج.');
    }
  };

  const handleSelectShopItem = (cat: ShopCategory, index: number) => {
    const key = `${cat}${index}`;
    if (save.own.includes(key)) {
      const res = equipShopItem(save, cat, index);
      if (res.ok) {
        sfx.click();
        syncSave(() => res.data);
      }
      return;
    }

    const res = purchaseShopItem(save, cat, index);
    if (res.ok) {
      sfx.pickup();
      syncSave(() => res.data);
      showBanner('تم الشراء والتجهيز!');
    } else if (res.reason === 'insufficient_gems') {
      showBanner('الجواهر غير كافية!');
    } else if (res.reason === 'insufficient_coins') {
      showBanner('العملات غير كافية!');
    }
  };

  const handleConvertGem = () => {
    const res = convertGemsToCoins(save, 1);
    if (res.ok) {
      sfx.pickup();
      syncSave(() => res.data);
      showBanner(`+${res.coinsAdded} عملة ذهبية!`);
    } else {
      showBanner('الجواهر غير كافية!');
    }
  };

  const handlePreviewShopItem = (cat: ShopCategory, index: number) => {
    if (mode === 'LOBBY') {
      engineRef.current?.setVaultOpen(true, { cat, index });
    }
  };

  const handleClaimDaily = (slotIdx: number) => {
    const res = claimDailyChallenge(saveRef.current, slotIdx);
    if (res.ok) {
      sfx.pickup();
      syncSave(() => res.data);
      showBanner(`+${res.rewardCoins} عملة و +${res.rewardXp} XP!`);
    }
  };

  const handleReplaceDaily = (slotIdx: number) => {
    const res = replaceDailyChallenge(saveRef.current, slotIdx);
    if (res.ok) {
      sfx.click();
      syncSave(() => res.data);
      const nextMission = MISSION_POOL[res.newMissionIndex];
      showBanner(`تحدٍ جديد: ${nextMission?.n || ''} (متبقي ${res.refreshesLeft}/3)`);
    } else {
      showBanner('انتهت التبديلات السريعة لهذا اليوم (3/3)');
    }
  };

  const handleClaimAch = (achId: string) => {
    const res = claimAchievement(saveRef.current, achId);
    if (res.ok) {
      sfx.win();
      syncSave(() => res.data);
      showBanner(`+${res.rewardGems} جوهرة!`);
    }
  };

  const handleClaimAll = () => {
    const res = claimAllRewards(saveRef.current);
    if (res.ok) {
      sfx.win();
      syncSave(() => res.data);
      const parts: string[] = [];
      if (res.coinsAdded > 0) parts.push(`+${res.coinsAdded} عملة`);
      if (res.gemsAdded > 0) parts.push(`+${res.gemsAdded} جوهرة`);
      if (res.xpAdded > 0) parts.push(`+${res.xpAdded} XP`);
      showBanner(`تم استلام الكل (${parts.join(' · ')})`);
    }
  };

  const claimableCount = countClaimableRewards(save);

  return (
    <div dir="rtl" className={`relative w-full h-full overflow-hidden bg-[#070c18] ${shaking ? 'anim-shake' : ''}`}>
      {/* Isolated WebGL Mount Sibling (never re-rendered on React HUD state updates) */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 bg-[#070c18]" />

      {/* Top Currency, Level & Utility Bar */}
      <TopBar
        save={save}
        mode={mode}
        user={user}
        authLoading={authLoading}
        isFullscreen={isFullscreen}
        canToggleFullscreen={canToggleFullscreen}
        hidden={
          mode === 'DEVROOM' ||
          (mode === 'LOBBY' && (activeModal === 'shop' || activeModal === 'closet'))
        }
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onOpenPlayerCard={() => {
          sfx.click();
          setActiveModal('profile');
        }}
        onOpenSettings={() => setActiveModal('settings')}
        onToggleSound={() => {
          syncSave((prev) => ({ ...prev, snd: prev.snd ? 0 : 1 }));
        }}
        onTogglePause={togglePause}
        onRestartMode={() => {
          if (mode === 'LOBBY' || mode === 'DEVROOM') return;
          if (
            mode === 'HEADBALL' &&
            engineRef.current?.getSoccerMatchConfig().matchType === 'online'
          ) {
            returnToLobby();
            setActiveModal('online_soccer');
          } else {
            startMode(mode);
          }
        }}
      />

      {mode === 'DEVROOM' && !loadingState.visible && sceneReadyMode === 'DEVROOM' && (
        <DevRoomOverlay
          api={devRoomApi}
          onExitToLobby={returnToLobby}
          onSwitchPlayMode={(m) => startMode(m)}
          onOpenEmoteWheel={handleOpenEmoteWheel}
          onGrantLocalCurrency={(coins, gems) => {
            setSave((prev) => {
              const next = sanitizeSaveData(
                { ...prev, coins: prev.coins + coins, gems: prev.gems + gems },
                prev.displayName
              );
              saveRef.current = next;
              persistLocalSave(next);
              return next;
            });
            showBanner(`إضافة تجريبية محلية: +${coins} عملة / +${gems} جوهرة`);
          }}
          onUnlockAllLocalSession={() => {
            const allKeys: string[] = [];
            for (let i = 0; i < SKINS.length; i++) allKeys.push(`sk${i}`);
            for (let i = 0; i < EMOTES.length; i++) allKeys.push(`em${i}`);
            for (let i = 0; i < HATS.length; i++) allKeys.push(`hat${i}`);
            for (let i = 0; i < TRAILS.length; i++) allKeys.push(`tr${i}`);
            for (let i = 0; i < KARTS.length; i++) allKeys.push(`kt${i}`);
            for (let i = 0; i < WEAPON_SKINS.length; i++) allKeys.push(`wp${i}`);
            setSave((prev) => {
              const merged = [...new Set([...prev.own, ...allKeys])];
              const next = sanitizeSaveData({ ...prev, own: merged }, prev.displayName);
              saveRef.current = next;
              persistLocalSave(next);
              return next;
            });
            showBanner('تم فتح كل العناصر محلياً للاختبار (غير متزامن سحابياً)!');
          }}
          onNotify={showBanner}
        />
      )}

      {/* Lobby UI (hidden while Shop/Closet 3D preview or Mode Select is active) */}
      {mode === 'LOBBY' &&
        activeModal !== 'shop' &&
        activeModal !== 'closet' &&
        activeModal !== 'mode_select' && (
          <LobbyOverlay
            selectedMode={selectedMode}
            claimableCount={claimableCount}
            squadMembers={buildSquadDisplayList(squad, selfUid, activeLobbyEmoteIdx)}
            invitesCount={squadInvites.length + friendRequests.length}
            controllerActive={Boolean(gamepadInfo?.connected)}
            onPlay={handleLobbyPlay}
            onOpenShop={() => {
              sfx.click();
              setActiveModal('shop');
            }}
            onOpenCloset={() => {
              sfx.click();
              setActiveModal('closet');
            }}
            onOpenMissions={() => {
              sfx.click();
              setActiveModal('missions');
            }}
            onOpenLeaderboard={() => {
              sfx.click();
              setActiveModal('leaderboard');
            }}
            onOpenSquad={() => {
              sfx.click();
              setActiveModal('squad');
            }}
            activeEmoteIdx={activeLobbyEmoteIdx}
            onOpenEmoteWheel={handleOpenEmoteWheel}
            onStopEmote={handleStopEmote}
          />
        )}

      {/* Active Match HUD & Persistent Minimap (kept mounted with visible=false while loading so minimapRef stays valid) */}
      <GameHud
        mode={mode}
        visible={!loadingState.visible && sceneReadyMode === mode}
        hud={hud}
        bannerMsg={bannerMsg}
        floatingPops={floatingPops}
        minimapRef={minimapRef}
        bigMapRef={bigMapRef}
        bigMapOpen={bigMapOpen}
        onToggleBigMap={() => {
          sfx.click();
          setBigMapOpen((v) => !v);
        }}
        showKbHints={!isTouchDevice || connectedPadCount > 0}
        onSelectWeapon={(idx) => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.weaponIdx = idx;
          }
        }}
        onTriggerQuickChat={(qc) => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.quickChat = qc;
          }
        }}
        onToggleClashShop={handleToggleClashShop}
        onBuyClashItem={(itemId) => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.buyItem = itemId;
          }
        }}
        onHoldRevive={(active) => {
          if (engineRef.current) {
            engineRef.current.input.held.revive = active;
          }
        }}
        onSpectatePrev={() => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.spectatePrev = true;
          }
        }}
        onSpectateNext={() => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.spectateNext = true;
          }
        }}
        onSpectateLike={() => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.spectateLike = true;
          }
        }}
        onSpectateEmote={(em) => {
          if (engineRef.current) {
            engineRef.current.input.justPressed.spectateEmote = em;
          }
        }}
        onOpenEmoteWheel={handleOpenEmoteWheel}
        onStopEmote={handleStopEmote}
      />

      {!loadingState.visible && mode !== 'LOBBY' && mode !== 'DEVROOM' && sceneReadyMode === mode && engineRef.current && (
        <TouchControls
          mode={mode}
          input={engineRef.current.input}
          hud={hud}
          controllerActive={Boolean(gamepadInfo?.connected)}
          onToggleClashShop={handleToggleClashShop}
          onOpenEmoteWheel={handleOpenEmoteWheel}
        />
      )}

      {/* Subtle Non-Blocking Mobile Portrait Hint During Match */}
      {!loadingState.visible && mode !== 'LOBBY' && sceneReadyMode === mode && isMobilePortrait && !portraitHintDismissed && (
        <div className="fixed left-1/2 top-14 z-35 -translate-x-1/2 flex items-center gap-2 rounded-full border border-[#ffd54f]/70 bg-[#0d152a]/92 px-3.5 py-1 text-[11px] font-bold text-[#ffe082] shadow-xl">
          <span>أدر جهازك للوضع الأفقي لأفضل تحكم</span>
          <button
            type="button"
            onClick={() => setPortraitHintDismissed(true)}
            className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-black text-white cursor-pointer"
          >
            حسناً
          </button>
        </div>
      )}

      {/* Floating Interactive In-Match Quest Completion Toast */}
      {!loadingState.visible && mode !== 'LOBBY' && sceneReadyMode === mode && questToast && !matchResult && (
        <div className="fixed left-1/2 top-14 sm:top-16 z-35 -translate-x-1/2 pointer-events-none">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              handleClaimDaily(questToast.slotIdx);
              setQuestToast(null);
            }}
            className="anim-pop pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 border-[#4ade80] bg-[#0a291f]/95 px-3.5 py-2 text-right shadow-[0_6px_0_#04150f,0_14px_28px_rgba(0,0,0,0.55)] hover:brightness-110 active:translate-y-0.5 cursor-pointer"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#4ade80] text-[#052e16]">
              <Zap className="w-4 h-4 fill-current" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-black text-[#86efac] whitespace-nowrap">
                تم إكمال التحدي! اضغط للاستلام
              </div>
              <div className="max-w-[200px] truncate text-[10px] font-bold text-white/85">
                {questToast.title}
              </div>
            </div>
            <span className="flex items-center gap-1 rounded-xl bg-[#ffca28] px-2 py-1 text-[11px] font-black text-[#261200] tabular-nums shrink-0">
              <CoinIcon className="w-3.5 h-3.5" />
              +{questToast.reward}
            </span>
          </button>
        </div>
      )}

      {/* Lobby Banner Toast when in Lobby */}
      {mode === 'LOBBY' && bannerMsg && (
        <div
          key={bannerMsg}
          className={`anim-banner fixed left-1/2 z-50 rounded-2xl border-2 border-[#ffd54f] bg-[#0e172f]/95 px-5 py-2 font-display text-sm sm:text-base font-black text-[#ffd54f] shadow-2xl whitespace-nowrap pointer-events-none ${
            activeModal ? 'top-2.5 sm:top-3' : 'top-16 sm:top-20'
          }`}
        >
          {bannerMsg}
        </div>
      )}

      {/* Modals */}
      <ShopModal
        open={activeModal === 'shop'}
        save={save}
        onApplyPurchase={(updater, bannerText, previewAfter) => {
          syncSave(updater, previewAfter ? { preview: previewAfter } : undefined);
          showBanner(bannerText);
        }}
        onEquipFromShop={(cat, index) => {
          sfx.click();
          syncSave((prev) => ({ ...prev, [cat]: index }), {
            preview: { cat, index },
          });
          showBanner('تم التجهيز بنجاح!');
        }}
        onClose={() => setActiveModal(null)}
      />

      <VaultModal
        open={activeModal === 'closet'}
        isShopMode={false}
        activeCat={vaultCat}
        save={save}
        onChangeCat={handleChangeVaultCat}
        onSelectItem={handleSelectShopItem}
        onPreviewItem={handlePreviewShopItem}
        onChangeGuardShape={(guardMaskShape) => {
          sfx.click();
          syncSave((prev) => ({ ...prev, guardMaskShape }), {
            preview: { cat: 'sk', index: 4 },
          });
        }}
        onControlShowcase={(delta) => {
          const engine = engineRef.current;
          if (!engine) return;
          if (delta.dYaw) engine.input.lobbySpin += delta.dYaw;
          engine.input.lobbyPitch = 0;
          if (delta.dPanX) engine.input.lobbyMoveX = clamp(engine.input.lobbyMoveX + delta.dPanX, -2.5, 2.5);
          if (delta.dPanY) engine.input.lobbyMoveY = clamp(engine.input.lobbyMoveY + delta.dPanY, -1.2, 1.8);
          if (delta.dZoom) engine.input.lobbyZoom = clamp(engine.input.lobbyZoom + delta.dZoom, -2.6, 2.8);
          engine.input.lobbyInteractAt = performance.now();
        }}
        onConvertGem={handleConvertGem}
        onClose={() => setActiveModal(null)}
      />

      <PlayerCardModal
        open={activeModal === 'profile'}
        save={save}
        myUid={selfUid}
        inspectedPlayer={inspectedPlayer}
        isFriend={Boolean(inspectedPlayer && friends.some((f) => f.uid === inspectedPlayer.uid))}
        onUpdateName={(displayName) => {
          syncSave((prev) => ({ ...prev, displayName }));
          showBanner('تم تحديث اسم البطل!');
        }}
        onSendFriendRequest={(target) =>
          handleAddFriend({
            uid: target.uid,
            displayName: target.displayName,
            sk: target.sk,
            hat: target.hat,
            xp: target.xp,
            status: 'online',
          })
        }
        onInvitePlayer={(target) =>
          handleInviteFriend({
            uid: target.uid,
            displayName: target.displayName,
            sk: target.sk,
            hat: target.hat,
            xp: target.xp,
            status: 'online',
          })
        }
        onClose={() => {
          setInspectedPlayer(null);
          setActiveModal(null);
        }}
      />

      <MissionsModal
        open={activeModal === 'missions'}
        save={save}
        onClaimDaily={handleClaimDaily}
        onReplaceDaily={handleReplaceDaily}
        onClaimAchievement={handleClaimAch}
        onClaimAll={handleClaimAll}
        onClose={() => setActiveModal(null)}
      />

      <LeaderboardModal
        open={activeModal === 'leaderboard'}
        user={user}
        localSave={save}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onInspectPlayer={(target) => {
          setInspectedPlayer(target);
          setActiveModal('profile');
        }}
        onClose={() => setActiveModal(null)}
      />

      <SettingsModal
        open={activeModal === 'settings'}
        save={save}
        user={user}
        numericUid={selfNumericUid}
        authLoading={authLoading}
        isFullscreen={isFullscreen}
        isStandalone={isStandalone}
        canToggleFullscreen={canToggleFullscreen}
        gamepad={gamepadInfo}
        connectedPadCount={connectedPadCount}
        appVersion={appVersion}
        updateAvailable={updateAvailable}
        checkingUpdate={checkingUpdate}
        advancedGraphics={advancedGraphics}
        onChangeAdvancedGraphics={handleChangeAdvancedGraphics}
        onCheckUpdates={() => void checkForUpdates()}
        onApplyUpdate={() => void applyUpdate()}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onUpdateSave={(patch) =>
          syncSave((prev) => ({ ...prev, ...patch }), {
            debounceCloud: 'sens' in patch || 'controllerCfg' in patch,
          })
        }
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onGoogleSignOut={() => void handleGoogleSignOut()}
        onNotify={showBanner}
        onOpenDevRoom={openDevRoom}
        onRequestDevUnlock={() => setDevUnlockOpen(true)}
        onClose={() => setActiveModal(null)}
      />

      <DevUnlockModal
        open={devUnlockOpen}
        onUnlocked={() => {
          setDevUnlockOpen(false);
          openDevRoom();
        }}
        onClose={() => setDevUnlockOpen(false)}
      />

      <OnlineSoccerModal
        open={activeModal === 'online_soccer'}
        user={user}
        authLoading={authLoading}
        save={save}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onLaunchOnlineMatch={handleLaunchOnlineSoccer}
        onClose={() => setActiveModal(null)}
      />

      <ModeSelectModal
        open={mode === 'LOBBY' && activeModal === 'mode_select'}
        selectedMode={selectedMode}
        soccerArena={save.soccerArena ?? 'classic'}
        soccerMatchType={soccerMatchType}
        connectedPadCount={connectedPadCount}
        onChangeSoccerArena={(arena) => {
          sfx.click();
          syncSave((prev) => ({ ...prev, soccerArena: arena }));
        }}
        onChangeSoccerMatchType={(matchType) => {
          sfx.click();
          setSoccerMatchType(matchType);
        }}
        onSelectMode={(m) => {
          sfx.click();
          setSelectedMode(m);
        }}
        onPreloadMode={(m) => engineRef.current?.preloadMode(m)}
        onLaunchPrimary={handleLaunchModeFromPicker}
        onLaunchBrawl={() => {
          sfx.click();
          setActiveModal(null);
          startMode('LONEWOLF');
        }}
        onLaunchTraining={() => {
          sfx.click();
          setSoccerMatchType('solo');
          setActiveModal(null);
          startMode('HEADBALL', { matchType: 'solo' });
        }}
        onLaunchBots={() => {
          sfx.click();
          setActiveModal(null);
          startMode(selectedModeRef.current, { matchType: 'solo' });
        }}
        onOpenCustom={() => {
          sfx.click();
          setActiveModal('online_soccer');
        }}
        onClose={() => setActiveModal(null)}
      />

      <SocialModal
        open={mode === 'LOBBY' && activeModal === 'squad'}
        selfUid={selfUid}
        selfNumericUid={selfNumericUid}
        selfName={save.displayName}
        selfSk={save.sk}
        isOnlineSignedIn={Boolean(user && isOnline)}
        squad={squad}
        friends={friendsWithPresence}
        blockedUids={blockedUids}
        friendRequests={friendRequests}
        squadInvites={squadInvites}
        presenceMap={presenceMap}
        socialPrefs={socialPrefs}
        onUpdateSocialPrefs={handleUpdateSocialPrefs}
        onClose={() => setActiveModal(null)}
        onAddBotMate={handleAddBotMate}
        onKickMember={handleKickSquadMember}
        onToggleReady={handleToggleSquadReady}
        onLeaveSquad={handleLeaveSquad}
        onAddFriend={handleAddFriend}
        onInspectPlayer={(target) => {
          setInspectedPlayer(target);
          setActiveModal('profile');
        }}
        onToggleBlockFriend={handleToggleBlockFriend}
        onInviteFriend={handleInviteFriend}
        onRespondFriendRequest={(req, accept) => handleRespondFriendRequest(req, accept, false)}
        onRespondSquadInvite={(inv, accept) => handleRespondInvite(inv, accept)}
        onNotify={showBanner}
      />

      <EmotesModal
        open={mode === 'LOBBY' && activeModal === 'emotes'}
        ownedIds={save.own}
        activeEmoteIdx={activeLobbyEmoteIdx}
        onPlayEmote={handleSelectEmote}
        onStopEmote={handleStopEmote}
        onOpenShopEmotes={() => {
          setVaultCat('em');
          setActiveModal('shop');
        }}
        onClose={() => setActiveModal(null)}
      />

      <PauseModal
        open={paused && mode !== 'LOBBY' && !matchResult && activeModal !== 'settings'}
        soundEnabled={Boolean(save.snd)}
        onToggleSound={() => syncSave((prev) => ({ ...prev, snd: prev.snd ? 0 : 1 }))}
        onOpenSettings={() => setActiveModal('settings')}
        onResume={togglePause}
        onRestart={() => {
          if (mode === 'LOBBY' || mode === 'DEVROOM') return;
          if (
            mode === 'HEADBALL' &&
            engineRef.current?.getSoccerMatchConfig().matchType === 'online'
          ) {
            returnToLobby();
            setActiveModal('online_soccer');
          } else {
            startMode(mode);
          }
        }}
        onExitToLobby={returnToLobby}
      />

      {/* Floating Glowing Friend Request & Squad Invite Popups in Lobby */}
      {mode === 'LOBBY' && !loadingState.visible && (
        <InviteToast
          friendRequest={
            !socialPrefs.muteFriendRequests && friendRequests.length > 0
              ? friendRequests[0]
              : null
          }
          squadInvite={
            squadInvites.find(
              (inv) =>
                !dismissedInviteIds.includes(inv.inviteId) &&
                !isSenderInviteMuted(socialPrefs, inv.fromUid)
            ) ?? null
          }
          onRespondFriendRequest={handleRespondFriendRequest}
          onRespondSquadInvite={handleRespondInvite}
          onDismissFriendRequest={(muteFuture) => {
            if (muteFuture) handleUpdateSocialPrefs({ muteFriendRequests: true });
            setFriendRequests((prev) => {
              const next = prev.slice(1);
              saveLocalFriendRequests(next);
              return next;
            });
          }}
          onDismissSquadInvite={(block5Min) => {
            const target = squadInvites.find(
              (inv) =>
                !dismissedInviteIds.includes(inv.inviteId) &&
                !isSenderInviteMuted(socialPrefs, inv.fromUid)
            );
            if (!target) return;
            if (block5Min) {
              setSocialPrefs((prev) => {
                const next = muteSenderInvitesFor5Min(prev, target.fromUid);
                saveSocialPrefs(next);
                return next;
              });
            }
            setDismissedInviteIds((prev) => [...prev, target.inviteId]);
          }}
        />
      )}

      <ResultModal
        result={matchResult}
        onPlayAgain={() => {
          if (mode === 'LOBBY' || mode === 'DEVROOM') return;
          if (
            mode === 'HEADBALL' &&
            engineRef.current?.getSoccerMatchConfig().matchType === 'online'
          ) {
            returnToLobby();
            setActiveModal('online_soccer');
          } else {
            startMode(mode);
          }
        }}
        onReturnToLobby={returnToLobby}
      />

      <OfflineIndicator isOnline={isOnline} />

      {mode === 'LOBBY' && updateAvailable && !activeModal && (
        <button
          type="button"
          onClick={() => void applyUpdate()}
          className="fixed left-1/2 top-14 z-40 -translate-x-1/2 flex items-center gap-2 rounded-full border-2 border-[#4ade80] bg-[#0b241d]/95 px-4 py-1.5 text-xs font-black text-[#86efac] shadow-2xl hover:brightness-110 cursor-pointer"
        >
          <span>تحديث جديد متاح — اضغط للتحديث الفوري</span>
        </button>
      )}

      <EmoteWheel
        open={
          emoteWheelOpen &&
          !loadingState.visible &&
          !activeModal &&
          !paused &&
          !matchResult &&
          (mode === 'LOBBY' || mode === 'LONEWOLF' || mode === 'DEVROOM')
        }
        ownedKeys={save.own}
        activeEmoteIdx={
          mode === 'LOBBY' || mode === 'DEVROOM'
            ? activeLobbyEmoteIdx
            : hud?.mode === 'LONEWOLF'
              ? (hud.activeEmoteIdx ?? null)
              : null
        }
        onSelectEmote={handleSelectEmote}
        onStopEmote={handleStopEmote}
        onClose={() => setEmoteWheelOpen(false)}
      />

      <LoadingOverlay
        visible={loadingState.visible}
        targetMode={loadingState.targetMode}
        progress={loadingState.progress}
        stageLabel={loadingState.stageLabel}
        isBoot={loadingState.isBoot}
      />

      {activeBan && isBanCurrentlyActive(activeBan) && (
        <div
          dir="rtl"
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-[#030712]/96 backdrop-blur-xl p-4 text-center"
        >
          <div className="lg-glass-strong max-w-md w-full rounded-3xl border border-rose-500/50 p-6 space-y-3 shadow-2xl">
            <h2 className="font-display text-2xl font-black text-rose-400">
              تم تقييد الحساب
            </h2>
            <p className="text-sm font-bold text-slate-200 leading-relaxed">
              {activeBan.reason || 'مخالفة قواعد الساحة واللعب النظيف'}
            </p>
            <div className="rounded-xl border border-white/10 bg-black/40 px-4 py-2 text-xs font-black text-amber-300 tabular-nums">
              المدة المتبقية: {formatBanRemainingArabic(activeBan.bannedUntilMs)}
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full rounded-xl bg-rose-600 hover:bg-rose-500 py-2.5 text-sm font-extrabold text-white cursor-pointer"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BeanArenaApp />
    </ErrorBoundary>
  );
}
