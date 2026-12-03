/**
 * Scrolling to an in-page target (Brief §8.3): lands below the fixed nav (the target's
 * `scroll-margin-top`), uses the shared Lenis instance when smooth scroll runs, native smooth
 * scroll otherwise, and jumps under reduced motion. Then moves focus to the target so keyboard
 * and screen-reader users land where they asked to go. Used by the `scrollTo` behavior and by
 * the shell when a route is entered with a `#hash`.
 */
import { getSmoothScroll } from './lenis';
import { prefersReducedMotion } from './reducedMotion';

/** The element a `#hash` names (decoded), or null. */
export function hashTarget(hash: string): HTMLElement | null {
  if (hash.length < 2 || !hash.startsWith('#')) return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null; // malformed escape in a hand-typed URL
  }
}

/** Page Y that puts the target just below the nav (its scroll-margin), never above the top. */
export function targetTop(target: HTMLElement): number {
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  return Math.max(0, target.getBoundingClientRect().top + window.scrollY - margin);
}

export function focusTarget(target: HTMLElement): void {
  if (!target.hasAttribute('tabindex') && !target.matches('a, button, input, select, textarea')) {
    target.setAttribute('tabindex', '-1');
  }
  target.focus({ preventScroll: true });
}

export interface ScrollToTargetOpts {
  /** Ease there (default true; reduced motion always jumps). */
  smooth?: boolean;
  /** Move focus to the target afterwards (default true). */
  focus?: boolean;
}

/** Scroll to the target; resolves once it has arrived (and focus has moved). */
export function scrollToTarget(
  target: HTMLElement,
  { smooth = true, focus = true }: ScrollToTargetOpts = {},
): Promise<void> {
  const y = targetTop(target);
  const animate = smooth && !prefersReducedMotion();
  const done = () => {
    if (focus) focusTarget(target);
  };
  const lenis = getSmoothScroll()?.lenis;
  if (lenis) {
    return new Promise((resolve) => {
      lenis.scrollTo(y, {
        immediate: !animate,
        force: true,
        onComplete: () => {
          done();
          resolve();
        },
      });
    });
  }
  window.scrollTo({ top: y, behavior: animate ? 'smooth' : 'instant' });
  done();
  return Promise.resolve();
}
