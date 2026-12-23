// Small scrolls add up (ADR-094). The timeline is long, so a notch or a flick alone moves the page without changing
// what is on screen. Three notches of a wheel, or two swipes on a touchpad or a phone, in a short time now fly to the
// next section; one alone, however long, never does.
import { HOLD_WINDOWS, sample } from './timeline';

/** what a move takes, and what a wheel's notch and a swipe are worth of it: three notches, or two swipes */
export const ENOUGH = 6;
export const NOTCH = 2;
export const SWIPE = 3;
/** ms without a push after which the count starts again */
export const LAPSE = 1200;
/** how near the camera has to be, in timeline units, for its section to be on screen */
const NEAR = 0.4;
/** ms: a flight that has not arrived by then (its section still loading) no longer holds the wheel */
const LONGEST = 4000;
/** ms between two wheel events that make them two gestures: a touchpad coasts on in one unbroken run */
const PAUSE = 250;
/** ms a touchpad's run may stall, on a busy machine, and still be the same one if it goes on no faster */
const STALL = 500;
/** ms after arriving before a wheel that never stopped turning counts again: one long spin is one move */
const SPIN = 1200;

/** Adds pushes up. `add` returns 1 (on), -1 (back), or 0 while it is not enough yet. */
export class Tally {
  private sum = 0;
  private last = -Infinity;
  /** `lapse`: how long the count so far still stands */
  add(worth: number, now: number, lapse = LAPSE): -1 | 0 | 1 {
    if (now - this.last > lapse || worth * this.sum < 0) this.sum = 0;
    this.last = now;
    this.sum += worth;
    if (Math.abs(this.sum) < ENOUGH) return 0;
    const way = this.sum > 0 ? 1 : -1;
    this.sum = 0;
    return way;
  }
}

/** Tells wheel events apart: a mouse's notches, each of which counts, and a touchpad's swipes, which count once. */
export class Gestures {
  /** the event just read began a gesture */
  began = false;
  /** it is a mouse wheel's */
  notched = false;
  private last = -Infinity;
  private size = 0;
  private way = 0;
  private peak = 0;
  private low = 0;
  private least = 0;
  private far = 0;
  private counted = false;

  /** What this event adds to the tally, signed. */
  read(px: number, now: number): number {
    const size = Math.abs(px);
    const way = Math.sign(px);
    const gap = now - this.last;
    // for longer than STALL only when slower than it was: a wheel's notches, all of a size, are never taken for this
    const stalled =
      !this.notched &&
      ((gap < STALL && size <= this.size * 1.2 + 2) || (gap < LAPSE && size < this.size));
    const fresh = way !== this.way || (gap > PAUSE && !stalled);
    const speed = size / Math.max(8, fresh ? 0 : gap);
    // A coasting touchpad only slows down: a second swipe is larger and faster again. Larger alone is a stutter that
    // handed over several events as one; faster alone is the event after a late one.
    const again =
      !this.notched &&
      this.low < this.peak * 0.5 &&
      speed > this.low * 2 + 0.8 &&
      size > this.least * 1.5 + 8;
    this.began = fresh || again;
    this.last = now;
    this.size = size;
    this.way = way;
    if (this.began) {
      this.notched = fresh && size >= 60; // a touchpad starts slowly
      this.peak = this.low = speed;
      this.least = size;
      this.far = 0;
      this.counted = false;
    } else if (speed > this.peak) {
      this.peak = this.low = speed;
      this.least = size;
    } else {
      this.low = Math.min(this.low, speed);
      this.least = Math.min(this.least, size);
    }
    if (this.notched) return way * NOTCH * Math.max(1, Math.round(size / 100));
    this.far += size;
    if (this.counted || this.far < 40) return 0;
    this.counted = true;
    return way * SWIPE;
  }
}

/** The section one move from T, or null at either end. Between two sections it is the one that way. */
export function nextFrom(T: number, way: -1 | 1): number | null {
  const { from, to } = sample(T);
  const next = from !== to ? (way > 0 ? to : from) : from + way;
  return next >= 0 && next < HOLD_WINDOWS.length ? next : null;
}

/** What a finger's swipe adds: the same for a small one and a large one, nothing for a tap or a slow drag. */
export function swipeWorth(dy: number, ms: number): number {
  return Math.abs(dy) < 18 || ms > 600 ? 0 : Math.sign(dy) * SWIPE;
}

/** Would scrolling from T by `by` leave the section it rests in? */
export function leaves(T: number, by: number): boolean {
  const { from, to } = sample(T);
  if (from !== to) return false;
  const h = HOLD_WINDOWS[from]!;
  return (
    (by > 0 && from < HOLD_WINDOWS.length - 1 && T + by > h.end) || (by < 0 && T + by < h.start)
  );
}

/**
 * A wheel event's move: how far it would scroll in px, and what it is read as when pushes are counted. Null for a
 * sideways one. `deltaMode` has to be read first: Firefox answers in px to whoever reads a delta before it. A whole
 * line or page is one click of a wheel, however many of them the computer is set to scroll.
 */
