/**
 * Astro adapter for the core behavior runtime: attach on load and after every view-transition
 * navigation (`astro:page-load`), clean up before the DOM swap (`astro:before-swap`).
 * Also installs the aria-disabled click guard. A port to another framework replaces only this file.
 */
import { destroyBehaviors, initBehaviors, registerDefaultBehaviors } from '@core/behaviors';
import { installDisabledGuard } from '@core/ui/disabledGuard';

let booted = false;

export function bootBehaviors(): void {
  if (booted) return;
  booted = true;
  registerDefaultBehaviors();
  installDisabledGuard();
  initBehaviors();
  document.addEventListener('astro:page-load', () => initBehaviors());
  document.addEventListener('astro:before-swap', () => destroyBehaviors());
}
