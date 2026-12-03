/**
 * Initial-loader policy (Brief §8.1), separate from its motion (loaderSequence):
 * - progress comes from any ProgressSource (a fake `window.load` source now, the scene loader in
 *   phase 05) and is gated: it reports 1 only once loading is done AND the minimum time passed,
 *   or the maximum time passed, or the visitor pressed Skip;
 * - minimum 1.2s (400ms on a repeat visit this session), maximum 6s **from navigation start**:
 *   on a slow connection the script itself can arrive after 6s, and the text under the loader has
 *   long been painted, so a late start ends at once instead of covering it for another 6s (an
 *   inline timer in BaseLayout hides the loader at 6s if this script has not run by then);
 * - `aria-busy` on main and a scroll lock while it runs; the loader is removed afterwards.
 */
import type { Cleanup } from '../behaviors/types';
import { lockScroll } from '../utils/scrollLock';
import type { ProgressSource } from './handle';
import { loaderSequence } from './loaderSequence';
import { LOADER_DONE_EVENT, LOADER_LATE_CLASS } from './loaderSignal';

export { LOADER_DONE_EVENT, LOADER_LATE_CLASS };

export const LOADER_SEEN_KEY = 'hvs:booted';
export const LOADER_TIMING = { minMs: 1200, shortMinMs: 400, maxMs: 6000 } as const;

export function hasBootedThisSession(): boolean {
  try {
    return sessionStorage.getItem(LOADER_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markBooted(): void {
  try {
    sessionStorage.setItem(LOADER_SEEN_KEY, '1');
  } catch {
    // Storage blocked: every visit gets the full loader, which is still bounded by maxMs.
  }
}

export interface GatedProgress {
  source: ProgressSource;
  skip(): void;
  dispose(): void;
}

/** Wrap a real progress source with the min/max/skip rules. Real progress is capped at 0.99. */
export function gateProgress(
  real: ProgressSource,
  { minMs, maxMs }: { minMs: number; maxMs: number },
): GatedProgress {
  const listeners = new Set<(p: number) => void>();
  let value = 0;
  let minDone = minMs <= 0;
  let forced = false;
  const current = () => (forced || (value >= 1 && minDone) ? 1 : Math.min(value, 0.99));
  const emit = () => listeners.forEach((cb) => cb(current()));

  const unsubscribeReal = real.subscribe((p) => {
    value = Math.max(value, p);
    emit();
  });
  const finish = () => {
    forced = true;
    emit();
  };
  const minTimer = setTimeout(() => {
    minDone = true;
    emit();
  }, minMs);
  const maxTimer = setTimeout(finish, maxMs);

  return {
    source: {
      subscribe(cb) {
        listeners.add(cb);
        cb(current());
        return () => listeners.delete(cb);
      },
    },
    skip: finish,
    dispose() {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      unsubscribeReal();
      listeners.clear();
    },
  };
}

export interface LoaderRun {
  finished: Promise<void>;
  skip(): void;
}

export interface RunLoaderOpts {
  el: HTMLElement;
  source: ProgressSource;
  main?: HTMLElement | null;
  short?: boolean;
  /** Time since navigation start (default `performance.now()`); the 6s cap counts from there. */
  elapsedMs?: number;
}


export function runLoader({
  el,
  source,
  main,
  short = hasBootedThisSession(),
  elapsedMs = performance.now(),
}: RunLoaderOpts): LoaderRun {
  const remaining = LOADER_TIMING.maxMs - elapsedMs;
  if (remaining <= 0 || document.documentElement.classList.contains(LOADER_LATE_CLASS)) {
    // Too late to be an intro: the content is already painted underneath. Get out of the way.
    el.remove();
    markBooted();
    document.dispatchEvent(new CustomEvent(LOADER_DONE_EVENT));
    return { finished: Promise.resolve(), skip: () => {} };
  }
  const baseMin = short ? LOADER_TIMING.shortMinMs : LOADER_TIMING.minMs;
  const minMs = Math.min(baseMin, remaining);
  const gate = gateProgress(source, { minMs, maxMs: remaining });
  main?.setAttribute('aria-busy', 'true');
  el.dataset.loaderState = short ? 'short' : 'full';
  const release = lockScroll();

  const skipButton = el.querySelector<HTMLElement>('[data-loader-skip]');
  const onSkip = () => gate.skip();
  skipButton?.addEventListener('click', onSkip);

  const motion = loaderSequence(el, gate.source, { short });
  // Belt and braces: if the motion never completes (tab hidden, GSAP stalled), force it.
  const failsafe = setTimeout(() => motion.kill(), remaining + 2000);

  let cleaned = false;
  const cleanup: Cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(failsafe);
    skipButton?.removeEventListener('click', onSkip);
    gate.dispose();
    release();
    main?.removeAttribute('aria-busy');
    const hadFocus = el.contains(document.activeElement);
    el.remove();
    // Skip had focus: continue from the start of the page content, not from <body>.
    if (hadFocus) main?.focus({ preventScroll: true });
    markBooted();
    document.dispatchEvent(new CustomEvent(LOADER_DONE_EVENT));
  };

  return { finished: motion.finished.then(cleanup), skip: gate.skip };
}

/**
 * Placeholder progress until the scene loader exists (phase 05): document readiness, reaching 1
 * on `window.load`.
 */
export function windowLoadSource(win: Window = window): ProgressSource {
  return {
    subscribe(cb) {
      const doc = win.document;
      const report = () =>
        cb(doc.readyState === 'complete' ? 1 : doc.readyState === 'interactive' ? 0.6 : 0.2);
      const onLoad = () => cb(1);
      report();
      doc.addEventListener('readystatechange', report);
      win.addEventListener('load', onLoad);
      return () => {
        doc.removeEventListener('readystatechange', report);
        win.removeEventListener('load', onLoad);
      };
    },
  };
}
