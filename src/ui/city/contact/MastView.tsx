import { useEffect, useRef, type RefObject } from 'react';
import { createMast, type Mast } from '@core/city/contact/mast';

/** The mast's canvas. `mast` is there to call while it stands; without WebGL it stays null and nothing is drawn. */
export function MastView({
  mast,
  valid,
  day,
}: {
  mast: RefObject<Mast | null>;
  valid: boolean[];
  day: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    try {
      mast.current = createMast(canvas.current!, day);
    } catch {
      return; // the form doesn't need it
    }
    return () => {
      mast.current?.dispose();
      mast.current = null;
    };
  }, [mast, day]);
  useEffect(() => mast.current?.set(valid), [mast, valid, day]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
