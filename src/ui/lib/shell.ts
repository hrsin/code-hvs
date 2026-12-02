/**
 * Astro adapter for the persistent shell: boots once per full page load and wires the
 * view-transition lifecycle. Every piece of real logic lives in `src/core`; a framework port
 * rewrites only this file (and the .astro markup).
 */
import { bootBehaviors } from './bootBehaviors';

let booted = false;

export function bootShell(): void {
  if (booted) return;
  booted = true;
  // The swap copies <html> attributes from the incoming document (class="no-js"); restore `js`
  // before the first paint of the new page so JS-gated chrome stays consistent.
  document.addEventListener('astro:after-swap', () => {
    document.documentElement.classList.replace('no-js', 'js');
  });
  bootBehaviors();
}
