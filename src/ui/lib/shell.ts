/**
 * Astro adapter for the persistent shell: boots once per full page load and wires the
 * view-transition lifecycle to the framework-free controllers in `src/core`. A framework port
 * rewrites only this file (and the .astro markup).
 */
import { createNav, type NavController } from '@core/nav';
import { createCursor } from '@core/cursor/cursor';
import { focusTarget, hashTarget, scrollToTarget } from '@core/motion/hashScroll';
import { createSmoothScroll, getSmoothScroll } from '@core/motion/lenis';
import { hasBootedThisSession, runLoader, windowLoadSource } from '@core/motion/loaderController';
import { createViewTransitionInput } from '@core/motion/viewTransitionInput';
import { combineProgress, createProgressChannel } from '@core/motion/progressChannel';
import { createTransitionController } from '@core/motion/transitions';
import { bootBehaviors } from './bootBehaviors';

let booted = false;
let nav: NavController | null = null;

/**
 * Scene loading progress for the boot sequence. The scene adapter (SceneCanvas) feeds it from
 * the engine's `progress` events and completes it when there is no scene (tier off, no WebGL).
 */
export const sceneBootProgress = createProgressChannel();
/** Share of the boot bar: document readiness vs. scene assets + shader compile. */
const BOOT_WEIGHTS = { document: 1, scene: 4 } as const;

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
  // A click on the nav while the browser shows the transition snapshot would be lost; replay
  // it once the transition ends (ADR-044).
  const transitionInput = createViewTransitionInput();
  document.addEventListener('astro:after-preparation', () => transitionInput.arm());
  document.addEventListener('astro:before-swap', (e) => {
    transitionInput.hold(e.viewTransition);
    const next = e.newDocument.documentElement.classList;
    const keep = [...document.documentElement.classList].filter((c) => c !== 'no-js');
    next.remove('no-js');
    next.add(...keep);
    // The boot loader belongs to full page loads only.
    e.newDocument.querySelector('[data-loader]')?.remove();
  });
  document.addEventListener('astro:after-swap', () => {
    document.documentElement.classList.replace('no-js', 'js');
    // Arriving forward at a #hash: start at the top so the page enters, then glides to the
    // target (page-load below). Back/forward keeps the router's restored position.
    if (pending && !pending.reverse && hashTarget(location.hash)) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    // The router reset or restored scroll natively; Lenis must adopt it, not ease back.
    getSmoothScroll()?.jumpTo(window.scrollY);
    nav?.refresh();
  });
  const transitions = createTransitionController({
    overlay: document.querySelector<HTMLElement>('[data-transition-overlay]'),
    main: () => document.getElementById('main'),
  });
  let pending: { reverse: boolean } | null = null;

  // Leave: old page out + overlay wipe in, overlapped with the fetch of the next page.
  document.addEventListener('astro:before-preparation', (e) => {
    nav?.closeMenu({ restoreFocus: false });
    pending = { reverse: e.direction === 'back' };
    const leaving = transitions.leave(pending);
    const load = e.loader;
    e.loader = async () => {
      await Promise.all([load(), leaving]);
    };
  });
  // Enter: overlay wipes out, the new page staggers in, focus goes to its h1. The router's
  // announcer (.astro-route-announcer, aria-live) reads the new title.
  document.addEventListener('astro:page-load', () => {
    nav?.setActive(location.pathname);
    if (!pending) return; // the first page load is the loader's job
    const { reverse } = pending;
    pending = null;
    const target = hashTarget(location.hash);
    void transitions.enter({ reverse, focus: !target }).then(() => {
      if (!target) return;
      if (reverse) focusTarget(target);
      else void scrollToTarget(target);
    });
  });

  const cursorRoot = document.querySelector<HTMLElement>('[data-cursor-root]');
  if (cursorRoot) createCursor(cursorRoot);
  createSmoothScroll();
  bootBehaviors();
  // A deep link (`/experience#bms`): the browser jumped before web fonts settled the layout, so
  // realign once they have (no animation, no focus theft on a fresh load).
  if (hashTarget(location.hash)) {
    void document.fonts.ready.then(() => {
      const target = hashTarget(location.hash);
      if (target) void scrollToTarget(target, { smooth: false, focus: false });
    });
  }

  const loader = document.querySelector<HTMLElement>('[data-loader]');
  if (loader) {
    // Only the first visit waits for the scene; the short repeat version (Brief §8.1) never
    // does, and the canvas simply fades in when it is ready.
    const source = hasBootedThisSession()
      ? windowLoadSource()
      : combineProgress([
          [windowLoadSource(), BOOT_WEIGHTS.document],
          [sceneBootProgress, BOOT_WEIGHTS.scene],
        ]);
    runLoader({ el: loader, source, main: document.getElementById('main') });
  }
}
