import { describe, expect, it } from 'vitest';
import { buildDashboard, heatmapCells, RANGE_DAYS, RANGES } from '@core/analytics/dashboard';
import { emptySummary, type Summary } from '@core/analytics/summary';

const DAY = 86_400_000;
const W0 = Date.UTC(2026, 10, 2); // Monday, 2026-W45
const NOW = Date.UTC(2026, 11, 16, 12); // Wednesday 16 Dec 2026, noon UTC; this week starts 14 Dec

const sum = (over: Partial<Summary>): Summary => ({ ...emptySummary(), ...over });
const week = (i: number, views: number) => ({
  weekStart: W0 + i * 7 * DAY,
  summary: sum({ views }),
});
const day = (views: number, visits = 0, emails = 0) => ({ views, visits, emails });
const withViews = (pages: Record<string, number>): Summary =>
  sum({ views: Object.values(pages).reduce((a, b) => a + b, 0), pages });

const base = {
  now: NOW,
  range: '30d' as const,
  current: emptySummary(),
  weeks: [] as { weekStart: number; summary: Summary }[],
  months: [] as { monthKey: string; summary: Summary }[],
  cohorts: [],
  lastClosedWeek: null,
  pages: [] as string[],
};

describe('ranges', () => {
  it('offers 7, 30 and 90 days and all, all being 52 weeks', () => {
    expect(RANGES).toEqual(['7d', '30d', '90d', 'all']);
    expect(RANGE_DAYS).toEqual({ '7d': 7, '30d': 30, '90d': 90, all: 364 });
  });
});

