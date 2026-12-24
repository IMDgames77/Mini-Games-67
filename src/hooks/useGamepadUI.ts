import { useEffect, useRef, useState } from 'react';
import {
  classifyGamepadBrand,
  findSpatialFocusTarget,
  normalizeGamepadSnapshot,
  pickBestGamepad,
  readMenuDirection,
  stepMenuRepeat,
  type GamepadDeviceInfo,
  type MenuRepeatState,
  type NavDir,
  type SpatialCandidate,
} from '../game/gamepad';
import { sfx } from '../game/audio';
import { type GameMode, SHOP_TABS, type ShopCategory } from '../game/rules';

export type ActiveUiModal =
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
  | 'emotes'
  | 'emote_wheel';

interface UseGamepadUIOptions {
  mode: GameMode;
  paused: boolean;
  clashShopOpen?: boolean;
  hasMatchResult: boolean;
  loadingVisible: boolean;
  activeModal: ActiveUiModal;
  vaultCat: ShopCategory;
  onSetActiveModal: (modal: ActiveUiModal) => void;
  onToggleEmoteWheel?: () => void;
  onCloseEmoteWheel?: () => void;
  onToggleClashShop?: () => void;
  onChangeVaultCat: (cat: ShopCategory) => void;
  onTogglePause: () => void;
  onResumePause: () => void;
  onReturnToLobby: () => void;
  onLaunchSelectedMode: () => void;
  onCycleLobbyMode: (delta: -1 | 1) => void;
  onBanner: (text: string) => void;
  onGamepadLockChange: (locked: boolean) => void;
}

function getFocusableElements(scopeKey: string): HTMLElement[] {
  const scopeRoots = document.querySelectorAll<HTMLElement>(`[data-gp-scope="${scopeKey}"]`);
  if (scopeRoots.length === 0) return [];

  const out: HTMLElement[] = [];
  scopeRoots.forEach((scopeRoot) => {
    const nodes = scopeRoot.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), [role="button"]:not([aria-disabled="true"])'
    );
    nodes.forEach((el) => {
      if (el.dataset.gpIgnore === 'true') return;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width >= 6 && r.height >= 6) {
        out.push(el);
      }
    });
  });
  return out;
}

function setReactRangeValue(inputEl: HTMLInputElement, nextVal: number): void {
  const min = Number(inputEl.min || '0');
  const max = Number(inputEl.max || '100');
  const step = Number(inputEl.step || '1');
  const clamped = Math.max(min, Math.min(max, Math.round(nextVal / step) * step));
  const fixed = Number(clamped.toFixed(4));
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(inputEl, String(fixed));
  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  inputEl.dispatchEvent(new Event('change', { bubbles: true }));
}

