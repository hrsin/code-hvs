/**
 * Input during a View Transition (phase 10 T4, ADR-044). While a transition is active, Chrome
 * hit-tests every pointer event to the document element (the page is a snapshot), so a click on
 * the nav in that window is lost. `::view-transition { pointer-events: none }` does not change
 * that. This helper remembers a click that landed on <html> while a transition was held, and
 * replays it when the transition ends, only onto a persisted element (one the swap kept in
 * place, e.g. the header), where what the visitor saw is exactly what is there now.
 * It also marks the transition's `ready` / `finished` rejections as handled: a skipped or
 * timed-out animation is not an error, the DOM swap still completes.
 */

export interface TransitionLike {
  ready: Promise<unknown>;
  finished: Promise<unknown>;
}

export interface ViewTransitionInput {
  /**
   * A transition is about to start (the router calls `startViewTransition` right after this,
   * and the browser redirects clicks from that moment). Disarms itself after `armMs` if no
   * `hold` follows (no View Transition support, or the navigation was cancelled).
   */
  arm(): void;
  /** Hold input for this transition until it finishes. */
  hold(transition: TransitionLike): void;
  dispose(): void;
}

const noop = () => {};

export function createViewTransitionInput(
  doc: Document = document,
  /** Which elements are safe to replay onto: the swap kept them in place. */
  persistedSelector = '[data-astro-transition-persist]',
  armMs = 1000,
): ViewTransitionInput {
  let held = 0;
  let armed: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    clearTimeout(armed);
    armed = undefined;
  };
  let missed: { x: number; y: number } | null = null;

  const onClick = (e: MouseEvent) => {
    // A replayed click targets the link itself, never <html>, so it cannot loop.
    if ((!held && armed === undefined) || e.target !== doc.documentElement) return;
    missed = { x: e.clientX, y: e.clientY };
  };
  doc.addEventListener('click', onClick, true);

  const replay = () => {
    const point = missed;
    missed = null;
    if (!point) return;
    const el = doc.elementFromPoint(point.x, point.y);
    const target = el?.closest<HTMLElement>('a[href], button');
    if (target && target.closest(persistedSelector)) target.click();
  };

  return {
    arm() {
      disarm();
      armed = setTimeout(() => {
        armed = undefined;
        if (!held) missed = null;
      }, armMs);
    },
    hold(transition) {
      disarm();
      transition.ready.catch(noop);
      held++;
      void transition.finished.catch(noop).finally(() => {
        held--;
        if (!held) replay();
      });
    },
    dispose() {
      disarm();
      doc.removeEventListener('click', onClick, true);
      missed = null;
    },
  };
}
