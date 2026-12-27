import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {registerAppUpdateController} from './hooks/useAppUpdate.ts';
import {
  applyNativeImmersiveLandscape,
  isCapacitorNative,
  notifyNativeAppReady,
} from './native/capacitorBridge.ts';
import {preloadBuiltInGlbSkins} from './game/glbRigAdapter.ts';
import {preloadBuiltInGlbHats} from './game/glbHatAdapter.ts';
import {loadWeaponPack} from './game/glbWeaponAdapter.ts';
import './index.css';

// Preload rigged GLB skins, hats/masks, and weapon pack in the background so all modes animate seamlessly
void preloadBuiltInGlbSkins();
void preloadBuiltInGlbHats();
void loadWeaponPack();

// Immediately confirm bundle readiness & lock immersive landscape when running inside Capacitor APK
void notifyNativeAppReady();
void applyNativeImmersiveLandscape();

if (!isCapacitorNative()) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      registerAppUpdateController({updateSW, needRefresh: true});
    },
    onRegisteredSW(_swUrl, registration) {
      registerAppUpdateController({updateSW, registration});
      if (registration) {
        // Check politely every 30 minutes for instant OTA updates on long sessions
        window.setInterval(() => {
          void registration.update().catch(() => {});
        }, 30 * 60 * 1000);
      }
    },
  });

  registerAppUpdateController({updateSW});
}

createRoot(document.getElementById('root')!).render(<App />);
