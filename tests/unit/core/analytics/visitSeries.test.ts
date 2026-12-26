/** ADR-113: the visits graph's three views, from daily totals. */
import { describe, expect, it } from 'vitest';
import { visitSeries } from '@core/analytics/visitSeries';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 16, 12); // Wednesday 16 Dec 2026, noon UTC

/** One visit (and three views) a day, from `from` up to and including today. */
function daily(from: string, now = NOW) {
  const out: Record<string, { views: number; visits: number; emails: number }> = {};
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= now; t += DAY)
    out[new Date(t).toISOString().slice(0, 10)] = { views: 3, visits: 1, emails: 0 };
  return out;
}
const values = (s: ReturnType<typeof visitSeries>) => s.points.map((p) => p.visits);

describe('visitSeries', () => {
  it('7 days: the days up to today, counting visits, a quiet day as 0', () => {
    const days = daily('2026-11-01');
    delete days['2026-12-14'];
    const s = visitSeries(days, NOW, '7d');
    expect(s.points.map((p) => p.key)).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
    ]);
    expect(values(s)).toEqual([1, 1, 1, 1, 0, 1, 1]);
    expect(s.points[0]).toMatchObject({ label: 'Thu 10 Dec', short: 'Thu' });
    expect(s).toMatchObject({ total: 6, since: null });
  });

  it('5 weeks: ISO weeks from Monday, the last one unfinished', () => {
    const s = visitSeries(daily('2026-10-01'), NOW, '5w');
    expect(s.points.map((p) => p.short)).toEqual(['16 Nov', '23 Nov', '30 Nov', '7 Dec', '14 Dec']);
    expect(values(s)).toEqual([7, 7, 7, 7, 3]);
    expect(s.points.map((p) => p.partial)).toEqual([false, false, false, false, true]);
    expect(s.points[4]!.label).toBe('Week of 14 Dec');
  });

  it('6 months: calendar months, also over a new year, the last one unfinished', () => {
    const now = Date.UTC(2027, 1, 10, 23, 59);
    const s = visitSeries(daily('2026-01-01', now), now, '6m');
    expect(s.points.map((p) => p.label)).toEqual([
      'Sep 2026',
      'Oct 2026',
      'Nov 2026',
      'Dec 2026',
      'Jan 2027',
      'Feb 2027',
    ]);
    expect(values(s)).toEqual([30, 31, 30, 31, 31, 10]);
    expect(s.points.map((p) => p.partial)).toEqual([false, false, false, false, false, true]);
  });

  it('a period from before the record began is a gap, and the view says since when', () => {
    const days = daily('2026-12-03'); // a Thursday
    expect(visitSeries(days, NOW, '5w')).toMatchObject({ total: 14, since: '2026-12-03' });
    expect(values(visitSeries(days, NOW, '5w'))).toEqual([null, null, 4, 7, 3]);
    expect(values(visitSeries(days, NOW, '6m'))).toEqual([null, null, null, null, null, 14]);
    const late = visitSeries(daily('2026-12-15'), NOW, '7d');
    expect(values(late)).toEqual([null, null, null, null, null, 1, 1]);
    expect(late.since).toBe('2026-12-15');
  });

  it('a week that ended just before the first day is a gap, not 0', () => {
    expect(values(visitSeries(daily('2026-12-14'), NOW, '5w'))).toEqual([
      null,
      null,
      null,
      null,
      3,
    ]);
  });

  it('with nothing recorded, everything is a gap and there is no total', () => {
    const s = visitSeries({}, NOW, '6m');
    expect(values(s)).toEqual([null, null, null, null, null, null]);
    expect(s).toMatchObject({ total: null, since: null });
  });
});
