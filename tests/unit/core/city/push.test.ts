import { describe, expect, it, vi } from 'vitest';
import {
  attachPush,
  Gestures,
  LAPSE,
  leaves,
  nextFrom,
  NOTCH,
  SWIPE,
  swipeWorth,
  Tally,
  wheelMove,
} from '@core/city/engine/push';
import { FLIGHT_WINDOWS, HOLD_WINDOWS, sectionAnchor } from '@core/city/engine/timeline';

/** a touchpad's swipe from `t`: quick to its peak, then a long coast; returns when it ends and what it added */
function swipe(g: Gestures, t: number, peak = 40) {
  let worth = 0;
  for (const px of [3, 9, 20, peak]) worth += g.read(px, (t += 12));
  for (let px = peak; px > 1; px *= 0.93) worth += g.read(px, (t += 12));
  return { t, worth };
}

/**
 * One click of a wheel in Firefox, which answers in px to whoever reads a delta before `deltaMode`, and in lines
 * to whoever reads the mode first. A line is 17 px here, so three of them are under what a mouse's notch is taken for.
 */
function clickOf(lines: number) {
  let as: 'px' | 'lines' | undefined;
  return {
    get deltaMode() {
      return (as ??= 'lines') === 'lines' ? 1 : 0;
    },
    get deltaX() {
      return ((as ??= 'px'), 0);
    },
    get deltaY() {
      return (as ??= 'px') === 'lines' ? lines : lines * 17;
    },
  };
}

