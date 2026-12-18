import { describe, expect, it } from 'vitest';
import {
  monthEnd,
  monthKey,
  monthStart,
  weekEnd,
  weekKey,
  weekMonth,
  weekStart,
} from '@core/analytics/periods';
import {
  emptySummary,
  GRID,
  mergeSummaries,
  speedBucket,
  summarize,
} from '@core/analytics/summary';
import type { StoredEvent } from '@core/analytics/events';
import { readSummary } from '@core/analytics/readSummary';

const DAY = 86_400_000;

describe('periods (ISO weeks, UTC)', () => {
  it('starts weeks on Monday 00:00 UTC', () => {
    expect(weekStart(Date.UTC(2026, 11, 20, 23, 59))).toBe(Date.UTC(2026, 11, 14));
    expect(weekStart(Date.UTC(2026, 11, 14))).toBe(Date.UTC(2026, 11, 14));
    expect(weekEnd(Date.UTC(2026, 11, 15))).toBe(Date.UTC(2026, 11, 21));
  });

  it('names weeks by ISO year and puts each in the month of its Thursday', () => {
    expect(weekKey(Date.UTC(2026, 11, 31))).toBe('2026-W53');
    expect(weekKey(Date.UTC(2027, 0, 1))).toBe('2026-W53');
    expect(weekKey(Date.UTC(2027, 0, 4))).toBe('2027-W01');
    expect(weekMonth(weekStart(Date.UTC(2026, 11, 31)))).toBe('2026-12');
    expect(weekMonth(weekStart(Date.UTC(2027, 0, 1)))).toBe('2026-12');
    expect(weekMonth(weekStart(Date.UTC(2026, 2, 1)))).toBe('2026-02');
  });

  it('bounds months', () => {
    expect(monthStart(Date.UTC(2026, 11, 18, 5))).toBe(Date.UTC(2026, 11, 1));
    expect(monthEnd(Date.UTC(2026, 11, 18))).toBe(Date.UTC(2027, 0, 1));
    expect(monthKey(Date.UTC(2026, 0, 31))).toBe('2026-01');
  });
});

const base = { at: 1, country: 'DE', continent: 'EU', device: 'phone' as const };
const events: StoredEvent[] = [
  {
    ...base,
    t: 'view',
    view: 'a',
    path: '/',
    w: 390,
    h: 800,
    first: true,
    visitor: 'vis-1',
    refHost: 'linkedin.com',
  },
  { ...base, t: 'view', view: 'b', path: '/', w: 390, h: 800, visitor: 'vis-1' },
  { ...base, t: 'view', view: 'c', path: '/projects/daq-board', w: 390, h: 800 },
  { ...base, t: 'leave', view: 'a', ms: 4000 },
  { ...base, t: 'click', view: 'a', x: 0.01, y: 0.01 },
  { ...base, t: 'click', view: 'b', x: 0.99, y: 0.999 },
  { ...base, t: 'speed', view: 'a', ttfb: 150 },
  { ...base, t: 'speed', view: 'b', ttfb: 100, lcp: 5000 },
  { ...base, continent: null, country: null, t: 'speed', view: 'c', ttfb: 600 },
];

