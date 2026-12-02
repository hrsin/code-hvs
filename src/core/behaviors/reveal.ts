/**
 * reveal: fade/slide the element in when it scrolls into view (IntersectionObserver).
 * Content is only hidden once JS runs (`data-reveal="hidden"`), so no-JS and reduced-motion
 * users always see it; switching to reduced motion mid-session reveals immediately.
 * Uses opacity + translate only, so layout never shifts. Opts: once (true), threshold (0.15),
 * delay ms (0, for staggering siblings).
 */
import { onReducedMotionChange, prefersReducedMotion } from '../motion/reducedMotion';
import { bool, num } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'reveal';
export const STATE_ATTR = 'data-reveal';

export interface RevealOpts {
  once: boolean;
  threshold: number;
  delay: number;
}

export function attach(el: HTMLElement, opts: Partial<RevealOpts> = {}): Cleanup {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return noop;
  const once = bool(opts.once, true);
  const delay = num(opts.delay, 0, 0, 2000);

  el.setAttribute(STATE_ATTR, 'hidden');
  if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`);

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          el.setAttribute(STATE_ATTR, 'shown');
          if (once) io.unobserve(el);
        } else if (!once) {
          el.setAttribute(STATE_ATTR, 'hidden');
        }
      }
    },
    { threshold: num(opts.threshold, 0.15, 0, 1), rootMargin: '0px 0px -10% 0px' },
  );
  io.observe(el);

  const offMotion = onReducedMotionChange(
    (reduced) => {
      if (!reduced) return;
      io.disconnect();
      el.setAttribute(STATE_ATTR, 'shown');
    },
    { immediate: false },
  );

  return () => {
    io.disconnect();
    offMotion();
    el.removeAttribute(STATE_ATTR);
    el.style.removeProperty('--reveal-delay');
  };
}
