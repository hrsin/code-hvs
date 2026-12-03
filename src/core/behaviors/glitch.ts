/**
 * glitch: a brief RGB-split burst on hover/focus. Each burst is a single flash (`data-fx-glitch`
 * drives the `fx-glitch` keyframes in behaviors.css), and bursts are spaced at least
 * 1000/3 ms apart, so it never exceeds 3 flashes per second (WCAG 2.3.1, Brief §15).
 * No-op under reduced motion or when disabled. Opts: gap ms (min 334); onReveal (false; true adds
 * one burst the first time the element scrolls into view, the "glitch-reveal" of landing cards).
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { bool, isDisabled, num } from './opts';
import type { Cleanup } from './types';

export const name = 'glitch';
export const ACTIVE_ATTR = 'data-fx-glitch';
/** Minimum spacing between flashes: 3 per second at most. */
export const MIN_GAP_MS = Math.ceil(1000 / 3);

export interface GlitchOpts {
  gap: number;
  onReveal: boolean;
}

export function attach(el: HTMLElement, opts: Partial<GlitchOpts> = {}): Cleanup {
  const gap = num(opts.gap, 600, MIN_GAP_MS, 10_000);
  let last = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const burst = () => {
    if (prefersReducedMotion() || isDisabled(el)) return;
    const now = performance.now();
    if (now - last < gap) return;
    last = now;
    el.setAttribute(ACTIVE_ATTR, 'on');
    clearTimeout(timer);
    timer = setTimeout(() => el.removeAttribute(ACTIVE_ATTR), durMs.base);
  };

  el.addEventListener('pointerenter', burst);
  el.addEventListener('focusin', burst);
  let io: IntersectionObserver | undefined;
  if (bool(opts.onReveal, false) && typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io?.disconnect();
        burst();
      },
      { threshold: 0.3 },
    );
    io.observe(el);
  }
  return () => {
    io?.disconnect();
    el.removeEventListener('pointerenter', burst);
    el.removeEventListener('focusin', burst);
    clearTimeout(timer);
    el.removeAttribute(ACTIVE_ATTR);
  };
}
