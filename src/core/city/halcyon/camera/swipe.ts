/** Pixels a finger travels before it is a swipe and not a tap. */
const ENOUGH = 40;
/** What keeps a finger to itself, wherever it is moved. */
const APART = 'dialog,[role=dialog],[role=slider],.metro,input[type=range]';

/** Has something around `from` still text to show in this direction (1: further down)? Then it scrolls, not the city. */
export function hasRoom(from: Element | null, dir: number): boolean {
  for (let n = from; n && n !== document.body; n = n.parentElement) {
    const room = dir > 0 ? n.scrollHeight - n.clientHeight - n.scrollTop > 2 : n.scrollTop > 1;
    if (room && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
  }
  return false;
}

interface Swiped {
  /** Is the city what a finger would move, in this direction? */
  free(dir: number): boolean;
  /** Once for each touch, as soon as it is far enough. */
  go(dir: number): void;
}

/**
 * Up and down swipes over the city. They are kept from the browser: its own scrolling, and the coasting after it, would
 * move the page from under a flight and end it. Taps, sideways swipes, pinches and a page that is zoomed in stay the browser's.
 */
export function swipes(to: Swiped, signal: AbortSignal): void {
  let x = 0;
  let y = 0;
  /** null until the finger has shown where it goes */
  let ours: boolean | null = false;
  let gone = false;
  const at = { signal, passive: true };
  addEventListener(
    'touchstart',
    (e) => {
      const f = e.touches[0]!;
      x = f.clientX;
      y = f.clientY;
      gone = false;
      ours = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.02 ? null : false;
    },
    at,
  );
  addEventListener(
    'touchmove',
    (e) => {
      const f = e.touches[0]!;
      const up = y - f.clientY;
      if (ours === null) {
        const side = Math.abs(f.clientX - x);
        if (!up && !side) return;
        const dir = Math.sign(up);
        const el = e.target as Element | null;
        // the first move decides: once the browser has begun to scroll it cannot be asked to stop
        ours =
          e.cancelable &&
          !e.defaultPrevented &&
          Math.abs(up) >= side &&
          !el?.closest?.(APART) &&
          !hasRoom(el, dir) &&
          to.free(dir);
      }
      if (!ours) return;
      if (e.cancelable) e.preventDefault();
      if (gone || Math.abs(up) < ENOUGH) return;
      gone = true;
      to.go(Math.sign(up));
    },
    { signal, passive: false },
  );
}
