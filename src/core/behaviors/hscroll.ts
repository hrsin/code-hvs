/**
 * hscroll: a pinned horizontal strip (Brief §8.3, featured projects). On wide screens the element
 * pins while vertical scroll slides its `[data-hscroll-track]` sideways; elsewhere (narrow
 * screens, reduced motion, no JS) the track keeps its normal CSS layout (a stack/grid).
 * `data-hscroll="on"` is set on the element only while the strip is live, so CSS switches the
 * track to a single row only then. Keyboard focus on an off-screen item scrolls the page to the
 * offset that brings it into view. GSAP ScrollTrigger + matchMedia, reverted on cleanup.
 * Opts: media (CSS media query, default '(min-width: 64rem)').
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getSmoothScroll } from '../motion/lenis';
import { cancelFrame, requestFrame } from '../utils/raf';
import { str } from './opts';
import type { Cleanup } from './types';

export const name = 'hscroll';
export const STATE_ATTR = 'data-hscroll';
export const TRACK_SELECTOR = '[data-hscroll-track]';

export interface HscrollOpts {
  media: string;
}

/**
 * Track shift (px, 0..distance) that centres an item in the viewport, clamped to the strip.
 * `left`/`width` are the item's offsets inside the track.
 */
export function shiftForItem(
  left: number,
  width: number,
  viewport: number,
  distance: number,
): number {
  return Math.min(Math.max(left + width / 2 - viewport / 2, 0), Math.max(distance, 0));
}

export function attach(el: HTMLElement, opts: Partial<HscrollOpts> = {}): Cleanup {
  const track = el.querySelector<HTMLElement>(TRACK_SELECTOR);
  if (!track) return () => {};
  gsap.registerPlugin(ScrollTrigger);
  const media = str(opts.media, '(min-width: 64rem)');
  const mm = gsap.matchMedia();
  let trigger: ScrollTrigger | undefined;

  mm.add(`${media} and (prefers-reduced-motion: no-preference)`, () => {
    el.setAttribute(STATE_ATTR, 'on');
    // The track keeps its container's width and lets the row overflow it: the strip slides until
    // the last item's edge meets the container's edge.
    const distance = () => Math.max(track.scrollWidth - track.clientWidth, 0);
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
      },
    });
    trigger = tween.scrollTrigger;
    return () => {
      trigger = undefined;
      el.removeAttribute(STATE_ATTR);
    };
  });

  // Tabbing to a card that is translated off screen: move the page so the strip shows it.
  let pending = 0;
  const onFocus = (e: FocusEvent) => {
    const st = trigger;
    if (!st || !(e.target instanceof HTMLElement)) return;
    const item = e.target.closest<HTMLElement>(`${TRACK_SELECTOR} > *`);
    if (!item) return;
    const distance = Math.max(track.scrollWidth - track.clientWidth, 0);
    if (distance === 0) return;
    const shift = shiftForItem(item.offsetLeft, item.offsetWidth, track.clientWidth, distance);
    const y = st.start + (shift / distance) * (st.end - st.start);
    // Next frame: WebKit runs its own focus scroll after `focusin` and would undo a jump made
    // now (phase 11 CI, WebKit on Linux). Landing a frame later, ours is the last word.
    cancelFrame(pending);
    pending = requestFrame(() => {
      const smooth = getSmoothScroll();
      if (smooth) smooth.jumpTo(y);
      else window.scrollTo(0, y);
    });
  };
  el.addEventListener('focusin', onFocus);

  return () => {
    cancelFrame(pending);
    el.removeEventListener('focusin', onFocus);
    mm.revert();
  };
}
