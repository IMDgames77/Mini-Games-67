import { useCallback, useEffect, useState } from 'react';
import {
  APP_VERSION,
  DEFAULT_OTA_ORIGIN,
  resolveOtaVersionUrl,
  shouldDownloadCapacitorOta,
  shouldPromptAppUpdate,
} from '../game/rules';
import {
  activateNativeOtaBundle,
  downloadNativeOtaBundle,
  fetchRemoteVersionManifest,
  isCapacitorNative,
} from '../native/capacitorBridge';

type Listener = () => void;

const listeners = new Set<Listener>();
let swRegistration: ServiceWorkerRegistration | null = null;
let swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swWaitingState = false;
let remoteVersionState: string | null = null;
let remoteBuildIdState: string | null = null;
let downloadedBundleIdState: string | null = null;
let downloadedBundleKeyState: string | null = null;
let updateAvailableState = false;
let checkingState = false;

function notifyAll() {
  listeners.forEach((fn) => fn());
}

function getLocalBuildId(): string {
  return typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';
}

function getOtaOrigin(): string {
  return typeof __OTA_ORIGIN__ !== 'undefined' ? __OTA_ORIGIN__ : DEFAULT_OTA_ORIGIN;
}

function recomputeUpdateFlag() {
  updateAvailableState = shouldPromptAppUpdate({
    localVersion: APP_VERSION,
    remoteVersion: remoteVersionState,
    localBuildId: getLocalBuildId(),
    remoteBuildId: remoteBuildIdState,
    swWaiting: swWaitingState || Boolean(downloadedBundleIdState),
  });
}

export function registerAppUpdateController(params: {
  updateSW: (reloadPage?: boolean) => Promise<void>;
  registration?: ServiceWorkerRegistration;
  needRefresh?: boolean;
}) {
  swUpdateFn = params.updateSW;
  if (params.registration) swRegistration = params.registration;
  if (params.needRefresh) swWaitingState = true;
  recomputeUpdateFlag();
  notifyAll();
}

export async function checkAppUpdatesNow(): Promise<{ hasUpdate: boolean; version: string }> {
  if (checkingState) {
    return { hasUpdate: updateAvailableState, version: remoteVersionState || APP_VERSION };
  }
  checkingState = true;
  notifyAll();
  try {
    const isNative = isCapacitorNative();
    if (!isNative && swRegistration) {
      await swRegistration.update().catch(() => {});
      if (swRegistration.waiting) {
        swWaitingState = true;
      }
    }

    const versionUrl = resolveOtaVersionUrl({
      isNative,
      otaOrigin: getOtaOrigin(),
    });
    const manifest = await fetchRemoteVersionManifest(versionUrl);
    if (manifest) {
      remoteVersionState = manifest.version || null;
      remoteBuildIdState = manifest.buildId || null;

      if (
        shouldDownloadCapacitorOta({
          isNative,
          localVersion: APP_VERSION,
          localBuildId: getLocalBuildId(),
          remoteVersion: remoteVersionState,
          remoteBuildId: remoteBuildIdState,
          bundleUrl: manifest.bundleUrl,
          alreadyDownloadedVersion: downloadedBundleKeyState,
        }) &&
        manifest.bundleUrl
      ) {
        const versionTag = (remoteBuildIdState || remoteVersionState || APP_VERSION).trim();
        const bundleId = await downloadNativeOtaBundle({
          url: manifest.bundleUrl.trim(),
          version: versionTag,
        });
        if (bundleId) {
          downloadedBundleIdState = bundleId;
          downloadedBundleKeyState = versionTag;
        }
      }
    }
  } catch {
    // Offline or transient network error — keep silent
  } finally {
    recomputeUpdateFlag();
    checkingState = false;
    notifyAll();
  }
  return { hasUpdate: updateAvailableState, version: remoteVersionState || APP_VERSION };
}

export async function applyAppUpdateNow(): Promise<void> {
  try {
    if (downloadedBundleIdState && isCapacitorNative()) {
      const switched = await activateNativeOtaBundle(downloadedBundleIdState);
      if (switched) return;
    }
    if (swUpdateFn && !isCapacitorNative()) {
      await swUpdateFn(true);
    }
  } catch {
    // Fallback to reload below
  }
  window.location.reload();
}

export function useAppUpdate() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    listeners.add(onChange);

    // Initial background check when connected
    void checkAppUpdatesNow();

    const onVisibility = () => {
      if (!document.hidden) {
        void checkAppUpdatesNow();
      }
    };
    const onOnline = () => {
      void checkAppUpdatesNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      listeners.delete(onChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const checkForUpdates = useCallback(() => checkAppUpdatesNow(), []);
  const applyUpdate = useCallback(() => applyAppUpdateNow(), []);

  return {
    appVersion: APP_VERSION,
    remoteVersion: remoteVersionState,
    updateAvailable: updateAvailableState,
    checking: checkingState,
    checkForUpdates,
    applyUpdate,
  };
}
