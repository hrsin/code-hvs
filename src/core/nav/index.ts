/**
 * Nav controller: composes the mobile menu, hide-on-scroll state and the active-route indicator
 * for a header rendered with the data hooks below. Mount once (the header is persisted across
 * view transitions) and call `setActive(pathname)` after every navigation.
 *
 * Hooks: `[data-nav-toggle]`, `[data-nav-menu]`, `[data-nav-link]` (any number of copies of a
 * link), `[data-nav-track]` (positioned list wrapper) with `[data-nav-indicator]` inside it.
 */
import type { Cleanup } from '../behaviors/types';
import { requestFrame } from '../utils/raf';
import { matchActive } from './activeLink';
import { createMenu, type MenuController } from './menu';
import { attachScrollState } from './scrollState';

export { matchActive, normalizePath } from './activeLink';
export { nextScrollState, initialScrollState, DEFAULT_NAV_SCROLL } from './scrollState';
export { createMenu } from './menu';

export const DESKTOP_NAV_QUERY = '(min-width: 48rem)';

export interface NavController {
  setActive(pathname: string): void;
  closeMenu(opts?: { restoreFocus?: boolean }): void;
  /** re-sync scroll state after a route swap */
  refresh(): void;
  menu: MenuController | null;
  destroy(): void;
}

export function createNav(root: HTMLElement): NavController {
  const toggle = root.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  const panel = root.querySelector<HTMLElement>('[data-nav-menu]');
  const track = root.querySelector<HTMLElement>('[data-nav-track]');
  const indicator = root.querySelector<HTMLElement>('[data-nav-indicator]');
  const cleanups: Cleanup[] = [];

  const menu = toggle && panel ? createMenu({ root, toggle, panel }) : null;
  if (menu) cleanups.push(menu.destroy);

  const scroll = attachScrollState(
    root,
    () => (menu?.isOpen() ?? false) || root.contains(document.activeElement),
  );
  cleanups.push(scroll.cleanup);

  const links = () => [...root.querySelectorAll<HTMLAnchorElement>('[data-nav-link]')];

  const placeIndicator = () => {
    if (!track || !indicator) return;
    const active = track.querySelector<HTMLElement>('[data-nav-link][aria-current="page"]');
    if (!active || active.offsetWidth === 0) {
      indicator.dataset.active = 'false';
      return;
    }
    indicator.style.setProperty('--ind-x', `${active.offsetLeft}px`);
    indicator.style.setProperty('--ind-w', `${active.offsetWidth}px`);
    indicator.dataset.active = 'true';
    // First placement jumps into place; later ones slide (CSS transitions only once ready).
    if (!indicator.dataset.ready) requestFrame(() => (indicator.dataset.ready = 'true'));
  };

  const setActive = (pathname: string) => {
    const all = links();
    const hrefs = [...new Set(all.map((a) => a.getAttribute('href') ?? ''))];
    const current = matchActive(pathname, hrefs);
    for (const a of all) {
      if (current !== null && a.getAttribute('href') === current) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    }
    placeIndicator();
  };

  if (track && typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => placeIndicator());
    ro.observe(track);
    cleanups.push(() => ro.disconnect());
  }
  // Web fonts change link widths after first layout.
  void document.fonts?.ready?.then(placeIndicator);

  // Leaving the mobile breakpoint with the menu open would leave the page inert.
  if (menu && typeof window.matchMedia === 'function') {
    const mql = window.matchMedia(DESKTOP_NAV_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) menu.close({ restoreFocus: false });
    };
    mql.addEventListener('change', onChange);
    cleanups.push(() => mql.removeEventListener('change', onChange));
  }

  return {
    setActive,
    closeMenu: (opts) => menu?.close(opts),
    refresh: scroll.refresh,
    menu,
    destroy: () => cleanups.splice(0).forEach((c) => c()),
  };
}
