import { useCallback, useEffect, useRef, useState } from 'react';
import { isCapacitorNative } from '../native/capacitorBridge';

interface DocWithFullscreen extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface ElWithFullscreen extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function detectStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    isCapacitorNative() ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    document.referrer.includes('android-app://')
  );
}

function tryLockLandscape(): void {
  if (typeof screen === 'undefined') return;
  const ori = (screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } }).orientation;
  if (typeof ori?.lock === 'function') {
    void ori.lock('landscape').catch(() => {});
  }
}

export function useFullscreen() {
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandaloneApp());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => detectStandaloneApp());
  const [canToggleFullscreen, setCanToggleFullscreen] = useState<boolean>(false);
  const userExitedRef = useRef<boolean>(false);

  useEffect(() => {
    const root = document.documentElement as ElWithFullscreen;
    const apiSupported = Boolean(root.requestFullscreen || root.webkitRequestFullscreen);

    const sync = () => {
      const doc = document as DocWithFullscreen;
      const standalone = detectStandaloneApp();
      const domFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsStandalone(standalone);
      setIsFullscreen(standalone || domFs);
      setCanToggleFullscreen(!standalone && !domFs && apiSupported);
      if (standalone || domFs) {
        tryLockLandscape();
      }
    };
    sync();

    const fsMql = window.matchMedia?.('(display-mode: fullscreen)');
    const stMql = window.matchMedia?.('(display-mode: standalone)');
    fsMql?.addEventListener?.('change', sync);
    stMql?.addEventListener?.('change', sync);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);

    // On touch/mobile browsers (outside standalone APK/PWA), automatically enter fullscreen + landscape on first tap
    const onFirstTouchGesture = () => {
      const isTouch =
        window.matchMedia?.('(pointer: coarse)').matches ||
        (navigator.maxTouchPoints ?? 0) > 0;
      if (!isTouch || detectStandaloneApp() || userExitedRef.current) return;
      const doc = document as DocWithFullscreen;
      if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
      if (root.requestFullscreen) {
        void root
          .requestFullscreen({ navigationUI: 'hide' })
          .then(() => tryLockLandscape())
          .catch(() => {});
      } else if (root.webkitRequestFullscreen) {
        void Promise.resolve(root.webkitRequestFullscreen())
          .then(() => tryLockLandscape())
          .catch(() => {});
      }
    };

    window.addEventListener('pointerup', onFirstTouchGesture, { passive: true });
    window.addEventListener('touchend', onFirstTouchGesture, { passive: true });

    return () => {
      fsMql?.removeEventListener?.('change', sync);
      stMql?.removeEventListener?.('change', sync);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      window.removeEventListener('pointerup', onFirstTouchGesture);
      window.removeEventListener('touchend', onFirstTouchGesture);
    };
  }, []);

  const enterFullscreen = useCallback(async (force = false): Promise<boolean> => {
    if (detectStandaloneApp()) {
      tryLockLandscape();
      return true;
    }
    if (!force && userExitedRef.current) return false;
    const doc = document as DocWithFullscreen;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      tryLockLandscape();
      return true;
    }
    const root = document.documentElement as ElWithFullscreen;
    try {
      if (root.requestFullscreen) {
        await root.requestFullscreen({ navigationUI: 'hide' });
        userExitedRef.current = false;
        tryLockLandscape();
        return true;
      }
      if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
        userExitedRef.current = false;
        tryLockLandscape();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const toggleFullscreen = useCallback(async (): Promise<boolean> => {
    if (detectStandaloneApp()) return true;
    const doc = document as DocWithFullscreen;
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        userExitedRef.current = true;
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        return true;
      }
      return await enterFullscreen(true);
    } catch {
      return false;
    }
  }, [enterFullscreen]);

  return {
    isFullscreen,
    isStandalone,
    canToggleFullscreen,
    enterFullscreen,
    toggleFullscreen,
  };
}
