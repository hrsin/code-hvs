/**
 * Input during a View Transition (phase 10 T4, ADR-044). While a transition is active, Chrome
 * hit-tests every pointer event to the document element (the page is a snapshot), so a click on
 * the nav in that window is lost. `::view-transition { pointer-events: none }` does not change
 * that. This helper remembers a click that landed on <html> while a transition was held, and
 * replays it when the transition ends, only onto a persisted element (one the swap kept in
 * place, e.g. the header), where what the visitor saw is exactly what is there now.
 * A press can also straddle the transition start: WebKit delivered the pointerdown to the link,
 * then the pointerup to <html> (the snapshot had taken over), and fired no click at all (phase 10
 * T8e). That release is remembered too, but only replayed onto the element that was pressed, so a
 * press that started elsewhere never turns into a click on whatever lies under the release.
 * A press made on the snapshot but released just after the transition ended is resolved at the
 * release (the browser itself clicks <html>, the common ancestor of the two targets).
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
  /**
   * `pressed`: where the press began. `'snapshot'`: on <html>, i.e. the transition hid the page
   * (Chrome); an element: on that control, before the snapshot took over (WebKit).
   */
  type Pressed = 'snapshot' | Element;
  let missed: { x: number; y: number; pressed: Pressed } | null = null;
  let press: { id: number; pressed: Pressed | null } | null = null;
  const active = () => held > 0 || armed !== undefined;
  const html = doc.documentElement;
  const control = (el: EventTarget | null) =>
    el instanceof Element ? el.closest('a[href], button') : null;

  const onClick = (e: MouseEvent) => {
    // A replayed click targets the link itself, never <html>, so it cannot loop.
    if (!active() || e.target !== html) return;
    // Chrome sends the whole press to <html>; its pointerup may already have recorded it.
    missed ??= { x: e.clientX, y: e.clientY, pressed: 'snapshot' };
  };
  const onPointerDown = (e: PointerEvent) => {
    // <html> is the snapshot only during a transition; outside one, like any plain content
    // (null), a press there is no click on anything, whatever lies under the release.
    const pressed = e.target === html ? (active() ? 'snapshot' : null) : control(e.target);
    press = e.button === 0 ? { id: e.pointerId, pressed } : null;
  };
  const onPointerUp = (e: PointerEvent) => {
    const p = press;
    press = null;
    if (!p?.pressed || p.id !== e.pointerId) return;
    const point = { x: e.clientX, y: e.clientY, pressed: p.pressed };
    if (active()) {
      if (e.target === html) missed = point;
      return;
    }
    // The transition ended mid-press (measured on WebKit under load): pressed on the snapshot,
    // released on the live page. The browser clicks their common ancestor, <html>, so nothing
    // is activated unless we resolve the release point now.
    if (p.pressed === 'snapshot' && e.target !== html) activate(point);
  };
  // On the window, not the document: right after the swap WebKit dispatched presses on <html>
  // to window capture listeners but skipped document ones (phase 10 T8e, measured).
  const win = doc.defaultView ?? window;
  win.addEventListener('click', onClick, true);
  win.addEventListener('pointerdown', onPointerDown, true);
  win.addEventListener('pointerup', onPointerUp, true);

  const replay = () => {
    const point = missed;
    missed = null;
    if (point) activate(point);
  };
  function activate(point: { x: number; y: number; pressed: Pressed }) {
    const target = control(doc.elementFromPoint(point.x, point.y)) as HTMLElement | null;
    if (!target || !target.closest(persistedSelector)) return;
    // A press that began on a real control only counts as a click on that same control.
    if (point.pressed !== 'snapshot' && point.pressed !== target) return;
    target.click();
  }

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
      win.removeEventListener('click', onClick, true);
      win.removeEventListener('pointerdown', onPointerDown, true);
      win.removeEventListener('pointerup', onPointerUp, true);
      missed = null;
      press = null;
    },
  };
}
