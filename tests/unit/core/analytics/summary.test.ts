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
  const s = summarize(events, { emails: 2, dropped: 0, returningVisitors: new Set(['vis-1']) });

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
    expect(summarize([], { emails: 0, dropped: 0, returningVisitors: new Set() })).toEqual(
      emptySummary(),
    );
    expect(DAY).toBe(86_400_000);
  });
});
