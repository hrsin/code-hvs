/**
 * The ScrollTrigger-backed `ScrollDriver` for `createScrollScene`: one trigger spanning the page
 * (so Lenis, native scroll and later pins all feed it) and the global `refresh` event for layout.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { ScrollDriver } from './scrollScene';

export function scrollTriggerDriver(): ScrollDriver {
  gsap.registerPlugin(ScrollTrigger);
  return {
    scroll: () => window.scrollY,
    metrics: () => ({
      viewport: window.innerHeight,
      maxScroll: ScrollTrigger.maxScroll(window),
    }),
    listen(onScroll, onRefresh) {
      const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: onScroll });
      // Fires after every trigger (including later pins) has re-measured.
      ScrollTrigger.addEventListener('refresh', onRefresh);
      return () => {
        ScrollTrigger.removeEventListener('refresh', onRefresh);
        trigger.kill();
      };
    },
  };
}
