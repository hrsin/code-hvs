/**
 * Hide-on-scroll-down / show-on-scroll-up nav with a glass background past a threshold
 * (Brief §3). The state machine is pure (`nextScrollState`); `attachScrollState` wires it to
 * window scroll with one rAF-throttled passive listener and mirrors it to data attributes.
 */
import type { Cleanup } from '../behaviors/types';
import { cancelFrame, requestFrame } from '../utils/raf';

export interface NavScrollState {
  lastY: number;
  hidden: boolean;
  scrolled: boolean;
}

export interface NavScrollOpts {
  /** px of scroll before the glass background appears */
  glassAt: number;
  /** never hide above this scroll position */
  hideAfter: number;
  /** ignore direction changes smaller than this (trackpad jitter) */
  delta: number;
}

export const DEFAULT_NAV_SCROLL: NavScrollOpts = { glassAt: 40, hideAfter: 80, delta: 6 };

export const initialScrollState = (y = 0): NavScrollState => ({
  lastY: y,
  hidden: false,
  scrolled: y > DEFAULT_NAV_SCROLL.glassAt,
});

export function nextScrollState(
  prev: NavScrollState,
  y: number,
  opts: NavScrollOpts = DEFAULT_NAV_SCROLL,
): NavScrollState {
  const scrolled = y > opts.glassAt;
  if (y <= opts.hideAfter) return { lastY: y, hidden: false, scrolled };
  const dy = y - prev.lastY;
  if (Math.abs(dy) < opts.delta) return { ...prev, scrolled };
  return { lastY: y, hidden: dy > 0, scrolled };
}

/**
 * Mirror the state to `data-nav-hidden` / `data-nav-scrolled` on `el`. `isPinned()` forces the
 * nav visible (menu open, keyboard focus inside the nav).
 */
export function attachScrollState(
  el: HTMLElement,
  isPinned: () => boolean,
  opts: NavScrollOpts = DEFAULT_NAV_SCROLL,
): { refresh: () => void; cleanup: Cleanup } {
  let state = initialScrollState(window.scrollY);
  let frame = 0;

  const render = () => {
    el.dataset.navHidden = String(state.hidden && !isPinned());
    el.dataset.navScrolled = String(state.scrolled);
  };
  const update = () => {
    frame = 0;
    state = nextScrollState(state, window.scrollY, opts);
    render();
  };
  const onScroll = () => {
    if (!frame) frame = requestFrame(update);
  };
  // Keyboard users tabbing into a hidden nav must see it.
  const onFocusIn = () => render();

  window.addEventListener('scroll', onScroll, { passive: true });
  el.addEventListener('focusin', onFocusIn);
  render();

  return {
    // Re-read position after a route swap (scroll was reset or restored).
    refresh: () => {
      state = initialScrollState(window.scrollY);
      render();
    },
    cleanup: () => {
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('focusin', onFocusIn);
      if (frame) cancelFrame(frame);
    },
  };
}
