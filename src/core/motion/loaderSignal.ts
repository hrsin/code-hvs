/**
 * The boot loader's "done" signal, kept apart from loaderController so behaviors can wait on it
 * without pulling the loader's motion (GSAP) into their bundle.
 */
import type { Cleanup } from '../behaviors/types';

export const LOADER_DONE_EVENT = 'hvs:loader-done';
/** The loader root; it is removed from the DOM when the boot sequence ends. */
export const LOADER_SELECTOR = '[data-loader]';

/**
 * Put on <html> by BaseLayout's inline timer once the loader's 6s cap (from navigation start)
 * passed; a loader not yet started by then is hidden (slow network, see loaderController).
 */
export const LOADER_LATE_CLASS = 'loader-late';

/**
 * True when the loader script arrives after its cap while the loader is still in the DOM: the
 * page has already been readable for a while, so intro effects that wait for the loader (hero
 * scramble, stat count-up) should leave the text as it is instead of replaying it.
 */
export function introSkipped(doc: Document = document): boolean {
  return doc.documentElement.classList.contains(LOADER_LATE_CLASS) && isLoaderActive(doc);
}

/** True while the boot loader is still in the document (first full load, before it exits). */
export function isLoaderActive(doc: Document = document): boolean {
  return doc.querySelector(LOADER_SELECTOR) !== null;
}

/**
 * Run `cb` once the loader has finished: now (microtask) if there is no loader, otherwise on
 * `hvs:loader-done`. The returned cleanup cancels a pending call.
 */
export function whenLoaderDone(cb: () => void, doc: Document = document): Cleanup {
  let cancelled = false;
  if (!isLoaderActive(doc)) {
    queueMicrotask(() => {
      if (!cancelled) cb();
    });
    return () => {
      cancelled = true;
    };
  }
  const onDone = () => {
    if (!cancelled) cb();
  };
  doc.addEventListener(LOADER_DONE_EVENT, onDone, { once: true });
  return () => {
    cancelled = true;
    doc.removeEventListener(LOADER_DONE_EVENT, onDone);
  };
}
