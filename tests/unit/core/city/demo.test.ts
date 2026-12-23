import { describe, expect, it, vi } from 'vitest';
import { SCENES, type Pen } from '@core/city/demo/scenes';
import { toldAt } from '@core/city/demo/run';

/** Records every number a scene draws with. */
function pen(): { p: Pen; numbers: number[]; calls: () => number } {
  const numbers: number[] = [];
  const spy = vi.fn((...args: unknown[]) => {
    for (const a of args.flat()) if (typeof a === 'number') numbers.push(a);
  });
  const c = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => t[k as string] ?? spy,
    set: (t, k, v) => {
      if (k === 'globalAlpha') spy(v);
      t[k as string] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { p: { c, w: 300, accent: 'a', ink: 'b' }, numbers, calls: () => spy.mock.calls.length };
}

describe('project demos', () => {
  it.each(Object.keys(SCENES) as (keyof typeof SCENES)[])('%s draws from start to end', (type) => {
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const { p, numbers, calls } = pen();
      SCENES[type](p, k);
      expect(calls()).toBeGreaterThan(0);
      expect(numbers.every(Number.isFinite)).toBe(true);
    }
  });

  it('tells the story, rests on its result, and starts again', () => {
    expect(toldAt(0)).toBe(0);
    expect(toldAt(1.4)).toBeCloseTo(0.5);
    expect(toldAt(4)).toBe(1);
    expect(toldAt(5.8)).toBe(0);
  });
});
