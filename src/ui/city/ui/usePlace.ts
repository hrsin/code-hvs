import { useEffect, useRef, type RefObject } from 'react';
import type { Spot } from '@core/city/place';
import { useSceneFrame } from './scene';

const SIDES = ['x', 'y', 'w', 'h'] as const;

/**
 * Each frame in which the scene says where this section's thing stands on the page, `put` may move what goes by it.
 * With nothing said, in flight for one, all stays as it was. `held`: leave it be for now. The section also gets the
 * spot as --spot-x, -y, -w and -h, in px.
 */
export function usePlace(
  el: RefObject<HTMLElement | null>,
  at: number,
  put: (spot: Spot, el: HTMLElement) => void,
  held?: () => boolean,
): void {
  const last = useRef('');
  useSceneFrame((f) => {
    const node = el.current;
    if (!node || f.active !== at || !f.spot || held?.()) return;
    const spot = f.spot;
    // half a pixel nobody sees, and a style that has not changed costs nothing
    const now = SIDES.map((k) => Math.round(spot[k] * 2) / 2).join();
    if (now !== last.current) {
      last.current = now;
      const section = node.closest('section');
      for (const k of SIDES) section?.style.setProperty(`--spot-${k}`, `${spot[k].toFixed(1)}px`);
    }
    put(spot, node);
  });
  useEffect(() => {
    const section = el.current?.closest('section');
    return () => SIDES.forEach((k) => section?.style.removeProperty(`--spot-${k}`));
  }, [el]);
}

/** The page the plates stand on: without the scroll bar, and without what lies along its foot. */
export function pageView(): { w: number; h: number } {
  const bar = document.querySelector<HTMLElement>('.consent:not([hidden])');
  const { clientWidth: w } = document.documentElement;
  return { w, h: bar ? bar.getBoundingClientRect().top : innerHeight };
}
