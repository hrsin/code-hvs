/**
 * scrollTo: an in-page link (`href="#id"`) that scrolls smoothly to its target and then moves
 * focus there (keyboard and screen-reader users land where they asked to go). Uses the shared
 * Lenis instance when smooth scroll is running, native smooth scroll otherwise, and jumps
 * instantly under reduced motion. Handles the click itself so the router and Lenis never both
 * try to scroll. Opts: none (the target comes from the href).
 */
import { getSmoothScroll } from '../motion/lenis';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { noop, type Cleanup } from './types';

export const name = 'scrollTo';

export function attach(el: HTMLElement): Cleanup {
  const href = el.getAttribute('href') ?? '';
  if (!href.startsWith('#') || href.length < 2) return noop;
  const id = decodeURIComponent(href.slice(1));

  const focusTarget = (target: HTMLElement) => {
    if (!target.hasAttribute('tabindex') && !target.matches('a, button, input, select, textarea')) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
  };

  const onClick = (e: MouseEvent) => {
    const target = document.getElementById(id);
    if (!target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    // Honour scroll-margin (targets clear the fixed nav), never above the page top.
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - margin);
    const smooth = getSmoothScroll();
    if (smooth && !prefersReducedMotion()) {
      smooth.lenis.scrollTo(y, { onComplete: () => focusTarget(target) });
      return;
    }
    window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    focusTarget(target);
  };

  el.addEventListener('click', onClick);
  return () => el.removeEventListener('click', onClick);
}
