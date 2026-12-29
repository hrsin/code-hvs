/** What the camera sees next, and how much of it is recorded in one frame (ADR-132). */
import { describe, expect, it } from 'vitest';
import {
  Budget,
  type Course,
  pieces,
  soonest,
  type Span,
  Spans,
  startsOf,
  until,
} from '@core/city/halcyon/engine/ahead';

/** Four stops, 10 s apart. */
const landings = [0, 6, 16, 26];
const course = (c: Partial<Course>): Course => ({ at: 0, dir: 1, cut: -1, resting: false, ...c });
const span = (item: number, from: number, to: number): Span => ({ item, from, to });
const none = (_: number): boolean => false;
const next = (spans: Span[], c: Partial<Course>, done = none): number[] =>
  soonest(spans, startsOf(course(c), landings), done);

describe('what comes into view next', () => {
  const along = [span(0, 0, 3), span(1, 8, 12), span(2, 13, 15), span(3, 31, 32)];

  it('goes by the time left in the direction of travel', () => {
    expect(next(along, { at: 7 })[0]).toBe(1);
    expect(next(along, { at: 12.5 })[0]).toBe(2);
  });

  it('turns round with the visitor', () => {
    expect(next(along, { at: 12.5, dir: 1 })[0]).toBe(2);
    expect(next(along, { at: 12.5, dir: -1 })[0]).toBe(1);
  });

  it('keeps what a turn would show ahead of what lies a long way on', () => {
    expect(next([span(0, 5, 9), span(1, 25, 26)], { at: 10 })).toEqual([0, 1]);
  });

  it('starts at the landing when the visitor is cut to a stop', () => {
    expect(next(along, { at: 1, cut: 2 })[0]).not.toBe(1);
    expect(next([span(0, 1, 2), span(1, 17, 18)], { at: 1, cut: 2 })[0]).toBe(1);
  });

  it('thinks of every stop while the visitor rests at one', () => {
    const far = [span(0, 9, 10), span(1, 26, 27)];
    // 9 s on by flying, but 4 s away by asking for the last stop
    expect(next(far, { at: 0, resting: true })).toEqual([1, 0]);
    expect(next(far, { at: 0, resting: false })).toEqual([1, 0]);
    expect(next(far, { at: 4, resting: false })).toEqual([0, 1]);
  });

  it('leaves out what is ready, and names nothing twice', () => {
    expect(next([span(0, 1, 2), span(0, 5, 6), span(1, 3, 4)], {})).toEqual([0, 1]);
    expect(next(along, {}, (i) => i !== 3)).toEqual([3]);
  });

  it('counts no time for what is in the picture already, and never reaches what is behind', () => {
    const s = span(0, 4, 8);
    expect(until(s, { at: 5, dir: 1, wait: 0 })).toBe(0);
    expect(until(s, { at: 9, dir: 1, wait: 0 })).toBe(Infinity);
    expect(until(s, { at: 9, dir: -1, wait: 1 })).toBe(2);
  });
});

describe('a look along the way', () => {
  it('joins moments into spans, a step wider at both ends, and opens a new one after a gap', () => {
    const s = new Spans(1);
    [[], [7], [7, 8], [8], [7]].forEach((seen, at) => s.add(at, seen));
    expect(s.list).toEqual([span(7, 0, 3), span(8, 1, 4), span(7, 3, 5)]);
  });
});

describe('the budget of a frame', () => {
  it('is spent in meshes, and lets the last piece run over', () => {
    const b = new Budget(() => 0);
    b.open(10, 5);
    const did: number[] = [];
    for (const n of [6, 6, 6]) b.spend(n, () => did.push(n));
    expect(did).toEqual([6, 6]);
  });

  it('is spent in milliseconds of its own work only', () => {
    let t = 0;
    const b = new Budget(() => t);
    b.open(100, 3);
    t = 50; // the frame round it is slow, which is not its doing
    expect(b.spend(1, () => (t += 2))).toBe(true);
    t += 50;
    expect(b.spend(1, () => (t += 2))).toBe(true);
    expect(b.spend(1, () => (t += 2))).toBe(false);
  });

  it('is new in every frame', () => {
    const b = new Budget(() => 0);
    expect(b.spend(1, () => {})).toBe(false);
    b.open(1, 1);
    expect(b.spend(1, () => {})).toBe(true);
    b.open(1, 1);
    expect(b.spend(1, () => {})).toBe(true);
  });
});

describe('cutting a block into pieces', () => {
  it('keeps the order, loses nothing, and fills them evenly', () => {
    const list = Array.from({ length: 125 }, (_, i) => i);
    const cut = pieces(list, 32);
    expect(cut.flat()).toEqual(list);
    expect(cut.map((p) => p.length)).toEqual([31, 32, 31, 31]);
  });
  it('leaves a small one whole, and any size where there is no limit', () => {
    expect(pieces([1, 2, 3], 32)).toEqual([[1, 2, 3]]);
    expect(pieces([1, 2, 3], Infinity)).toEqual([[1, 2, 3]]);
  });
});
