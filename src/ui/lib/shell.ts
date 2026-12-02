/**
 * Astro adapter for the persistent shell: boots once per full page load and wires the
 * view-transition lifecycle to the framework-free controllers in `src/core`. A framework port
 * rewrites only this file (and the .astro markup).
 */
import { createNav, type NavController } from '@core/nav';
import { createSmoothScroll, getSmoothScroll } from '@core/motion/lenis';
import { runLoader, windowLoadSource } from '@core/motion/loaderController';
import { bootBehaviors } from './bootBehaviors';

let booted = false;
let nav: NavController | null = null;

export function bootShell(): void {
  if (booted) return;
  booted = true;

  const header = document.getElementById('site-header');
  if (header) {
    nav = createNav(header);
    nav.setActive(location.pathname);
  }

  // The swap copies <html> attributes from the incoming document (class="no-js"), which would
  // drop runtime classes (`js`, Lenis state). Carry them over before the swap.
  document.addEventListener('astro:before-swap', (e) => {
    const next = e.newDocument.documentElement.classList;
    const keep = [...document.documentElement.classList].filter((c) => c !== 'no-js');
    next.remove('no-js');
    next.add(...keep);
    // The boot loader belongs to full page loads only.
    e.newDocument.querySelector('[data-loader]')?.remove();
  });
  document.addEventListener('astro:after-swap', () => {
    document.documentElement.classList.replace('no-js', 'js');
    // The router reset or restored scroll natively; Lenis must adopt it, not ease back.
    getSmoothScroll()?.jumpTo(window.scrollY);
    nav?.refresh();
  });
  document.addEventListener('astro:before-preparation', () => {
    nav?.closeMenu({ restoreFocus: false });
  });
  document.addEventListener('astro:page-load', () => {
    nav?.setActive(location.pathname);
  });

  createSmoothScroll();
  bootBehaviors();

  const loader = document.querySelector<HTMLElement>('[data-loader]');
  if (loader) {
    runLoader({ el: loader, source: windowLoadSource(), main: document.getElementById('main') });
  }
}