describe('buildDashboard', () => {
  it('shows retention as null and the comparison as null when there is no data', () => {
    const d = buildDashboard({ ...base, cohorts: [] });
    expect(d.retention).toEqual({ rate: null, weeks: [] });
    expect(d.change).toEqual({ views: null, visits: null, emails: null });
    expect(d.empty).toBe(true);
    expect(d.totals).toEqual({ views: 0, visits: 0, emails: 0, avgVisitMs: null, avgPageMs: null });
    expect(d.since).toBeNull();
    expect(d.totalsFrom).toBeNull();
    expect(d.series).toEqual([]);
    expect(d.pages).toEqual([]);
    expect(d.heatmapPages).toEqual([]);
    expect(d.vitals.lcp).toEqual({ regions: [], pages: [] });
    expect(d.noLcp).toBe(0);
    expect(JSON.stringify(d)).not.toContain('NaN');
  });

  it('lists every public page, unvisited ones last with 0 views', () => {
    const d = buildDashboard({
      ...base,
      pages: ['/', '/about', '/privacy'],
      current: withViews({ '/about': 4, '/': 9 }),
    });
    expect(d.pages.map((p) => [p.path, p.views])).toEqual([
      ['/', 9],
      ['/about', 4],
      ['/privacy', 0],
    ]);
  });

  it('adds a viewed real page that is not listed, such as an unlisted project', () => {
    const d = buildDashboard({
      ...base,
      pages: ['/'],
      known: ['/', '/projects/unlisted'],
      current: withViews({ '/projects/unlisted': 2 }),
    });
    expect(d.pages.map((p) => [p.path, p.views])).toEqual([
      ['/projects/unlisted', 2],
      ['/', 0],
    ]);
  });

  it('leaves out stored paths the site has no page for (ADR-121)', () => {
    const d = buildDashboard({
      ...base,
      pages: ['/'],
      current: withViews({ '/lab/x': 3, '/tmp-analytics-preview': 4, '/old': 2, '/': 1 }),
    });
    expect(d.pages.map((p) => p.path)).toEqual(['/']);
  });

  it('counts /about/ as /about, with its time', () => {
    const d = buildDashboard({
      ...base,
      pages: ['/about'],
      current: sum({
        views: 3,
        pages: { '/about': 2, '/about/': 1 },
        pageTime: { '/about': [4000, 1], '/about/': [2000, 1] },
      }),
    });
    expect(d.pages).toEqual([{ path: '/about', views: 3, avgMs: 3000 }]);
  });

  it('takes figure totals from the days in the window once days cover it', () => {
    const weeks = [
      {
        weekStart: Date.UTC(2026, 10, 30),
        summary: sum({ views: 3, visits: 1, days: { '2026-12-01': day(3, 1) } }),
      },
      {
        weekStart: Date.UTC(2026, 11, 7),
        summary: sum({
          views: 6,
          visits: 3,
          emails: 2,
          days: { '2026-12-08': day(4, 2, 1), '2026-12-11': day(2, 1, 1) },
        }),
      },
    ];
    const current = sum({ views: 5, visits: 2, days: { '2026-12-14': day(5, 2) } });
    const d = buildDashboard({ ...base, range: '7d', weeks, current });
    expect(d.totals.views).toBe(d.series.reduce((n, p) => n + p.views, 0));
    expect(d.totals).toMatchObject({ views: 7, visits: 3, emails: 1 });
    // Pages, countries and time still come from whole weeks: the week of 7 Dec.
    expect(d.totalsFrom).toBe('2026-12-07');

    const month = buildDashboard({ ...base, weeks, current });
    expect(month.totals).toMatchObject({ views: 14, visits: 6, emails: 2 });
    expect(month.totalsFrom).toBeNull();
  });

  it('all keeps the older months in its totals even when days cover 52 weeks', () => {
    const months = [
      { monthKey: '2025-01', summary: sum({ views: 50, days: { '2025-01-05': day(50) } }) },
    ];
    const current = sum({ views: 5, days: { '2026-12-14': day(5) } });
    const d = buildDashboard({ ...base, range: 'all', months, current });
    expect(d.series).toHaveLength(364);
    expect(d.totals.views).toBe(55);
    expect(d.totalsFrom).toBe('2025-01-01');
  });

  it('gives each page its average time, null when no leave was recorded', () => {
    const d = buildDashboard({
      ...base,
      pages: ['/', '/about'],
      current: { ...withViews({ '/': 3, '/about': 1 }), pageTime: { '/': [6000, 2] } },
    });
    expect(d.pages).toEqual([
      { path: '/', views: 3, avgMs: 3000 },
      { path: '/about', views: 1, avgMs: null },
    ]);
  });

  it('averages time over visits and over pages left, null with none', () => {
    const d = buildDashboard({
      ...base,
      current: sum({ views: 4, visits: 2, timeMs: 9000, leaves: 3 }),
    });
    expect(d.totals.avgVisitMs).toBe(4500);
    expect(d.totals.avgPageMs).toBe(3000);
    const none = buildDashboard({ ...base, current: sum({ views: 2, timeMs: 9000 }) });
    expect(none.totals.avgVisitMs).toBeNull();
    expect(none.totals.avgPageMs).toBeNull();
  });

  it('reports retention from cohorts inside the range, without the newest closed week', () => {
    const W1 = Date.UTC(2026, 10, 2);
    const W2 = Date.UTC(2026, 10, 9);
    const W3 = Date.UTC(2026, 10, 30);
    const cohorts = [
      { weekStart: W1, total: 10, back: 3 },
      { weekStart: W2, total: 5, back: 1 },
      { weekStart: W3, total: 8, back: 0 },
    ];
    const all = buildDashboard({ ...base, range: 'all', cohorts, lastClosedWeek: W3 });
    expect(all.retention.rate).toBeCloseTo(4 / 15);
    expect(all.retention.weeks).toEqual([
      { label: 'Week of 2 Nov', rate: 0.3, total: 10 },
      { label: 'Week of 9 Nov', rate: 0.2, total: 5 },
    ]);
    // 30 days back from 16 Dec noon is 16 Nov: the weeks of 2 and 9 Nov fall outside.
    const month = buildDashboard({ ...base, cohorts, lastClosedWeek: W3 });
    expect(month.retention).toEqual({ rate: null, weeks: [] });
  });

  it("leaves this week out of retention: 7 days with only this week's visitors reads null", () => {
    const lastClosed = Date.UTC(2026, 11, 7);
    const thisWeek = Date.UTC(2026, 11, 14);
    const cohorts = [
      { weekStart: lastClosed, total: 3, back: 1 },
      { weekStart: thisWeek, total: 4, back: 0 },
    ];
    const d = buildDashboard({ ...base, range: '7d', cohorts, lastClosedWeek: lastClosed });
    expect(d.retention).toEqual({ rate: null, weeks: [] });
  });

  it('has no column for this week in longer ranges', () => {
    const cohorts = [23, 30].map((n) => ({ weekStart: Date.UTC(2026, 10, n), total: 4, back: 1 }));
    cohorts.push({ weekStart: Date.UTC(2026, 11, 7), total: 5, back: 2 });
    cohorts.push({ weekStart: Date.UTC(2026, 11, 14), total: 6, back: 0 });
    const d = buildDashboard({ ...base, cohorts, lastClosedWeek: Date.UTC(2026, 11, 7) });
    expect(d.retention.weeks.map((w) => w.label)).toEqual(['Week of 23 Nov', 'Week of 30 Nov']);
    expect(d.retention.rate).toBeCloseTo(0.25);
  });

  it('takes the weeks that reach into the window, plus this week', () => {
    const weeks = [1, 2, 3, 4, 5, 6].map((v, i) => week(i, v));
    const d = buildDashboard({ ...base, current: sum({ views: 100 }), weeks });
    expect(d.totals.views).toBe(100 + 3 + 4 + 5 + 6);
    expect(d.series.map((p) => p.views)).toEqual([3, 4, 5, 6, 100]);
    expect(d.series.at(-1)).toEqual({
      key: '2026-W51',
      label: 'Week of 14 Dec',
      views: 100,
      visits: 0,
    });
    const seven = buildDashboard({ ...base, range: '7d', current: sum({ views: 100 }), weeks });
    expect(seven.totals.views).toBe(106);
  });

  it('all time adds every month and week, months first in the series', () => {
    const d = buildDashboard({
      ...base,
      range: 'all',
      current: sum({ views: 1, emails: 1 }),
      weeks: [week(0, 10)],
      months: [
        { monthKey: '2026-10', summary: sum({ views: 1000 }) },
        { monthKey: '2025-09', summary: sum({ views: 100, emails: 2 }) },
      ],
    });
    expect(d.totals.views).toBe(1111);
    expect(d.totals.emails).toBe(3);
    expect(d.series.map((p) => p.label)).toEqual([
      'Sep 2025',
      'Oct 2026',
      'Week of 2 Nov',
      'Week of 14 Dec',
    ]);
    expect(d.empty).toBe(false);
  });

  it('90d includes a closed month that ends inside the window', () => {
    // 90 days back from 16 Dec noon is 17 Sep.
    const d = buildDashboard({
      ...base,
      range: '90d',
      months: [
        { monthKey: '2026-08', summary: sum({ views: 1000 }) },
        { monthKey: '2026-09', summary: sum({ views: 100 }) },
      ],
      weeks: [
        { weekStart: Date.UTC(2026, 8, 7), summary: sum({ views: 50 }) },
        { weekStart: Date.UTC(2026, 8, 14), summary: sum({ views: 10 }) },
      ],
    });
    expect(d.totals.views).toBe(110);
  });

  it('uses daily points when the window has daily totals, weekly points before that', () => {
    const weeks = [
      {
        weekStart: Date.UTC(2026, 10, 30),
        summary: sum({ views: 3, visits: 1, days: { '2026-12-01': day(3, 1) } }),
      },
    ];
    const current = sum({ views: 5, visits: 2, days: { '2026-12-14': day(5, 2) } });
    const d = buildDashboard({ ...base, range: '7d', weeks, current });
    expect(d.series).toHaveLength(7);
    expect(d.series[0]).toEqual({ key: '2026-12-10', label: 'Thu 10 Dec', views: 0, visits: 0 });
    expect(d.series[4]).toEqual({ key: '2026-12-14', label: 'Mon 14 Dec', views: 5, visits: 2 });
    expect(d.series.at(-1)!.key).toBe('2026-12-16');

    const w = buildDashboard({ ...base, weeks, current });
    expect(w.series).toEqual([
      { key: '2026-W49', label: 'Week of 30 Nov', views: 3, visits: 1 },
      { key: '2026-W51', label: 'Week of 14 Dec', views: 5, visits: 2 },
    ]);
  });

  it('says since when the range starts before the first daily totals', () => {
    const current = sum({ views: 1, days: { '2026-12-14': day(1) } });
    expect(buildDashboard({ ...base, current }).since).toBe('2026-12-14');
    expect(buildDashboard({ ...base, range: '7d', current }).since).toBe('2026-12-14');
    const early = sum({ views: 1, days: { '2026-12-10': day(1) } });
    expect(buildDashboard({ ...base, range: '7d', current: early }).since).toBeNull();
  });

  it('compares with the previous window only when days cover both', () => {
    const weeks = [
      {
        weekStart: Date.UTC(2026, 10, 30),
        summary: sum({ views: 20, days: { '2026-12-03': day(20, 10) } }),
      },
      {
        weekStart: Date.UTC(2026, 11, 7),
        summary: sum({ views: 10, days: { '2026-12-12': day(10, 4, 2) } }),
      },
    ];
    const current = sum({ views: 20, days: { '2026-12-15': day(20, 6) } });
    const d = buildDashboard({ ...base, range: '7d', weeks, current });
    expect(d.change).toEqual({ views: 0.5, visits: 0, emails: null });

    const late = [
      { ...weeks[0]!, summary: sum({ views: 20, days: { '2026-12-04': day(20, 10) } }) },
      weeks[1]!,
    ];
    const short = buildDashboard({ ...base, range: '7d', weeks: late, current });
    expect(short.change).toEqual({ views: null, visits: null, emails: null });
  });

  it('orders vitals regions alphabetically and pages by most readings', () => {
    const current = sum({
      views: 1,
      noLcp: 2,
      vitals: {
        lcp: {
          regions: { EU: [1, 0, 0], AS: [0, 1, 1], NA: [0, 0, 0] },
          pages: { '/a': [1, 0, 0], '/b': [2, 1, 0], '/c': [1, 0, 0] },
        },
        inp: { regions: {}, pages: {} },
        cls: { regions: {}, pages: {} },
      },
    });
    const d = buildDashboard({ ...base, pages: ['/a', '/b'], known: ['/c'], current });
    expect(d.vitals.lcp.regions).toEqual([
      { region: 'AS', split: [0, 1, 1] },
      { region: 'EU', split: [1, 0, 0] },
    ]);
    expect(d.vitals.lcp.pages.map((p) => p.path)).toEqual(['/b', '/a', '/c']);
    expect(d.vitals.inp).toEqual({ regions: [], pages: [] });
    const unknown = buildDashboard({ ...base, pages: ['/a'], current });
    expect(unknown.vitals.lcp.pages.map((p) => p.path)).toEqual(['/a']);
    expect(d.noLcp).toBe(2);
  });

  it('ranks top lists by count, ties by name, ten at most', () => {
    const refs = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`r${String(i).padStart(2, '0')}`, i < 3 ? 5 : 1]),
    );
    const d = buildDashboard({ ...base, current: sum({ views: 1, refs }) });
    expect(d.top.refs).toHaveLength(10);
    expect(d.top.refs.slice(0, 4)).toEqual([
      ['r00', 5],
      ['r01', 5],
      ['r02', 5],
      ['r03', 1],
    ]);
  });

  it('lists the real pages that have clicks, with the dropped count', () => {
    const d = buildDashboard({
      ...base,
      pages: ['/', '/about'],
      current: sum({
        views: 1,
        dropped: 7,
        clicks: { '/|desktop': { '1,2': 3 }, '/about|phone': { '0,0': 1 } },
      }),
    });
    expect(d.heatmapPages).toEqual(['/', '/about']);
    const forged = buildDashboard({
      ...base,
      pages: ['/', '/about'],
      current: sum({
        views: 1,
        clicks: {
          '/lab/logout|desktop': { '0,0': 1 },
          '/tmp-analytics-preview|desktop': { '0,0': 4 },
          '/|phone': { '0,0': 1 },
        },
      }),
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
