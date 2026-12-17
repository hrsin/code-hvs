import { describe, expect, it } from 'vitest';
import {
  ASPECT,
  goesRound,
  measureRoom,
  offset,
  standingAt,
  stretch,
  takesWheel,
  within,
} from '@core/city/projects/room';

describe('measureRoom', () => {
  it.each([
    [1440, 500],
    [2560, 900],
    [360, 260],
    [844, 200],
  ])('hangs an 8 by 5 screen in the middle of %i × %i, whole', (w, h) => {
    const r = measureRoom(w, h, 1);
    expect(r.width / r.height).toBeCloseTo(ASPECT);
    expect(r.width).toBeLessThan(w);
    expect(r.middle - r.height / 2).toBeGreaterThan(0);
    expect(r.middle + r.height / 2).toBeLessThan(h);
  });

  it('is the same on both sides, and nearer towards them', () => {
    const { along, near } = measureRoom(1440, 500, 1);
    expect(along[0]!).toBeCloseTo(-along[1439]!, 3);
    expect(near[720]!).toBeCloseTo(1, 3);
    expect(near[0]!).toBeGreaterThan(1.05);
    for (let x = 1; x < 1440; x++) expect(along[x]!).toBeGreaterThan(along[x - 1]!);
  });

  it('is the same room on a denser display', () => {
    const one = measureRoom(1000, 500, 1);
    const two = measureRoom(2000, 1000, 2);
    expect(two.width / 2).toBeCloseTo(one.width);
  });
});

describe('where you stand', () => {
  it('goes round with five, and has ends with fewer', () => {
    expect([goesRound(5), goesRound(4)]).toEqual([true, false]);
    expect([standingAt(5, 5), standingAt(-1, 5), standingAt(7, 2), standingAt(-1, 2)]).toEqual([
      0, 4, 1, 0,
    ]);
    expect([within(7, 5), within(7, 2)]).toEqual([7, 1]);
  });

  it('takes the short way round', () => {
    expect(offset(4, 0, 5)).toBe(-1);
    expect(offset(0, 4, 5)).toBe(1);
    expect(offset(1, 11, 5)).toBe(0);
    expect(offset(1, 0, 2)).toBe(1);
  });

  it('gives a little past an end, and nowhere else', () => {
    expect(stretch(-1, 3)).toBeCloseTo(-0.3);
    expect(stretch(1.4, 3)).toBe(1.4);
    expect(stretch(-1, 5)).toBe(-1);
  });

  it('lets the page have the wheel at either end', () => {
    expect([takesWheel(1, 0, 5), takesWheel(1, 4, 5)]).toEqual([true, false]);
    expect([takesWheel(-1, 0, 5), takesWheel(-1, 1, 5)]).toEqual([false, true]);
    expect(takesWheel(1, 0, 1)).toBe(false);
  });
});
