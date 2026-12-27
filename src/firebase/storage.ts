import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from './config';
import { handleFirestoreError, OperationType } from './errors';
import {
  createDefaultSaveData,
  mergeCloudAndLocalSave,
  sanitizeSaveData,
  type PlayerSaveData,
} from '../game/rules';
import { isCapacitorNative } from '../native/capacitorBridge';

const LOCAL_STORAGE_KEY = 'ba6';
const PENDING_SYNC_KEY = 'ba6_pending_sync';

export interface LeaderboardRow {
  uid: string;
  displayName: string;
  sk: number;
  hat: number;
  xp: number;
  wins: number;
  goals: number;
  kills: number;
}

export function loadLocalSave(): PlayerSaveData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    return sanitizeSaveData(JSON.parse(raw) as Partial<PlayerSaveData>);
  } catch {
    return createDefaultSaveData();
  }
}

export function persistLocalSave(data: PlayerSaveData): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function hasPendingCloudSync(): boolean {
  try {
    return localStorage.getItem(PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCloudSyncPending(pending: boolean): void {
  try {
    if (pending) {
      localStorage.setItem(PENDING_SYNC_KEY, '1');
    } else {
      localStorage.removeItem(PENDING_SYNC_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string } | null)?.code || '';
    if (
      isCapacitorNative() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function completePendingAuthRedirect(): Promise<void> {
  try {
    await getRedirectResult(auth);
  } catch {
    // Ignore transient or offline redirect completion errors
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateCloudProfile(
  user: User,
  localData: PlayerSaveData
): Promise<PlayerSaveData> {
  const path = `players/${user.uid}`;
  const docRef = doc(db, 'players', user.uid);
  let snap;
  try {
    snap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const fallbackName = (user.displayName || 'بطل الساحة').trim().slice(0, 40) || 'بطل الساحة';

  if (!snap.exists()) {
    const hasCustomName =
      Boolean(localData.displayName) &&
      localData.displayName !== 'بطل الساحة' &&
      localData.displayName !== 'بطل الفاصوليا';
    const initial = sanitizeSaveData(
      { ...localData, displayName: hasCustomName ? localData.displayName : fallbackName },
      fallbackName
    );
    const batch = writeBatch(db);
    batch.set(docRef, {
      ...initial,
      uid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', user.uid), {
      uid: user.uid,
      displayName: initial.displayName,
      sk: initial.sk,
      hat: initial.hat,
      xp: initial.xp,
      wins: initial.st.win,
      goals: initial.st.goal,
      kills: initial.st.kill,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    persistLocalSave(initial);
    return initial;
  }

  const cloudRaw = snap.data() as Partial<PlayerSaveData>;
  const cloudClean = sanitizeSaveData(cloudRaw, fallbackName);
  const merged = mergeCloudAndLocalSave(cloudClean, localData);
  const changed =
    merged.coins !== cloudClean.coins ||
    merged.gems !== cloudClean.gems ||
    merged.xp !== cloudClean.xp ||
    merged.own.length !== cloudClean.own.length;

  if (changed) {
    await saveCloudProfile(user.uid, merged);
  } else {
    persistLocalSave(cloudClean);
    // Ensure returning players always appear in leaderboard & player search
    try {
      await setDoc(
        doc(db, 'leaderboard', user.uid),
        {
          uid: user.uid,
          displayName: cloudClean.displayName,
          sk: cloudClean.sk,
          hat: cloudClean.hat,
          xp: cloudClean.xp,
          wins: cloudClean.st.win,
          goals: cloudClean.st.goal,
          kills: cloudClean.st.kill,
          isPublic: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Non-fatal on transient offline state
    }
  }
  return changed ? merged : cloudClean;
}

export async function saveCloudProfile(uid: string, data: PlayerSaveData): Promise<void> {
  const clean = sanitizeSaveData(data, data.displayName);
  persistLocalSave(clean);

  const playerPath = `players/${uid}`;
  const playerRef = doc(db, 'players', uid);
  const lbRef = doc(db, 'leaderboard', uid);

  const profilePayload = {
    displayName: clean.displayName,
    coins: clean.coins,
    gems: clean.gems,
    xp: clean.xp,
    sk: clean.sk,
    hat: clean.hat,
    tr: clean.tr,
    kt: clean.kt,
    wp: clean.wp,
    own: clean.own,
    snd: clean.snd,
    gq: clean.gq,
    sens: clean.sens,
    df: clean.df,
    st: clean.st,
    ac: clean.ac,
    ch: clean.ch,
    lg: clean.lg,
    soccerStreak: clean.soccerStreak ?? 0,
    soccerArena: clean.soccerArena ?? 'classic',
    controllerCfg: clean.controllerCfg,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(playerRef, profilePayload);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'not-found') {
      try {
        await setDoc(playerRef, {
          ...profilePayload,
          uid,
          createdAt: serverTimestamp(),
        });
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, playerPath);
      }
    } else {
      handleFirestoreError(error, OperationType.UPDATE, playerPath);
    }
  }

  try {
    await setDoc(
      lbRef,
      {
        uid,
        displayName: clean.displayName,
        sk: clean.sk,
        hat: clean.hat,
        xp: clean.xp,
        wins: clean.st.win,
        goals: clean.st.goal,
        kills: clean.st.kill,
        isPublic: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${uid}`);
  }
}

export async function fetchLeaderboard(maxRows = 100): Promise<LeaderboardRow[]> {
  if (!auth.currentUser) return [];
  const path = 'leaderboard';
  const safeLimit = Math.max(1, Math.min(100, Math.floor(maxRows)));
  try {
    // Query without compound orderBy so missing composite indexes never hide new accounts
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    const rows: LeaderboardRow[] = snap.docs.map((d) => {
      const val = d.data();
      return {
        uid: String(val.uid || d.id),
        displayName: String(val.displayName || 'لاعب'),
        sk: Number(val.sk || 0),
        hat: Number(val.hat || 0),
        xp: Number(val.xp || 0),
        wins: Number(val.wins || 0),
        goals: Number(val.goals || 0),
        kills: Number(val.kills || 0),
      };
    });
    rows.sort((a, b) => b.xp - a.xp || b.wins - a.wins);
    return rows.slice(0, safeLimit);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function flushPendingCloudSave(
  user: User,
  localData: PlayerSaveData
): Promise<{ synced: boolean; data: PlayerSaveData }> {
  if (!hasPendingCloudSync()) {
    return { synced: false, data: localData };
  }
  try {
    const merged = await loadOrCreateCloudProfile(user, localData);
    await saveCloudProfile(user.uid, merged);
    markCloudSyncPending(false);
    return { synced: true, data: merged };
  } catch {
    markCloudSyncPending(true);
    return { synced: false, data: localData };
  }
}