export function wheelMove(
  e: Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode'>,
  page: number,
): { px: number; push: number } | null {
  const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? page : 1;
  const y = e.deltaY;
  if (!y || Math.abs(e.deltaX) > Math.abs(y)) return null;
  const px = y * unit;
  return { px, push: unit !== 1 && Math.abs(y) >= 1 ? Math.sign(y) * 100 : px };
}

/** Does something under the pointer take the move itself: a card with more to show that way, or a drag handle? */
function taken(target: EventTarget | null, way: number): boolean {
  for (let el = target as Element | null; el && el !== document.body; el = el.parentElement) {
    const st = getComputedStyle(el);
    if (st.touchAction === 'none' && el.tagName !== 'CANVAS') return true;
    const room = el.scrollHeight - el.clientHeight;
    if (room < 3 || !/auto|scroll/.test(st.overflowY)) continue;
    if (way > 0 ? el.scrollTop < room - 2 : el.scrollTop > 2) return true;
  }
  return false;
}

interface Host {
  /** where the page is, and where the camera is, on the timeline */
  page(): number;
  camera(): number;
  /** timeline units to a px of scrolling */
  perPx(): number;
  /** something stands over the city */
  busy(): boolean;
  go(section: number): void;
  /** the timeline position the section rests at */
  rest(section: number): number;
}

/** Listens for wheel and touch. Returns the cleanup. */
export function attachPush(host: Host): () => void {
  const tally = new Tally();
  let flying: { to: number; way: number; until: number } | null = null;
  const gestures = new Gestures();
  let theirs = false; // the gesture began on something that scrolls by itself: it stays with it to its end
  let coasting = false; // the rest of the gesture that set off the flight
  let arrived = 0;
  let settle = 0;
  let touch: { x: number; y: number; t: number; T: number; target: EventTarget | null } | null =
    null;

  const inFlight = () => {
    const now = performance.now();
    if (flying && (now > flying.until || Math.abs(host.camera() - host.rest(flying.to)) < NEAR)) {
      flying = null;
      arrived = now;
    }
    return flying;
  };
  const fly = (T: number, way: -1 | 1): boolean => {
    const to = nextFrom(T, way);
    if (to === null) return false;
    clearTimeout(settle);
    flying = { to, way, until: performance.now() + LONGEST };
    coasting = true;
    host.go(to);
    return true;
  };
  /** left between two sections, where nothing is on screen: on to the nearer one */
  const settleSoon = () => {
    clearTimeout(settle);
    settle = window.setTimeout(() => {
      const { from, to, flight } = sample(host.page());
      if (from !== to && !host.busy()) fly(host.page(), flight > 0.5 ? 1 : -1);
    }, LAPSE);
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.defaultPrevented || host.busy()) return;
    const move = wheelMove(e, innerHeight);
    if (!move) return;
    // when it happened: a slow machine may only get to it much later, and quick turns would seem far apart
    const now = e.timeStamp;
    const { px, push } = move;
    const way = px > 0 ? 1 : -1;
    const worth = gestures.read(push, now);
    if (gestures.began) theirs = taken(e.target, way);
    if (theirs) return;

    const f = inFlight();
    if (f) {
      e.preventDefault(); // a flight is not hurried or stopped, but it can be turned back
      if (way !== f.way && tally.add(worth, now)) fly(host.camera(), way);
      return;
    }
    if (gestures.began || (gestures.notched && now - arrived > SPIN)) coasting = false;
    if (coasting) return e.preventDefault();
    // the page stays in its section until the count is full; at its edge, a slow count stands too
    const edge = leaves(host.page(), px * host.perPx());
    const go = tally.add(worth, now, edge ? Infinity : LAPSE);
    if ((go && fly(host.page(), go)) || edge) e.preventDefault();
    else settleSoon();
  };

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]!;
    touch =
      e.touches.length > 1 || host.busy()
        ? null
        : {
            x: t.clientX,
            y: t.clientY,
            t: e.timeStamp,
            T: host.page(),
            target: e.target,
          };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = touch;
    touch = null;
    const t = e.changedTouches[0];
    if (!from || !t || e.touches.length || host.busy()) return;
    const now = e.timeStamp;
    const dy = from.y - t.clientY;
    const f = inFlight();
    if (f) {
      // the finger stopped the page on its way: send it on, or back after as many swipes that way
      const back = tally.add(swipeWorth(dy, now - from.t), now) === -f.way;
      setTimeout(() => (back ? fly(host.camera(), f.way > 0 ? -1 : 1) : host.go(f.to)), 50);
      return;
    }
    if (Math.abs(from.x - t.clientX) > Math.abs(dy)) return;
    const worth = swipeWorth(dy, now - from.t);
    if (!worth || taken(from.target, worth)) return;
    const go = tally.add(worth, now);
    // once the browser has begun its own coasting, which would otherwise replace this
    if (go) setTimeout(() => fly(from.T, go), 50);
  };

  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('touchstart', onTouchStart, { passive: true });
  addEventListener('touchend', onTouchEnd, { passive: true });
  return () => {
    clearTimeout(settle);
    removeEventListener('wheel', onWheel);
    removeEventListener('touchstart', onTouchStart);
    removeEventListener('touchend', onTouchEnd);
  };
}
