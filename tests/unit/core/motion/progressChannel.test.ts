import { combineProgress, createProgressChannel } from '@core/motion/progressChannel';
import { describe, expect, it, vi } from 'vitest';

describe('progress channel', () => {
  it('replays the current value to new subscribers and is monotonic', () => {
    const ch = createProgressChannel();
    ch.set(0.4);
    const cb = vi.fn();
    ch.subscribe(cb);
    expect(cb).toHaveBeenLastCalledWith(0.4);
    ch.set(0.2);
    expect(ch.value()).toBe(0.4);
    ch.set(5);
    expect(ch.value()).toBe(1);
  });

  it('unsubscribes', () => {
    const ch = createProgressChannel();
    const cb = vi.fn();
    const off = ch.subscribe(cb);
    off();
    ch.complete();
    expect(cb).toHaveBeenCalledTimes(1); // only the replay
  });
});

describe('combineProgress', () => {
  it('weights sources and reaches 1 only when all do', () => {
    const a = createProgressChannel();
    const b = createProgressChannel();
    const seen: number[] = [];
    const off = combineProgress([
      [a, 1],
      [b, 4],
    ]).subscribe((v) => seen.push(v));
    a.complete();
    expect(seen.at(-1)).toBeCloseTo(0.2);
    b.set(0.5);
    expect(seen.at(-1)).toBeCloseTo(0.6);
    b.complete();
    expect(seen.at(-1)).toBe(1);
    expect([...seen].sort((x, y) => x - y)).toEqual(seen); // never backwards
    off();
  });
});
