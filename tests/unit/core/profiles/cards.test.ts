import { describe, expect, it } from 'vitest';
import { profileCards } from '@core/profiles/cards';
import type { Profile, Snapshot } from '@core/profiles/types';

const DAY = 864e5;
const NOW = Date.UTC(2026, 11, 18, 12);
const day = (ago: number) => new Date(NOW - ago * DAY).toISOString().slice(0, 10);
const p: Profile = {
  id: 1,
  name: 'LinkedIn',
  link: 'https://www.linkedin.com/in/x',
  kind: 'manual',
  username: null,
  metrics: ['followers', 'views'],
  lastError: null,
  updatedAt: null,
};
const card = (snaps: Snapshot[]) => profileCards([p], new Map([[1, snaps]]), NOW)[0]!;

describe('profileCards', () => {
  it('shows no change with only one snapshot', () => {
    const c = card([{ day: day(0), values: { followers: 4, views: null } }]);
    expect(c.rows[0]).toMatchObject({ metric: 'followers', value: 4, change: null });
    expect(c.lastDay).toBe(day(0));
  });

  it('compares with the latest snapshot at least 7 days older', () => {
    const c = card([
      { day: day(10), values: { followers: 5 } },
      { day: day(3), values: { followers: 7 } },
      { day: day(0), values: { followers: 9 } },
    ]);
    expect(c.rows[0]).toMatchObject({ value: 9, change: 4 });
  });

  it('keeps a missing number missing', () => {
    const c = card([
      { day: day(8), values: { followers: 5, views: 10 } },
      { day: day(0), values: { followers: 6, views: null } },
    ]);
    expect(c.rows[1]).toMatchObject({ metric: 'views', value: null, change: null });
  });

  it('gives a 90-day series with gaps as null', () => {
    const c = card([
      { day: day(100), values: { followers: 1 } },
      { day: day(2), values: { followers: 2 } },
      { day: day(0), values: { followers: 3 } },
    ]);
    const s = c.rows[0]!.series;
    expect(s).toHaveLength(90);
    expect(s.at(-1)).toBe(3);
    expect(s.at(-2)).toBeNull();
    expect(s.at(-3)).toBe(2);
    expect(s.filter((v) => v !== null)).toEqual([2, 3]);
  });

  it('has empty rows before any snapshot', () => {
    const c = card([]);
    expect(c.lastDay).toBeNull();
    expect(c.rows.map((r) => r.value)).toEqual([null, null]);
  });
});
