import { describe, expect, it } from 'vitest';
import { initialsOf, lineGeometry, litCount, maxOf } from '@core/lab/kit';

const BOX = { width: 100, height: 50, pad: 5, cols: 6, rows: 5 };

describe('lab kit geometry', () => {
  it('lights a share of the slots and nothing when there is no max', () => {
    expect(litCount(5, 10, 2)).toBe(1);
    expect(litCount(10, 10, 7)).toBe(7);
    expect(litCount(3, 0, 7)).toBe(0);
    expect(litCount(Number.NaN, 10, 7)).toBe(0);
    expect(litCount(20, 10, 4)).toBe(4);
  });

  it('takes the largest finite value', () => {
    expect(maxOf([1, Number.NaN, 4, -2])).toBe(4);
    expect(maxOf([])).toBe(0);
  });

  it('makes initials from a name', () => {
    expect(initialsOf('Harshvardhan Singh')).toBe('HS');
    expect(initialsOf('  ada  ')).toBe('A');
  });

  it('draws a line over the grid with dots under it lit', () => {
    const g = lineGeometry([0, 10], BOX);
    expect(g.points).toEqual([
      [5, 45],
      [95, 5],
    ]);
    expect(g.path).toBe('M5 45 L95 5');
    expect(g.dots).toHaveLength(30);
    expect(g.dots.some((d) => d.under)).toBe(true);
    expect(JSON.stringify(g)).not.toContain('null');
  });

  it('keeps an all-zero or empty series flat and unlit', () => {
    const flat = lineGeometry([0, 0, 0], BOX);
    expect(flat.points.every((p) => p?.[1] === 45)).toBe(true);
    expect(flat.dots.some((d) => d.under)).toBe(false);
    const none = lineGeometry([], BOX);
    expect(none.path).toBe('');
    expect(none.dots.some((d) => d.under)).toBe(false);
  });
});

describe('lab kit geometry with missing values', () => {
  it('skips a null point and breaks the path there', () => {
    const g = lineGeometry([2, null, 4, 4], { width: 100, height: 50, pad: 5, cols: 4, rows: 5 });
    expect(g.points[1]).toBeNull();
    expect(g.path.match(/M/g)).toHaveLength(2);
    // The dot column at the gap (x = 35) stays unlit.
    expect(g.dots.filter((d) => d.x === 35 && d.under)).toHaveLength(0);
  });
});
