import React, { useEffect, useState } from 'react';
import { CloudUpload, WifiOff } from 'lucide-react';
import { getNativeNetworkConnected } from '../native/capacitorBridge';

export const OfflineIndicator: React.FC<{ isOnline?: boolean }> = ({ isOnline: propOnline }) => {
  const [browserOnline, setBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncedFlash, setSyncedFlash] = useState(false);

  const effectiveOnline = propOnline !== undefined ? propOnline : browserOnline;

  useEffect(() => {
    void getNativeNetworkConnected().then((connected) => {
      setBrowserOnline(connected);
    });
    const on = () => setBrowserOnline(true);
    const off = () => setBrowserOnline(false);
    let flashTimer: number | null = null;
    const onCloudSynced = () => {
      setSyncedFlash(true);
      if (flashTimer) window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => setSyncedFlash(false), 3200);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('ba-cloud-synced', onCloudSynced);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('ba-cloud-synced', onCloudSynced);
      if (flashTimer) window.clearTimeout(flashTimer);
    };
  }, []);

  if (!effectiveOnline) {
    return (
      <div
        role="status"
        className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-xl border border-[#ffd54f]/65 bg-[#2a1804]/95 px-3 py-1.5 text-xs font-black text-[#ffe082] shadow-xl pointer-events-none"
      >
        <WifiOff className="w-3.5 h-3.5 text-[#ffca28] shrink-0" />
        <span>أنت في وضع الأوفلاين - تم حفظ تقدمك محلياً</span>
      </div>
    );
  }

  if (syncedFlash) {
    return (
      <div
        role="status"
        className="anim-pop fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-xl border border-[#4ade80]/70 bg-[#0b2a1e]/95 px-3 py-1.5 text-xs font-black text-[#86efac] shadow-xl pointer-events-none"
      >
        <CloudUpload className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
        <span>عادت الشبكة · تمت مزامنة تقدمك سحابياً</span>
      </div>
    );
  }

  return null;
};