describe('summaries', () => {
  const s = summarize(events, {
    emails: 2,
    emailDays: {},
    dropped: 0,
    returningVisitors: new Set(['vis-1']),
  });

  it('counts views, visits, returning visits, pages, projects and time', () => {
    expect(s).toMatchObject({
      views: 3,
      visits: 1,
      returningVisits: 1,
      timeMs: 4000,
      leaves: 1,
      emails: 2,
      pages: { '/': 2, '/projects/daq-board': 1 },
      projects: { 'daq-board': 1 },
      countries: { DE: 3 },
      continents: { EU: 3 },
      devices: { phone: 3 },
      refs: { 'linkedin.com': 1 },
    });
  });

  it('buckets load speed by continent, using the largest paint when known', () => {
    expect(s.speed.EU).toEqual([1, 0, 0, 0, 0, 1]);
    expect(s.speed['??']).toEqual([0, 0, 1, 0, 0, 0]);
    expect(speedBucket(200)).toBe(0);
    expect(speedBucket(201)).toBe(1);
    expect(speedBucket(4000)).toBe(4);
    expect(speedBucket(4001)).toBe(5);
  });

  it('puts clicks on the page grid of the view they belong to', () => {
    expect(GRID).toEqual({ cols: 20, rows: 50 });
    expect(s.clicks['/|phone']).toEqual({ '0,0': 1, '19,49': 1 });
  });

  it('keeps no visitor or view IDs', () => {
    const text = JSON.stringify(s);
    for (const secret of ['vis-1', '"a"', '"b"', '"c"']) expect(text).not.toContain(secret);
  });

  it('merges by adding every count', () => {
    const twice = mergeSummaries(s, s);
    expect(twice.views).toBe(6);
    expect(twice.pages['/']).toBe(4);
    expect(twice.speed.EU).toEqual([2, 0, 0, 0, 0, 2]);
    expect(twice.clicks['/|phone']!['19,49']).toBe(2);
    expect(mergeSummaries(s, emptySummary())).toEqual(s);
    expect(mergeSummaries(emptySummary(), s)).toEqual(s);
  });

  it('summarizes nothing to an empty summary', () => {
    expect(
      summarize([], {
        emails: 0,
        emailDays: {},
        dropped: 0,
        returningVisitors: new Set(),
      }),
    ).toEqual(emptySummary());
    expect(DAY).toBe(86_400_000);
  });
});

const extras = (emailDays: Record<string, number> = {}) => ({
  emails: Object.values(emailDays).reduce((a, b) => a + b, 0),
  emailDays,
  dropped: 0,
  returningVisitors: new Set<string>(),
});
const D18 = Date.UTC(2026, 11, 18, 10);
const D19 = Date.UTC(2026, 11, 19, 10);
const b = { country: 'DE', continent: 'EU', device: 'desktop' as const };

