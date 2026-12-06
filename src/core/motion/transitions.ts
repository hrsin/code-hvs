/**
 * Route-transition controller (Brief §8.2). A small state machine over the motion presets:
 *   idle ──leave()──▶ leaving ──▶ covered ──enter()──▶ entering ──▶ idle
 * - leave(): outgoing page fades/slides up while the overlay wipes in. Calling it again while
 *   leaving or covered reuses the running motion (rapid double navigation never re-flashes).
 * - enter(): overlay wipes out while the new page staggers in; focus moves to the new <h1>.
 * - Every exit path ends in `reset()`: overlay hidden, content visible, no inline styles left.
 *   A watchdog resets if a leave is never followed by an enter (cancelled navigation), or if an
 *   enter's motion never finishes (stalled animation frames).
 */
import { gsap } from 'gsap';
import type { MotionHandle } from './handle';
import { overlayWipe, pageEnter, pageLeave } from './presets';

export type TransitionState = 'idle' | 'leaving' | 'covered' | 'entering';

export interface TransitionControllerOpts {
  overlay: HTMLElement | null;
  /** current page content root (re-queried: the router swaps it) */
  main: () => HTMLElement | null;
  /** ms before a leave without an enter is undone */
  watchdogMs?: number;
}

export interface TransitionController {
  readonly state: TransitionState;
  leave(opts?: { reverse?: boolean }): Promise<void>;
  enter(opts?: { reverse?: boolean; focus?: boolean }): Promise<void>;
  /** stop everything and restore a clean, visible page */
  reset(): void;
}

/** Move focus to the page's h1 for screen readers, without scrolling or a focus ring. */
export function focusHeading(root: HTMLElement | null): boolean {
  const h1 = root?.querySelector<HTMLElement>('h1');
  if (!h1) return false;
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  h1.focus({ preventScroll: true });
  return document.activeElement === h1;
}

export function createTransitionController({
  overlay,
  main,
  watchdogMs = 8000,
}: TransitionControllerOpts): TransitionController {
  let state: TransitionState = 'idle';
  let running: MotionHandle[] = [];
  let leaving: Promise<void> | null = null;
  let watchdog: ReturnType<typeof setTimeout> | undefined;

  const killRunning = () => {
    running.forEach((h) => h.kill());
    running = [];
  };

  const reset = () => {
    clearTimeout(watchdog);
    killRunning();
    leaving = null;
    state = 'idle';
    if (overlay) gsap.set(overlay, { autoAlpha: 0, clearProps: 'clipPath' });
    const el = main();
    if (el) gsap.set(el, { clearProps: 'opacity,visibility,transform' });
  };

  const leave = ({ reverse = false }: { reverse?: boolean } = {}) => {
    if ((state === 'leaving' || state === 'covered') && leaving) return leaving;
    killRunning(); // an enter still playing
    state = 'leaving';
    const handles = [pageLeave(main()), overlayWipe(overlay, 'in', { reverse })];
    running = handles;
    clearTimeout(watchdog);
    watchdog = setTimeout(reset, watchdogMs);
    const done = Promise.all(handles.map((h) => h.finished)).then(() => {
      if (state === 'leaving') state = 'covered';
    });
    leaving = done;
    return done;
  };

  const enter = async ({
    reverse = false,
    focus = true,
  }: { reverse?: boolean; focus?: boolean } = {}) => {
    clearTimeout(watchdog);
    killRunning();
    leaving = null;
    state = 'entering';
    const el = main();
    if (focus) focusHeading(el);
    const handles = [overlayWipe(overlay, 'out', { reverse }), pageEnter(el)];
    running = handles;
    // The enter is bounded too: if its motion stalls (no animation frames, e.g. a throttled
    // tab), the page must never stay covered.
    watchdog = setTimeout(() => {
      if (running === handles) reset();
    }, watchdogMs);
    await Promise.all(handles.map((h) => h.finished));
    // Only the latest enter may settle the page (a newer leave may have started meanwhile).
    if (running === handles) reset();
  };

  return {
    get state() {
      return state;
    },
    leave,
    enter,
    reset,
  };
}
