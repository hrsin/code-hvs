import { describe, expect, it } from 'vitest';
import { buildDashboard, heatmapCells } from '@core/analytics/dashboard';
import { emptySummary, type Summary } from '@core/analytics/summary';

const DAY = 86_400_000;
const W0 = Date.UTC(2026, 10, 2); // Monday, 2026-W45
const NOW = Date.UTC(2026, 11, 16);

const sum = (over: Partial<Summary>): Summary => ({ ...emptySummary(), ...over });
const week = (i: number, views: number) => ({
  weekStart: W0 + i * 7 * DAY,
  summary: sum({ views }),
});

describe('buildDashboard', () => {
  it('reports an empty site as empty, with zeros', () => {
    const d = buildDashboard({
      now: NOW,
      range: 'all',
      current: emptySummary(),
      weeks: [],
      months: [],
    });
    expect(d.empty).toBe(true);
    expect(d.totals).toEqual({ views: 0, visits: 0, returningVisits: 0, avgTimeMs: 0, emails: 0 });
    expect(d.series).toEqual([]);
    expect(d.heatmapPages).toEqual([]);
  });

  it('30 days uses this week plus the latest four closed weeks', () => {
    const weeks = [1, 2, 3, 4, 5, 6].map((v, i) => week(i, v));
    const d = buildDashboard({
      now: NOW,
      range: '30d',
      current: sum({ views: 100 }),
      weeks,
      months: [],
    });
    expect(d.totals.views).toBe(100 + 3 + 4 + 5 + 6);
    expect(d.series.map((p) => p.views)).toEqual([3, 4, 5, 6, 100]);
    expect(d.series.at(-1)!.label).toBe('This week');
    const seven = buildDashboard({
      now: NOW,
      range: '7d',
      current: sum({ views: 100 }),
      weeks,
      months: [],
    });
    expect(seven.totals.views).toBe(106);
  });

  it('all time adds months, weeks and this week', () => {
    const d = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({ views: 1, emails: 1 }),
      weeks: [week(0, 10)],
      months: [
        { monthKey: '2026-09', summary: sum({ views: 100, emails: 2 }) },
        { monthKey: '2026-10', summary: sum({ views: 1000 }) },
      ],
    });
    expect(d.totals.views).toBe(1111);
    expect(d.totals.emails).toBe(3);
    expect(d.series.map((p) => p.label)).toEqual(['2026-09', '2026-10', '2026-W45', 'This week']);
    expect(d.empty).toBe(false);
  });

  it('ranks top lists by count, ties by name, ten at most', () => {
    const pages = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`/p${String(i).padStart(2, '0')}`, i < 3 ? 5 : 1]),
    );
    const d = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({ views: 1, pages }),
      weeks: [],
      months: [],
    });
    expect(d.top.pages).toHaveLength(10);
    expect(d.top.pages.slice(0, 4)).toEqual([
      ['/p00', 5],
      ['/p01', 5],
      ['/p02', 5],
      ['/p03', 1],
    ]);
  });

  it('gives each region its middle speed band and the share slower than 2.5 s', () => {
    const d = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({ views: 1, speed: { AS: [0, 0, 3, 0, 0, 1], EU: [0, 0, 0, 0, 0, 2] } }),
      weeks: [],
      months: [],
    });
    expect(d.speed).toEqual([
      { continent: 'AS', medianBucketLabel: '≤ 1 s', slowShare: 0.25 },
      { continent: 'EU', medianBucketLabel: '> 4 s', slowShare: 1 },
    ]);
  });

  it('averages time over pages left, and is 0 with none', () => {
    const d = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({ views: 2, timeMs: 9000, leaves: 3 }),
      weeks: [],
      months: [],
    });
    expect(d.totals.avgTimeMs).toBe(3000);
    const none = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({ views: 2, timeMs: 9000 }),
      weeks: [],
      months: [],
    });
    expect(none.totals.avgTimeMs).toBe(0);
  });

  it('lists the pages that have clicks, with the dropped count', () => {
    const d = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({
        views: 1,
        dropped: 7,
        clicks: { '/|desktop': { '1,2': 3 }, '/about|phone': { '0,0': 1 } },
      }),
      weeks: [],
      months: [],
    });
    expect(d.heatmapPages).toEqual(['/', '/about']);
    const forged = buildDashboard({
      now: NOW,
      range: 'all',
      current: sum({
        views: 1,
        clicks: { '/lab/logout|desktop': { '0,0': 1 }, '/|phone': { '0,0': 1 } },
      }),
      weeks: [],
      months: [],
    });
    expect(forged.heatmapPages).toEqual(['/']);
    expect(d.dropped).toBe(7);
  });
});

describe('heatmapCells', () => {
  it('returns the cells for one page and device', () => {
    const s = sum({ clicks: { '/|desktop': { '1,2': 3, '0,49': 1 }, '/|phone': { '5,5': 9 } } });
    expect(heatmapCells(s, '/', 'desktop')).toEqual([
      { c: 1, r: 2, n: 3 },
      { c: 0, r: 49, n: 1 },
    ]);
    expect(heatmapCells(s, '/nope', 'desktop')).toEqual([]);
  });
});
