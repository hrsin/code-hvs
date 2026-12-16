// Extension point for UI components that live on top of the 3D scene.
//
//   useSceneFrame((f) => { el.style.opacity = String(f.opacities[2]) })   // per-frame, no re-render
//   const engine = useEngine()                                          // scrollToSection, jumpTo…
//
// Per-frame values arrive through a plain subscription so a component can write styles
// directly (like the built-in panels do) instead of re-rendering 60–165 times a second.

import { createContext, useContext, useEffect, useRef } from 'react';
import type { EngineHandle, FrameInfo } from '@core/city/engine/Engine';

type Listener = (f: FrameInfo) => void;
const listeners = new Set<Listener>();

/** Called by App once per engine frame. */
export function emitFrame(f: FrameInfo): void {
  for (const l of listeners) l(f);
}

/** Run `fn` every rendered frame with the scroll/section state. The latest `fn` is always used. */
export function useSceneFrame(fn: Listener): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const l: Listener = (f) => ref.current(f);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
}

/** True when there is no 3D: the sections stand one under another over a still picture. */
export const FlatContext = createContext(false);
export const useFlat = () => useContext(FlatContext);

export const EngineContext = createContext<EngineHandle | null>(null);

/** The running engine, or null while it boots. */
export function useEngine(): EngineHandle | null {
  return useContext(EngineContext);
}