export function useGamepadUI(opts: UseGamepadUIOptions): GamepadDeviceInfo | null {
  const [gamepadInfo, setGamepadInfo] = useState<GamepadDeviceInfo | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const focusedElRef = useRef<HTMLElement | null>(null);
  const lastScopeRef = useRef<string>('');
  const connectedKeyRef = useRef<string>('');
  const repeatRef = useRef<MenuRepeatState>({ dir: null, holdTime: 0, repeatAccum: 0 });
  const prevBtnRef = useRef({
    south: false,
    east: false,
    west: false,
    north: false,
    lb: false,
    rb: false,
    start: false,
    back: false,
    r3: false,
  });

  const clearVisualFocus = () => {
    if (focusedElRef.current) {
      focusedElRef.current.removeAttribute('data-gp-focus');
      focusedElRef.current = null;
    }
    document.querySelectorAll('[data-gp-focus="true"]').forEach((node) => {
      node.removeAttribute('data-gp-focus');
    });
  };

  const applyVisualFocus = (el: HTMLElement | null) => {
    if (focusedElRef.current && focusedElRef.current !== el) {
      focusedElRef.current.removeAttribute('data-gp-focus');
    }
    focusedElRef.current = el;
    if (el) {
      el.setAttribute('data-gp-focus', 'true');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      // Trigger preview hooks in Vault / Mode cards smoothly without stealing keyboard focus
      if (el.dataset.gpPreview === 'true') {
        el.dispatchEvent(new FocusEvent('focus', { bubbles: false }));
      }
    }
  };

  const getActiveScope = (): string | null => {
    const o = optsRef.current;
    if (o.loadingVisible) return null;
    if (o.hasMatchResult) return 'result';
    if (o.activeModal) return o.activeModal;
    if (o.paused && o.mode !== 'LOBBY') return 'pause';
    if (o.clashShopOpen && o.mode === 'LONEWOLF') return 'clash_shop';
    if (o.mode === 'LOBBY') return 'lobby';
    return null;
  };

  useEffect(() => {
    const scope = getActiveScope();
    optsRef.current.onGamepadLockChange(Boolean(scope && scope !== 'lobby'));
    if (scope !== lastScopeRef.current) {
      lastScopeRef.current = scope || '';
      clearVisualFocus();
      if (scope && scope !== 'lobby' && gamepadInfo?.connected) {
        window.requestAnimationFrame(() => {
          const els = getFocusableElements(scope);
          const def =
            els.find((el) => el.dataset.gpDefault === 'true') ||
            els.find((el) => el.dataset.start === 'true') ||
            els[0];
          if (def) applyVisualFocus(def);
        });
      }
    }
  });

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();

    const syncDeviceStatus = (pad: Gamepad | null, notify: boolean) => {
      if (!pad || !pad.connected) {
        if (connectedKeyRef.current) {
          connectedKeyRef.current = '';
          setGamepadInfo(null);
          clearVisualFocus();
          if (notify) {
            optsRef.current.onBanner('تم فصل يد التحكم');
          }
        }
        return;
      }
      const key = `${pad.index}:${pad.id}`;
      if (connectedKeyRef.current !== key) {
        connectedKeyRef.current = key;
        const { brand, name } = classifyGamepadBrand(pad.id);
        setGamepadInfo({
          connected: true,
          index: pad.index,
          name,
          rawId: pad.id,
          brand,
          standard: pad.mapping === 'standard',
        });
        if (notify) {
          optsRef.current.onBanner(`🎮 تم توصيل ${name}`);
        }
      }
    };

    const onGamepadConnected = (e: GamepadEvent) => {
      syncDeviceStatus(e.gamepad, true);
    };

    const onGamepadDisconnected = () => {
      const remaining = pickBestGamepad(navigator.getGamepads?.());
      syncDeviceStatus(remaining, true);
    };

    const onUserPointerOrTouch = () => {
      if (focusedElRef.current) {
        clearVisualFocus();
      }
    };

    const pickDefaultFocus = (scope: string): HTMLElement | null => {
      const els = getFocusableElements(scope);
      if (els.length === 0) return null;
      return (
        els.find((el) => el.dataset.gpDefault === 'true') ||
        els.find((el) => el.dataset.start === 'true') ||
        els[0]
      );
    };

    const stepUiNavigation = (dir: NavDir, scope: string) => {
      const els = getFocusableElements(scope);
      if (els.length === 0) return;

      const cur = focusedElRef.current && document.body.contains(focusedElRef.current) ? focusedElRef.current : null;
      if (!cur) {
        const def = pickDefaultFocus(scope);
        if (def) {
          sfx.click();
          applyVisualFocus(def);
        }
        return;
      }

      // Smooth range slider adjustment when Left/Right is pressed on a focused range input
      if (cur instanceof HTMLInputElement && cur.type === 'range' && (dir === 'left' || dir === 'right')) {
        const currentVal = Number(cur.value);
        const step = Number(cur.step || '0.1');
        // In RTL, visual Right increases toward left or decreases? Range tracks left->right cleanly in CSS/LTR or RTL
        const isRtl = window.getComputedStyle(cur).direction === 'rtl';
        const delta = (dir === 'right' ? 1 : -1) * (isRtl ? -1 : 1) * step;
        sfx.click();
        setReactRangeValue(cur, currentVal + delta);
        return;
      }

      const curRect = cur.getBoundingClientRect();
      const candidates: Array<SpatialCandidate<number>> = [];
      for (let i = 0; i < els.length; i++) {
        if (els[i] === cur) continue;
        const r = els[i].getBoundingClientRect();
        candidates.push({
          id: i,
          rect: {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
          },
        });
      }

      const nextIdx = findSpatialFocusTarget(
        {
          left: curRect.left,
          top: curRect.top,
          right: curRect.right,
          bottom: curRect.bottom,
          width: curRect.width,
          height: curRect.height,
        },
        candidates,
        dir
      );

      if (nextIdx !== null && els[nextIdx]) {
        sfx.click();
        applyVisualFocus(els[nextIdx]);
      }
    };

    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const pads = navigator.getGamepads ? navigator.getGamepads() : null;
      const rawPad = pickBestGamepad(pads);
      syncDeviceStatus(rawPad, true);

      const snap = normalizeGamepadSnapshot(rawPad);
      const prev = prevBtnRef.current;

      if (snap.connected) {
        const o = optsRef.current;
        const scope = getActiveScope();
        const justSouth = snap.buttons.south && !prev.south;
        const justEast = snap.buttons.east && !prev.east;
        const justWest = snap.buttons.west && !prev.west;
        const justNorth = snap.buttons.north && !prev.north;
        const justLb = snap.buttons.lb && !prev.lb;
        const justRb = snap.buttons.rb && !prev.rb;
        const justStart = snap.buttons.start && !prev.start;
        const justBack = snap.buttons.back && !prev.back;
        const justR3 = snap.buttons.r3 && !prev.r3;

        // R3 toggles Fortnite-style Emote Wheel in Lobby & Clash Squad (confirms active slice when open)
        if (justR3 && !o.loadingVisible && !o.hasMatchResult && !o.paused) {
          if (o.activeModal === 'emote_wheel') {
            const activeSlice = document.querySelector<HTMLElement>(
              '[data-gp-scope="emote_wheel"] button[data-gp-active="true"]'
            );
            sfx.click();
            if (activeSlice) {
              activeSlice.click();
            } else if (o.onCloseEmoteWheel) {
              o.onCloseEmoteWheel();
            } else {
              o.onSetActiveModal(null);
            }
          } else if (
            !o.activeModal &&
            !o.clashShopOpen &&
            (o.mode === 'LOBBY' || o.mode === 'LONEWOLF')
          ) {
            sfx.click();
            if (o.onToggleEmoteWheel) o.onToggleEmoteWheel();
            else o.onSetActiveModal('emote_wheel');
          }
        }

        // Global Start / Options handling
        if (justStart && !o.loadingVisible) {
          if (o.activeModal === 'emote_wheel') {
            sfx.click();
            if (o.onCloseEmoteWheel) o.onCloseEmoteWheel();
            else o.onSetActiveModal(null);
          } else if (o.activeModal) {
            sfx.click();
            o.onSetActiveModal(null);
          } else if (o.clashShopOpen && o.mode === 'LONEWOLF') {
            sfx.click();
            o.onToggleClashShop?.();
          } else if (o.mode !== 'LOBBY' && !o.hasMatchResult) {
            sfx.click();
            o.onTogglePause();
          } else if (o.mode === 'LOBBY') {
            o.onLaunchSelectedMode();
          }
        }

        // UI Navigation & Modal Control when in Lobby, Clash Shop, or any Overlay/Modal
        if (scope) {
          // Inside emote_wheel, Right Stick / Left Stick radial aiming runs inside EmoteWheel directly
          if (scope !== 'emote_wheel') {
            const dir = readMenuDirection(snap);
            const rep = stepMenuRepeat(repeatRef.current, dir, dt);
            repeatRef.current = rep.state;
            if (rep.triggerDir) {
              stepUiNavigation(rep.triggerDir, scope);
            }
          } else {
            repeatRef.current = { dir: null, holdTime: 0, repeatAccum: 0 };
          }

          // Smooth Right-Stick scrolling inside modals (.arena-scroll)
          if (
            Math.abs(snap.ry) > 0.08 &&
            (scope === 'shop' ||
              scope === 'closet' ||
              scope === 'missions' ||
              scope === 'leaderboard' ||
              scope === 'settings' ||
              scope === 'clash_shop')
          ) {
            const scrollers = document.querySelectorAll<HTMLElement>(`[data-gp-scope="${scope}"] .arena-scroll`);
            scrollers.forEach((sc) => {
              if (sc.scrollHeight > sc.clientHeight + 4) {
                sc.scrollTop += snap.ry * dt * 640;
              }
            });
          }

          // Confirm / Activate focused control with South button (A / Cross)
          if (justSouth) {
            const wheelTarget =
              scope === 'emote_wheel'
                ? document.querySelector<HTMLElement>(
                    '[data-gp-scope="emote_wheel"] button[data-gp-active="true"]'
                  )
                : null;
            const target =
              wheelTarget ||
              (focusedElRef.current && document.body.contains(focusedElRef.current)
                ? focusedElRef.current
                : null) ||
              pickDefaultFocus(scope);
            if (target) {
              applyVisualFocus(target);
              if (target instanceof HTMLInputElement && target.type === 'text') {
                target.focus();
              } else {
                target.click();
              }
            }
          }

          // Back / Close with East button (B / Circle), or Back/North while Clash Shop is open
          if (justEast || (scope === 'clash_shop' && (justBack || justNorth))) {
            if (o.activeModal === 'emote_wheel') {
              sfx.click();
              if (o.onCloseEmoteWheel) o.onCloseEmoteWheel();
              else o.onSetActiveModal(null);
            } else if (o.activeModal) {
              sfx.click();
              o.onSetActiveModal(null);
            } else if (scope === 'clash_shop') {
              sfx.click();
              o.onToggleClashShop?.();
            } else if (o.paused && o.mode !== 'LOBBY' && !o.hasMatchResult) {
              sfx.click();
              o.onResumePause();
            } else if (o.hasMatchResult) {
              sfx.click();
              o.onReturnToLobby();
            }
          }

          // Bumpers (LB / RB): switch Vault/Settings/Squad/Shop tabs or cycle Lobby modes smoothly
          if (justLb || justRb) {
            const delta = justRb ? 1 : -1;
            if (scope === 'closet') {
              const curIdx = SHOP_TABS.findIndex((t) => t.cat === o.vaultCat);
              const nextIdx = (curIdx + delta + SHOP_TABS.length) % SHOP_TABS.length;
              sfx.click();
              o.onChangeVaultCat(SHOP_TABS[nextIdx].cat);
              window.requestAnimationFrame(() => {
                const def = pickDefaultFocus(scope);
                if (def) applyVisualFocus(def);
              });
            } else if (scope === 'settings' || scope === 'squad' || scope === 'shop') {
              const tabs = Array.from(
                document.querySelectorAll<HTMLElement>(
                  `[data-gp-scope="${scope}"] button[role="tab"], [data-gp-scope="${scope}"] [data-gp-tab]`
                )
              );
              if (tabs.length >= 2) {
                const curTabIdx = Math.max(
                  0,
                  tabs.findIndex(
                    (el) =>
                      el.getAttribute('aria-selected') === 'true' ||
                      el.dataset.gpTabActive === 'true'
                  )
                );
                const nextTab = tabs[(curTabIdx + delta + tabs.length) % tabs.length];
                sfx.click();
                nextTab.click();
                window.requestAnimationFrame(() => {
                  const def = pickDefaultFocus(scope);
                  if (def) applyVisualFocus(def);
                });
              }
            } else if (scope === 'lobby') {
              sfx.click();
              o.onCycleLobbyMode(delta as -1 | 1);
            }
          }

          // Quick Lobby shortcuts: Y -> Shop, X -> Closet
          if (scope === 'lobby') {
            if (justNorth) {
              sfx.click();
              o.onSetActiveModal('shop');
            } else if (justWest) {
              sfx.click();
              o.onSetActiveModal('closet');
            }
          }
        } else {
          repeatRef.current = { dir: null, holdTime: 0, repeatAccum: 0 };
        }

        prev.south = snap.buttons.south;
        prev.east = snap.buttons.east;
        prev.west = snap.buttons.west;
        prev.north = snap.buttons.north;
        prev.lb = snap.buttons.lb;
        prev.rb = snap.buttons.rb;
        prev.start = snap.buttons.start;
        prev.back = snap.buttons.back;
        prev.r3 = snap.buttons.r3;
      } else {
        repeatRef.current = { dir: null, holdTime: 0, repeatAccum: 0 };
        prev.south = false;
        prev.east = false;
        prev.west = false;
        prev.north = false;
        prev.lb = false;
        prev.rb = false;
        prev.start = false;
        prev.back = false;
        prev.r3 = false;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
    window.addEventListener('pointerdown', onUserPointerOrTouch, { passive: true });
    window.addEventListener('mousemove', onUserPointerOrTouch, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      window.removeEventListener('pointerdown', onUserPointerOrTouch);
      window.removeEventListener('mousemove', onUserPointerOrTouch);
      clearVisualFocus();
    };
  }, []);

  return gamepadInfo;
}
