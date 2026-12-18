import { describe, expect, it } from 'vitest';
import { retention } from '@core/analytics/retention';

const W1 = Date.UTC(2026, 10, 2);
const W2 = W1 + 7 * 86_400_000;
const W3 = W2 + 7 * 86_400_000;
const LATER = W3 + 7 * 86_400_000; // this week, after every cohort below

describe('retention', () => {
  const cohorts = [
    { weekStart: W1, total: 10, back: 3 },
    { weekStart: W2, total: 5, back: 1 },
    { weekStart: W3, total: 8, back: 0 },
  ];

  it('drops the last closed week and pools the rest', () => {
    const r = retention(cohorts, { fromMs: 0, lastClosedWeek: W3, currentWeek: LATER });
    expect(r.rate).toBeCloseTo(4 / 15);
    expect(r.weeks.map((w) => w.weekStart)).toEqual([W1, W2]);
    expect(r.weeks[0]!.rate).toBeCloseTo(0.3);
  });

  it('is null with no cohorts', () => {
    expect(retention([], { fromMs: 0, lastClosedWeek: null, currentWeek: LATER })).toEqual({
      rate: null,
      weeks: [],
    });
  });

  it('keeps only cohorts from the start of the range', () => {
    const r = retention(cohorts, { fromMs: W1 + 1, lastClosedWeek: W3, currentWeek: LATER });
    expect(r.weeks.map((w) => w.weekStart)).toEqual([W2]);
    expect(r.rate).toBeCloseTo(0.2);
  });

  it('orders oldest first', () => {
    const r = retention([...cohorts].reverse(), {
      fromMs: 0,
      lastClosedWeek: null,
      currentWeek: LATER,
    });
    expect(r.weeks.map((w) => w.weekStart)).toEqual([W1, W2, W3]);
  });

  it('drops this week and any later week: their visitors cannot have come back yet', () => {
    const r = retention(cohorts, { fromMs: 0, lastClosedWeek: W1, currentWeek: W2 });
    expect(r).toEqual({ rate: null, weeks: [] });
  });
});
