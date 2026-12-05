/**
 * Smooth scroll (Brief §8.3): one Lenis instance driven by the GSAP ticker and feeding
 * ScrollTrigger, so scroll-linked timelines and smooth scroll share a single rAF.
 * Not created under reduced motion or without a fine pointer (touch devices keep native
 * momentum scroll, which Lenis would fight). Pauses while the page scroll is locked and tears
 * itself down if the user switches to reduced motion mid-session.
 */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { hasFinePointer } from '../utils/media';
import { SCROLL_LOCK_EVENT } from '../utils/scrollLock';
import { onReducedMotionChange, prefersReducedMotion } from './reducedMotion';
import { dur } from './easing';

export interface SmoothScroll {
  readonly lenis: Lenis;
  /** Jump without easing, after re-measuring the page (route swap: adopt the router's position). */
  jumpTo(y: number): void;
  destroy(): void;
}

let current: SmoothScroll | null = null;

/** Whether smooth scroll should run in this environment right now. */
export function shouldSmoothScroll(): boolean {
  return !prefersReducedMotion() && hasFinePointer();
}

/** Create (or return) the shared instance; null when smooth scroll should not run. */
export function createSmoothScroll(): SmoothScroll | null {
  if (current) return current;
  if (!shouldSmoothScroll()) return null;

  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({
    autoRaf: false,
    // Same feel as the token "cinematic" curve without overshoot; stays under 1s.
    duration: dur('cinematic') + dur('base'),
    // In-page links: the router (native jump) or the scrollTo behavior; never both.
    anchors: false,
    smoothWheel: true,
  });
  const onScroll = () => ScrollTrigger.update();
  const tick = (time: number) => lenis.raf(time * 1000);
  lenis.on('scroll', onScroll);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  const onLock = (e: Event) => {
    const locked = (e as CustomEvent<{ locked: boolean }>).detail?.locked;
    if (locked) lenis.stop();
    else lenis.start();
  };
  document.addEventListener(SCROLL_LOCK_EVENT, onLock);

  const stopWatching = onReducedMotionChange(
    (reduced) => {
      if (reduced) instance.destroy();
    },
    { immediate: false },
  );

  const instance: SmoothScroll = {
    lenis,
    jumpTo: (y) => {
      // Re-measure first: after a route swap Lenis still holds the old page's scroll limit and
      // would clamp to it (Back to a long page then landed at the short page's bottom).
      lenis.resize();
      lenis.scrollTo(y, { immediate: true, force: true });
    },
    destroy: () => {
      if (current !== instance) return;
      current = null;
      stopWatching();
      document.removeEventListener(SCROLL_LOCK_EVENT, onLock);
      gsap.ticker.remove(tick);
      lenis.off('scroll', onScroll);
      lenis.destroy();
    },
  };
  current = instance;
  return instance;
}

export function getSmoothScroll(): SmoothScroll | null {
  return current;
}

export function destroySmoothScroll(): void {
  current?.destroy();
}
