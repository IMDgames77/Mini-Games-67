export type DevLogLevel = 'info' | 'warn' | 'error';

export interface DevLogEntry {
  id: number;
  ts: string;
  level: DevLogLevel;
  source: string;
  message: string;
}

const MAX_DEV_LOGS = 180;
let seq = 1;
const entries: DevLogEntry[] = [];
const listeners = new Set<() => void>();
let consoleHooked = false;

function formatTime(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function pushDevLog(level: DevLogLevel, source: string, message: string): void {
  const cleanMsg = String(message ?? '').slice(0, 600);
  entries.unshift({
    id: seq++,
    ts: formatTime(),
    level,
    source: source.slice(0, 24),
    message: cleanMsg,
  });
  if (entries.length > MAX_DEV_LOGS) {
    entries.length = MAX_DEV_LOGS;
  }
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Never break logging
    }
  });
}

export function getDevLogs(): readonly DevLogEntry[] {
  return entries;
}

export function clearDevLogs(): void {
  entries.length = 0;
  listeners.forEach((fn) => fn());
}

export function subscribeDevLogs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function installDevConsoleCapture(): void {
  if (consoleHooked || typeof window === 'undefined') return;
  consoleHooked = true;
  const origWarn = console.warn.bind(console);
  const origError = console.error.bind(console);

  console.warn = (...args: unknown[]) => {
    const text = args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ');
    if (text && !text.includes('React DevTools')) {
      pushDevLog('warn', 'console', text);
    }
    origWarn(...args);
  };

  console.error = (...args: unknown[]) => {
    const text = args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ');
    if (text) {
      pushDevLog('error', 'console', text);
    }
    origError(...args);
  };

  window.addEventListener('error', (ev) => {
    pushDevLog('error', 'window', ev.message || 'Runtime error');
  });

  window.addEventListener('unhandledrejection', (ev) => {
    const reason = ev.reason instanceof Error ? ev.reason.message : String(ev.reason ?? 'Promise rejection');
    pushDevLog('error', 'promise', reason);
  });
}
