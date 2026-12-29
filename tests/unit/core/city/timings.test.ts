/** ADR-120: the engine's stages and its steady frame rate, from clock readings alone. */
import { describe, expect, it } from 'vitest';
import {
  SETTLE_MS,
  Steady,
  timingsOf,
  WINDOW_MS,
} from '../../../../src/core/city/halcyon/engine/timings';

const marks = {
  began: 100,
  paths: 150,
  renderer: 250,
  files: 600,
  city: 1500, // another mark, not a stage's end
  built: 1600,
  lit: 1900,
  'compiled 85': 700,
  shaders: 2700,
  'on screen': 2800,
};

describe('timingsOf', () => {
  it('cuts the time into stages that touch and never overlap', () => {
    const t = timingsOf(marks)!;
    expect(t).toEqual({
      began: 100,
      shown: 2800,
      files: 400,
      renderer: 100,
      build: 1000,
      sky: 300,
      shaders: 800,
      draw: 100,
    });
    const { began, shown, ...stages } = t;
    expect(Object.values(stages).reduce((a, b) => a + b, 0)).toBe(shown - began);
  });

  it('says nothing when a mark is missing or out of order', () => {
    const { lit: _lit, ...rest } = marks;
    expect(timingsOf(rest)).toBeNull();
    expect(timingsOf({ ...marks, lit: 5000 })).toBeNull();
  });
});

describe('Steady', () => {
  const run = (until: number, step: number, drawn: (t: number) => boolean = () => true) => {
    const said: number[] = [];
    const s = new Steady((fps) => void said.push(fps));
    for (let t = 0; t <= until; t += step) s.tick(t, drawn(t));
    return said;
  };

  it('waits for things to settle, then counts once', () => {
    expect(run(SETTLE_MS + WINDOW_MS - 100, 20)).toEqual([]);
    const said = run(60_000, 20);
    expect(said).toHaveLength(1);
    expect(said[0]).toBeCloseTo(50, 0);
  });

  it('begins again when the city was not drawn', () => {
    const covered = (t: number) => t < 5000 || t > 6000;
    expect(run(6000 + SETTLE_MS + WINDOW_MS - 100, 20, covered)).toEqual([]);
    expect(run(60_000, 20, covered)[0]).toBeCloseTo(50, 0);
    expect(run(60_000, 20, () => false)).toEqual([]);
  });
});
