/**
 * Astro adapter for the persistent shell: boots once per full page load and wires the
 * view-transition lifecycle to the framework-free controllers in `src/core`. A framework port
 * rewrites only this file (and the .astro markup).
 */
import { createNav, type NavController } from '@core/nav';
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

  // The swap copies <html> attributes from the incoming document (class="no-js"); restore `js`
  // before the first paint of the new page so JS-gated chrome stays consistent.
  document.addEventListener('astro:after-swap', () => {
    document.documentElement.classList.replace('no-js', 'js');
    nav?.refresh();
  });
  document.addEventListener('astro:before-preparation', () => {
    nav?.closeMenu({ restoreFocus: false });
  });
  document.addEventListener('astro:page-load', () => {
    nav?.setActive(location.pathname);
  });

  bootBehaviors();
}
