import { describe, expect, it } from 'vitest';
import { retention } from '@core/analytics/retention';

const W1 = Date.UTC(2026, 10, 2);
const W2 = W1 + 7 * 86_400_000;
const W3 = W2 + 7 * 86_400_000;

describe('retention', () => {
  const cohorts = [
    { weekStart: W1, total: 10, back: 3 },
    { weekStart: W2, total: 5, back: 1 },
    { weekStart: W3, total: 8, back: 0 },
  ];

  it('drops the last closed week and pools the rest', () => {
    const r = retention(cohorts, { fromMs: 0, lastClosedWeek: W3 });
    expect(r.rate).toBeCloseTo(4 / 15);
    expect(r.weeks.map((w) => w.weekStart)).toEqual([W1, W2]);
    expect(r.weeks[0]!.rate).toBeCloseTo(0.3);
  });

  it('is null with no cohorts', () => {
    expect(retention([], { fromMs: 0, lastClosedWeek: null })).toEqual({ rate: null, weeks: [] });
  });

  it('keeps only cohorts from the start of the range', () => {
    const r = retention(cohorts, { fromMs: W1 + 1, lastClosedWeek: W3 });
    expect(r.weeks.map((w) => w.weekStart)).toEqual([W2]);
    expect(r.rate).toBeCloseTo(0.2);
  });

  it('orders oldest first', () => {
    const r = retention([...cohorts].reverse(), { fromMs: 0, lastClosedWeek: null });
    expect(r.weeks.map((w) => w.weekStart)).toEqual([W1, W2, W3]);
  });
});
