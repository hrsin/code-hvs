import { useEffect, useRef } from 'react';
import { brushCopy } from './overlayTwin';
import { useEngine, useSceneFrame } from './scene';
import './brushCopy.css';

/** The day/night brush over the overlay's words and panels (the engine paints the scene). Needs a mouse. */
export function BrushCopy() {
  const engine = useEngine();
  const copy = useRef<ReturnType<typeof brushCopy> | null>(null);
  useEffect(() => {
    if (!engine || !matchMedia('(any-hover: hover) and (any-pointer: fine)').matches) return;
    copy.current = brushCopy(engine);
    return () => {
      copy.current?.stop();
      copy.current = null;
    };
  }, [engine]);
  useSceneFrame(() => copy.current?.update());
  return null;
}
