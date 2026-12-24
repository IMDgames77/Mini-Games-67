import { Capacitor, CapacitorHttp, type PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export interface RemoteVersionManifest {
  version?: string;
  buildId?: string;
  bundleUrl?: string;
}

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const winCap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
      .Capacitor;
    if (typeof winCap?.isNativePlatform === 'function') {
      return Boolean(winCap.isNativePlatform());
    }
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

export function getCapacitorPlatform(): string {
  if (typeof window === 'undefined') return 'web';
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}

let appReadyNotified = false;

export async function notifyNativeAppReady(): Promise<void> {
  if (appReadyNotified || !isCapacitorNative()) return;
  appReadyNotified = true;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Ignore on web or when plugin is unavailable
  }
}

export async function applyNativeImmersiveLandscape(): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.hide();
  } catch {
    // Ignore on platforms where status bar control is unsupported
  }
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Fallback handled by AndroidManifest screenOrientation="sensorLandscape"
  }
}

export async function exitNativeApp(): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await CapApp.exitApp();
  } catch {
    // Ignore if unavailable
  }
}

export async function getNativeNetworkConnected(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !isCapacitorNative()) {
    return navigator.onLine;
  }
  try {
    const status = await Network.getStatus();
    return Boolean(status.connected);
  } catch {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
}

export async function fetchRemoteVersionManifest(
  url: string
): Promise<RemoteVersionManifest | null> {
  const sep = url.includes('?') ? '&' : '?';
  const target = `${url}${sep}t=${Date.now()}`;
  try {
    if (isCapacitorNative()) {
      const resp = await CapacitorHttp.get({
        url: target,
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (resp.status >= 200 && resp.status < 300 && resp.data) {
        const parsed =
          typeof resp.data === 'string'
            ? (JSON.parse(resp.data) as RemoteVersionManifest)
            : (resp.data as RemoteVersionManifest);
        return parsed;
      }
      return null;
    }
    const res = await fetch(target, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as RemoteVersionManifest;
  } catch {
    return null;
  }
}

export async function downloadNativeOtaBundle(params: {
  url: string;
  version: string;
}): Promise<string | null> {
  if (!isCapacitorNative()) return null;
  try {
    const bundle = await CapacitorUpdater.download({
      url: params.url,
      version: params.version,
    });
    if (bundle?.id) {
      await CapacitorUpdater.next({ id: bundle.id });
      return bundle.id;
    }
    return null;
  } catch {
    return null;
  }
}

export async function activateNativeOtaBundle(bundleId: string): Promise<boolean> {
  if (!isCapacitorNative() || !bundleId) return false;
  try {
    await CapacitorUpdater.set({ id: bundleId });
    return true;
  } catch {
    return false;
  }
}

export function registerNativeShellListeners(callbacks: {
  onBackButton: (canGoBack: boolean) => void;
  onAppActiveChange: (isActive: boolean) => void;
  onNetworkChange: (connected: boolean) => void;
}): () => void {
  if (!isCapacitorNative()) {
    return () => {};
  }

  let disposed = false;
  const handles: PluginListenerHandle[] = [];

  const attach = async () => {
    try {
      const h1 = await CapApp.addListener('backButton', ({ canGoBack }) => {
        callbacks.onBackButton(canGoBack);
      });
      if (disposed) {
        await h1.remove();
      } else {
        handles.push(h1);
      }
    } catch {
      // Ignore if App plugin missing
    }

    try {
      const h2 = await CapApp.addListener('appStateChange', ({ isActive }) => {
        callbacks.onAppActiveChange(isActive);
      });
      if (disposed) {
        await h2.remove();
      } else {
        handles.push(h2);
      }
    } catch {
      // Ignore if App plugin missing
    }

    try {
      const h3 = await Network.addListener('networkStatusChange', (status) => {
        callbacks.onNetworkChange(Boolean(status.connected));
      });
      if (disposed) {
        await h3.remove();
      } else {
        handles.push(h3);
      }
    } catch {
      // Ignore if Network plugin missing
    }
  };

  void attach();

  return () => {
    disposed = true;
    for (const h of handles) {
      void h.remove();
    }
  };
}
