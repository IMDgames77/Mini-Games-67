import { useEffect, useState } from 'react';
import { isCapacitorNative } from '../native/capacitorBridge';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMobileBrowser, setIsMobileBrowser] = useState(false);

  useEffect(() => {
    const computeInstalled = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      return (
        isCapacitorNative() ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes('android-app://') ||
        Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
      );
    };

    const syncInstalled = () => setIsInstalled(computeInstalled());
    syncInstalled();

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    const mobile = ios || /android|mobile/.test(ua) || window.matchMedia?.('(pointer: coarse)').matches;
    setIsIOS(ios);
    setIsMobileBrowser(Boolean(mobile));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const fsMql = window.matchMedia?.('(display-mode: fullscreen)');
    const stMql = window.matchMedia?.('(display-mode: standalone)');
    fsMql?.addEventListener?.('change', syncInstalled);
    stMql?.addEventListener?.('change', syncInstalled);
    document.addEventListener('fullscreenchange', syncInstalled);
    document.addEventListener('webkitfullscreenchange', syncInstalled);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      fsMql?.removeEventListener?.('change', syncInstalled);
      stMql?.removeEventListener?.('change', syncInstalled);
      document.removeEventListener('fullscreenchange', syncInstalled);
      document.removeEventListener('webkitfullscreenchange', syncInstalled);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isMobileBrowser,
    install,
  };
}