describe('small scrolls add up', () => {
  it("takes three of Firefox's notches, however few px they scroll", () => {
    for (const lines of [1, 3, 6, -3]) {
      const g = new Gestures();
      const t = new Tally();
      const went = [0, 350, 700].map((at) => {
        const move = wheelMove(clickOf(lines), 800)!;
        return t.add(g.read(move.push, at), at);
      });
      expect(went).toEqual([0, 0, Math.sign(lines)]);
    }
  });

  it('leaves a wheel in px, fractions of a line and sideways scrolling as they are', () => {
    const e = (deltaY: number, deltaMode = 0, deltaX = 0) => ({ deltaX, deltaY, deltaMode });
    expect(wheelMove(e(4), 800)).toEqual({ px: 4, push: 4 });
    expect(wheelMove(e(0.3, 1), 800)!.push).toBeCloseTo(9.9);
    expect(wheelMove(e(1, 2), 800)).toEqual({ px: 800, push: 100 });
    expect(wheelMove(e(0), 800)).toBeNull();
    expect(wheelMove(e(3, 0, 9), 800)).toBeNull();
  });

  it('takes three notches', () => {
    const t = new Tally();
    expect([0, 200, 400, 600].map((at) => t.add(NOTCH, at))).toEqual([0, 0, 1, 0]);
  });

  it('takes two swipes', () => {
    const t = new Tally();
    expect(t.add(SWIPE, 0)).toBe(0);
    expect(t.add(SWIPE, 500)).toBe(1);
  });

  it('forgets a push after a while, unless told that it stands, and one the other way', () => {
    const t = new Tally();
    t.add(SWIPE, 0);
    expect(t.add(SWIPE, LAPSE + 1)).toBe(0);
    expect(t.add(SWIPE, 9 * LAPSE, Infinity)).toBe(1);
    t.add(SWIPE, 9 * LAPSE + 10);
    expect(t.add(-SWIPE, 9 * LAPSE + 20)).toBe(0);
    expect(t.add(-SWIPE, 9 * LAPSE + 30)).toBe(-1);
  });

  it('counts each notch, and several that arrive as one event', () => {
    const g = new Gestures();
    expect([100, 100, 80, 200].map((px, i) => g.read(px, i * 60))).toEqual([2, 2, 2, 4]);
  });

  it('counts a touchpad swipe once, however long, and a second one begun while it coasts', () => {
    const g = new Gestures();
    const one = swipe(g, 0, 120);
    expect(one.worth).toBe(SWIPE);
    expect(swipe(g, one.t).worth).toBe(SWIPE);
  });

  it('is not fooled by a stutter that hands over several events as one', () => {
    const g = new Gestures();
    let t = 0;
    for (const px of [3, 9, 20, 40, 34, 28, 22, 17, 13, 10]) g.read(px, (t += 12));
    expect(g.read(8 + 7 + 6 + 5, t + 48)).toBe(0);
    expect(g.began).toBe(false);
    // nor by one that comes late, with the next on its heels
    g.read(5, (t += 120));
    expect(g.read(12, t + 8)).toBe(0);
    expect(g.began).toBe(false);
  });

  it('takes a swipe that stalls half-way for one', () => {
    const g = new Gestures();
    let t = 0;
    let worth = 0;
    for (const px of [4, 12, 28, 60, 60]) worth += g.read(px, (t += 12));
    t += 300;
    for (const px of [60, 60, 50, 40, 30]) worth += g.read(px, (t += 12));
    expect(worth).toBe(SWIPE);
    t += 300;
    expect(swipe(g, t).worth).toBe(SWIPE); // and a real second one still counts
  });

  it('takes a coasting swipe that stalls for longer for one', () => {
    const g = new Gestures();
    let t = 0;
    let worth = 0;
    for (const px of [4, 12, 28, 60, 52, 45]) worth += g.read(px, (t += 12));
    t += 700;
    for (const px of [39, 34, 29, 25, 22]) worth += g.read(px, (t += 12));
    expect(worth).toBe(SWIPE);
  });

  it('still counts a swipe begun that long after one that never coasted', () => {
    const g = new Gestures();
    let t = 0;
    for (const px of [4, 12, 28, 60, 60]) g.read(px, (t += 12));
    expect(swipe(g, t + 700).worth).toBe(SWIPE);
  });

  it('still counts slow notches of a wheel too fine to be told from a touchpad', () => {
    const g = new Gestures();
    expect([0, 600, 1100].map((at) => g.read(50, at))).toEqual([SWIPE, SWIPE, SWIPE]);
  });

  it('takes swipes of any size, and no taps or slow drags', () => {
    expect(swipeWorth(30, 80)).toBe(SWIPE);
    expect(swipeWorth(-300, 80)).toBe(-SWIPE);
    expect(swipeWorth(8, 50)).toBe(0);
    expect(swipeWorth(200, 900)).toBe(0);
  });

  it('finds the next section, and none past the ends', () => {
    expect(nextFrom(0, 1)).toBe(1);
    expect(nextFrom(0, -1)).toBeNull();
    expect(nextFrom(sectionAnchor(4), 1)).toBeNull();
    const between = (FLIGHT_WINDOWS[1]!.start + FLIGHT_WINDOWS[1]!.end) / 2;
    expect(nextFrom(between, 1)).toBe(2);
    expect(nextFrom(between, -1)).toBe(1);
  });

  it('knows when a scroll would leave the section', () => {
    const { start, end } = HOLD_WINDOWS[1]!;
    expect(leaves(end - 0.1, 0.2)).toBe(true);
    expect(leaves(start + 0.1, -0.2)).toBe(true);
    expect(leaves(start + 0.1, 0.2)).toBe(false);
    expect(leaves(HOLD_WINDOWS[4]!.end, 1)).toBe(false);
  });
});

/** Firefox with a mouse: lines if `deltaMode` is asked for first, pixels (too few for a notch) if `deltaY` is. */
function firefoxNotch(at: number) {
  let first: 'mode' | 'delta' | undefined;
  const lines = (asked: 'mode' | 'delta') => (first ??= asked) === 'mode';
  const e = new Event('wheel', { bubbles: true, cancelable: true });
  Object.defineProperties(e, {
    deltaMode: { get: () => (lines('mode') ? 1 : 0) },
    deltaY: { get: () => (lines('delta') ? 3 : 48) },
    deltaX: { get: () => (lines('delta'), 0) },
    ctrlKey: { value: false },
    timeStamp: { value: at },
  });
  return e;
}

describe('the wheel on the page', () => {
  it('takes three quick notches in Firefox', () => {
    const go = vi.fn();
    const T = sectionAnchor(1);
    const stop = attachPush({
      page: () => T,
      camera: () => T,
      perPx: () => 0,
      busy: () => false,
      go,
      rest: sectionAnchor,
    });
    for (const at of [1000, 1100, 1200]) document.body.dispatchEvent(firefoxNotch(at));
    stop();
    expect(go).toHaveBeenCalledExactlyOnceWith(2);
  });
});
