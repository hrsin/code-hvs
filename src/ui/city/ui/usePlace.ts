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

let view: { w: number; h: number } | null = null;
let watched = false;
/** Measuring lays the page out, and the plates ask in every frame: so only after something that can change it. */
function watch(bar: HTMLElement | null): void {
  watched = true;
  const forget = () => void (view = null);
  addEventListener('resize', forget);
  new ResizeObserver(forget).observe(document.documentElement); // a scroll bar comes or goes
  if (!bar) return;
  new ResizeObserver(forget).observe(bar);
  new MutationObserver(forget).observe(bar, { attributes: true, attributeFilter: ['hidden'] });
}

/** The page the plates stand on: without the scroll bar, and without what lies along its foot. */
export function pageView(): { w: number; h: number } {
  if (view) return view;
  const bar = document.querySelector<HTMLElement>('.consent');
  if (!watched) watch(bar);
  // offsetTop: where it comes to rest, not where it is on its way in
  view = {
    w: document.documentElement.clientWidth,
    h: bar && !bar.hidden ? bar.offsetTop : innerHeight,
  };
  return view;
}
