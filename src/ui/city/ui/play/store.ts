import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { PlayInfo } from '@core/city/engine/Engine';

// Is the visitor on the page, in the car, or behind the camera? The city reports it, in flight on every frame: the
// mode re-renders what depends on it, the rest goes straight to the elements that show it.

let info: PlayInfo = { mode: 'scroll', speed: 0 };
/** Flying was tried just now, and this computer is too slow for it. */
let slow = false;
const frames = new Set<(i: PlayInfo) => void>();
const modes = new Set<() => void>();

/** Called by App with whatever the city reports. */
export function emitPlay(next: PlayInfo): void {
  const turned = next.mode !== info.mode || (!slow && !!next.slow);
  if (next.slow) slow = true;
  info = next;
  if (turned) modes.forEach((l) => l());
  frames.forEach((l) => l(next));
}

/** The latest report. */
export const playInfo = () => info;
const playMode = () => info.mode;
const onMode = (l: () => void) => {
  modes.add(l);
  return () => void modes.delete(l);
};
export const usePlayMode = () => useSyncExternalStore(onMode, playMode);
export const useTooSlow = () =>
  useSyncExternalStore(
    onMode,
    () => slow,
    () => false,
  );

/** Run `fn` on every report. The latest `fn` is always used. */
export function usePlayFrame(fn: (i: PlayInfo) => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const l = (i: PlayInfo) => ref.current(i);
    frames.add(l);
    return () => void frames.delete(l);
  }, []);
}
