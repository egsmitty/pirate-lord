import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** What phones can do differs, and plain http allows less. Everything here may quietly do nothing. */

/** iPhones have no vibration on the web; the glowing hand has to be enough there. */
export function buzz(): void {
  try {
    navigator.vibrate?.(90);
  } catch {
    // Not allowed before the first tap.
  }
}

export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Keeps the screen on while the table is open (needs https). */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const hold = async () => {
      if (document.hidden || !('wakeLock' in navigator)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (over) void lock.release();
      } catch {
        // Low battery, or not allowed: the phone just locks as usual.
      }
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release().catch(() => {});
    };
  }, []);
}

/** Safari ignores the "no zoom" setting, so pinching is refused by hand. */
export function refuseZoom(): void {
  for (const type of ['gesturestart', 'gesturechange'])
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
}

/** How much to enlarge the game. Phones get 1; a tablet or a computer shows one big phone. */
export function scaleFor({ width, height }: Size): number {
  const scale =
    width > height ? Math.min(width / 780, height / 410) : Math.min(width / 430, height / 700);
  // The biggest phones are close to that size, and are left alone.
  return scale < 1.12 ? 1 : Math.round(scale * 100) / 100;
}

export function fitScreen(): void {
  const fit = () => {
    // A keyboard on the screen takes away height, but must not shrink what is being typed in.
    if (document.activeElement instanceof HTMLInputElement) return;
    const { innerWidth: width, innerHeight: height } = window;
    document.documentElement.style.setProperty('--scale', String(scaleFor({ width, height })));
  };
  fit();
  window.addEventListener('resize', fit);
  document.addEventListener('focusout', () => setTimeout(fit, 300));
}

export interface Size {
  width: number;
  height: number;
}

/** The size of an element, kept up to date through rotation and shrinking toolbars. */
export function useSize<T extends HTMLElement>(): [RefObject<T | null>, Size] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/** Chrome on Android (https only) offers a real install button. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let installEvent: InstallEvent | null = null;
export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as InstallEvent;
  });
}
export const canInstall = (): boolean => installEvent !== null;
export const install = (): void => void installEvent?.prompt();
export const isInstalled = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || 'standalone' in navigator
    ? matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true
    : false;
export const isApple = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
