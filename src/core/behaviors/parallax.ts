/**
 * parallax: scroll-linked vertical drift. Offset = distance of the element's centre from the
 * viewport centre × speed, clamped to max px, applied via the `translate` property (no layout
 * shift). Disabled under reduced motion (live: switching it on resets the element).
 * Don't combine with `reveal` on the same element (both own `translate`): wrap one in the other.
 * Opts: speed (-1..1, default -0.15), max px (default 80).
 */
import { onReducedMotionChange, prefersReducedMotion } from '../motion/reducedMotion';
import { clamp } from '../utils/math';
import { cancelFrame, requestFrame } from '../utils/raf';
import { num } from './opts';
import type { Cleanup } from './types';

export const name = 'parallax';

export interface ParallaxOpts {
  speed: number;
  max: number;
}

export function attach(el: HTMLElement, opts: Partial<ParallaxOpts> = {}): Cleanup {
  const speed = num(opts.speed, -0.15, -1, 1);
  const max = num(opts.max, 80, 0, 400);
  let frame = 0;

  const update = () => {
    frame = 0;
    const r = el.getBoundingClientRect();
    const delta = r.top + r.height / 2 - window.innerHeight / 2;
    el.style.translate = `0 ${clamp(delta * speed, -max, max).toFixed(1)}px`;
  };
  const schedule = () => {
    if (!frame && !prefersReducedMotion()) frame = requestFrame(update);
  };

  const offMotion = onReducedMotionChange((reduced) => {
    if (reduced) {
      cancelFrame(frame);
      frame = 0;
      el.style.translate = '';
    } else schedule();
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });

  return () => {
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    offMotion();
    cancelFrame(frame);
    el.style.translate = '';
  };
}
