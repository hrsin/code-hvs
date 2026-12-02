/**
 * Reference-counted page scroll lock (mobile menu, future overlays). Sets `data-scroll-lock` on
 * <html>; CSS hides overflow there while `scrollbar-gutter: stable` keeps the gutter, so locking
 * never shifts layout. Smooth-scroll engines listen for SCROLL_LOCK_EVENT to pause.
 */
import type { Cleanup } from '../behaviors/types';

export const SCROLL_LOCK_ATTR = 'data-scroll-lock';
export const SCROLL_LOCK_EVENT = 'hvs:scroll-lock';

let holders = 0;

function apply(locked: boolean): void {
  document.documentElement.toggleAttribute(SCROLL_LOCK_ATTR, locked);
  document.dispatchEvent(new CustomEvent(SCROLL_LOCK_EVENT, { detail: { locked } }));
}

/** Lock page scroll; the returned release is idempotent. Locks nest. */
export function lockScroll(): Cleanup {
  holders += 1;
  if (holders === 1) apply(true);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) apply(false);
  };
}

export function isScrollLocked(): boolean {
  return holders > 0;
}