describe('summary v2', () => {
  it('counts views, first visits and emails per UTC day', () => {
    const s = summarize(
      [
        { ...b, at: D18, t: 'view', view: 'a', path: '/', w: 1, h: 1, first: true },
        { ...b, at: D18 + 5, t: 'view', view: 'b', path: '/', w: 1, h: 1 },
        { ...b, at: D19, t: 'view', view: 'c', path: '/', w: 1, h: 1 },
      ],
      extras({ '2026-12-19': 2 }),
    );
    expect(s.days).toEqual({
      '2026-12-18': { views: 2, visits: 1, emails: 0 },
      '2026-12-19': { views: 1, visits: 0, emails: 2 },
    });
  });

  it("adds leave time to the leave's page, and skips the page when its view is in an earlier week", () => {
    const s = summarize(
      [
        { ...b, at: D18, t: 'view', view: 'v1', path: '/about', w: 1, h: 1 },
        { ...b, at: D18, t: 'leave', view: 'v1', ms: 3000 },
        { ...b, at: D18, t: 'leave', view: 'v9', ms: 500 },
      ],
      extras(),
    );
    expect(s.pageTime).toEqual({ '/about': [3000, 1] });
    expect([s.timeMs, s.leaves]).toEqual([3500, 2]);
  });

  it('counts INP/CLS of a leave whose view is in an earlier week by region, with no page entry', () => {
    const s = summarize(
      [{ ...b, at: D18, t: 'leave', view: 'v9', ms: 5, inp: 600, cls: 0.5 }] as StoredEvent[],
      extras(),
    );
    expect(s.vitals.inp.regions.EU).toEqual([0, 0, 1]);
    expect(s.vitals.cls.regions.EU).toEqual([0, 0, 1]);
    expect(s.vitals.inp.pages).toEqual({});
    expect(s.pageTime).toEqual({});
  });

  it("buckets LCP by the view's continent, falling back to the speed event's", () => {
    const s = summarize(
      [
        { ...b, continent: 'AS', at: D18, t: 'view', view: 'v1', path: '/', w: 1, h: 1 },
        { ...b, continent: 'EU', at: D18, t: 'speed', view: 'v1', ttfb: 1, lcp: 1000 },
        { ...b, continent: 'EU', at: D18, t: 'speed', view: 'v9', ttfb: 1, lcp: 1000 },
      ] as StoredEvent[],
      extras(),
    );
    expect(s.vitals.lcp.regions).toEqual({ AS: [1, 0, 0], EU: [1, 0, 0] });
  });

  it('skips a vital that is not a finite number', () => {
    const s = summarize(
      [
        { ...b, at: D18, t: 'leave', view: 'v1', ms: 5, inp: Number.NaN, cls: Infinity },
      ] as StoredEvent[],
      extras(),
    );
    expect(s.vitals.inp.regions).toEqual({});
    expect(s.vitals.cls.regions).toEqual({});
  });

  it('splits LCP by region and page, INP/CLS from leaves, and counts speed events without LCP', () => {
    const s = summarize(
      [
        { ...b, continent: 'AS', at: D18, t: 'view', view: 'v1', path: '/', w: 1, h: 1 },
        { ...b, at: D18, t: 'view', view: 'v2', path: '/x', w: 1, h: 1 },
        { ...b, continent: 'AS', at: D18, t: 'speed', view: 'v1', ttfb: 100, lcp: 1800 },
        { ...b, at: D18, t: 'speed', view: 'v2', ttfb: 100 },
        { ...b, at: D18, t: 'leave', view: 'v1', ms: 10, inp: 600, cls: 0.05 },
      ] as StoredEvent[],
      extras(),
    );
    expect(s.vitals.lcp.regions.AS).toEqual([1, 0, 0]);
    expect(s.vitals.lcp.pages['/']).toEqual([1, 0, 0]);
    expect(s.vitals.inp.pages['/']).toEqual([0, 0, 1]);
    expect(s.vitals.cls.pages['/']).toEqual([1, 0, 0]);
    expect(s.noLcp).toBe(1);
  });

  it('merges days, pageTime, vitals and noLcp', () => {
    const one = summarize(
      [
        { ...b, at: D18, t: 'view', view: 'v1', path: '/', w: 1, h: 1 },
        { ...b, at: D18, t: 'leave', view: 'v1', ms: 100, inp: 100, cls: 0.5 },
        { ...b, at: D18, t: 'speed', view: 'v1', ttfb: 1 },
      ] as StoredEvent[],
      extras({ '2026-12-18': 1 }),
    );
    const two = mergeSummaries(one, one);
    expect(two.days['2026-12-18']).toEqual({ views: 2, visits: 0, emails: 2 });
    expect(two.pageTime['/']).toEqual([200, 2]);
    expect(two.vitals.inp.regions.EU).toEqual([2, 0, 0]);
    expect(two.vitals.cls.pages['/']).toEqual([0, 0, 2]);
    expect(two.noLcp).toBe(2);
  });

  it('readSummary fills missing fields of a summary saved before v2', () => {
    const old = {
      views: 3,
      visits: 1,
      returningVisits: 0,
      timeMs: 0,
      leaves: 0,
      pages: {},
      projects: {},
      countries: {},
      continents: {},
      devices: {},
      refs: {},
      emails: 0,
      speed: {},
      clicks: {},
      dropped: 0,
    };
    const s = readSummary(old);
    expect(s.days).toEqual({});
    expect(s.pageTime).toEqual({});
    expect(s.noLcp).toBe(0);
    expect(s.vitals.inp).toEqual({ regions: {}, pages: {} });
    expect(mergeSummaries(s, emptySummary()).views).toBe(3);
  });

  it('readSummary returns an empty summary for null or junk', () => {
    expect(readSummary(null)).toEqual(emptySummary());
    expect(readSummary('x')).toEqual(emptySummary());
    expect(readSummary({ views: 'many', days: 4 })).toEqual(emptySummary());
  });
});
