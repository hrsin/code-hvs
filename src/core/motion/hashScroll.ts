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

/** The y translation of a computed `transform` (matrix / matrix3d), 0 for none or anything else. */
export function matrixShiftY(transform: string): number {
  const m = /^matrix(3d)?\((.+)\)$/.exec(transform.trim());
  if (!m) return 0;
  const v = m[2]!.split(',').map(parseFloat);
  return (m[1] ? v[13] : v[5]) || 0;
}

/**
 * How far transforms on `el` and its ancestors move it right now. A scroll reveal still in its
 * "before" state (e.g. translateY(24px)) would otherwise be aimed at, then slide away as it plays,
 * leaving the target short of the nav line (phase 10 T5, seen on phones).
 */
function transformShift(el: Element): number {
  let dy = 0;
  for (let n: Element | null = el; n; n = n.parentElement) {
    const cs = getComputedStyle(n);
    dy += matrixShiftY(cs.transform || 'none');
    if (cs.translate && cs.translate !== 'none')
      dy += parseFloat(cs.translate.split(' ')[1] ?? '') || 0;
  }
  return dy;
}

/** Page Y that puts the target just below the nav (its scroll-margin), never above the top. */
export function targetTop(target: HTMLElement): number {
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const top = target.getBoundingClientRect().top - transformShift(target);
  return Math.max(0, top + window.scrollY - margin);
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
