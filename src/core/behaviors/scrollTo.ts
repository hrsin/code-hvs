/**
 * scrollTo: an in-page link (`href="#id"`) that scrolls smoothly to its target and then moves
 * focus there (`motion/hashScroll`: below the nav, Lenis or native, a jump under reduced
 * motion). Handles the click itself so the router and Lenis never both try to scroll.
 * Opts: none (the target comes from the href).
 */
import { hashTarget, scrollToTarget } from '../motion/hashScroll';
import { noop, type Cleanup } from './types';

export const name = 'scrollTo';

export function attach(el: HTMLElement): Cleanup {
  const href = el.getAttribute('href') ?? '';
  if (!href.startsWith('#') || href.length < 2) return noop;

  const onClick = (e: MouseEvent) => {
    const target = hashTarget(href);
    if (!target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    void scrollToTarget(target);
  };

  el.addEventListener('click', onClick);
  return () => el.removeEventListener('click', onClick);
}
