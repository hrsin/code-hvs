/** ADR-114: visits by kind of device: the classes, counting, merging, and what older weeks lack. */
import { describe, expect, it } from 'vitest';
import { buildDashboard, type Range } from '@core/analytics/dashboard';
import type { StoredEvent } from '@core/analytics/events';
import { readSummary } from '@core/analytics/readSummary';
import { emptySummary, mergeSummaries, summarize, type Summary } from '@core/analytics/summary';
import { LARGE_SCREEN_MIN, screenClass, visitDevice } from '@core/analytics/visitDevices';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 16, 12); // Wednesday; this week starts 14 Dec
const WEEK = Date.UTC(2026, 11, 14);

const extras = { emails: 0, emailDays: {}, dropped: 0, returningVisitors: new Set<string>() };
let id = 0;
const view = (at: number, over: Partial<StoredEvent> = {}): StoredEvent =>
  ({
    t: 'view',
    view: `v${++id}`,
    path: '/',
    w: 1,
    h: 1,
    first: true,
    at,
    country: null,
    continent: null,
    device: 'desktop',
    ...over,
  }) as StoredEvent;

describe('classing', () => {
  it('splits computers at the width of a full-HD monitor', () => {
    expect([1280, 1536, 1728, LARGE_SCREEN_MIN - 1].map(screenClass)).toEqual(
      Array(4).fill('laptop'),
    );
    expect([LARGE_SCREEN_MIN, 2560, 3440].map(screenClass)).toEqual(Array(3).fill('large'));
    expect([undefined, 0, Number.NaN].map(screenClass)).toEqual([null, null, null]);
  });
  it('leaves phones and tablets alone, and calls an unmeasured computer a computer', () => {
    expect(visitDevice('phone', 'large')).toBe('phone');
    expect(visitDevice('tablet', undefined)).toBe('tablet');
    expect(visitDevice('desktop', 'laptop')).toBe('laptop');
    expect(visitDevice('desktop', undefined)).toBe('computer');
  });
});

const thisWeek = summarize(
  [
    view(WEEK, { screenClass: 'laptop' }),
    view(WEEK, { screenClass: 'laptop', first: undefined } as Partial<StoredEvent>), // a second page
    view(WEEK + DAY, { screenClass: 'large' }),
    view(WEEK + DAY, { device: 'phone' }),
    view(WEEK + DAY),
  ],
  extras,
);

describe('summaries', () => {
  it('count visits, not page views, by day', () => {
    expect(thisWeek.visitDevices).toEqual({
      '2026-12-14': { laptop: 1 },
      '2026-12-15': { large: 1, phone: 1, computer: 1 },
    });
    expect(thisWeek.devices).toEqual({ desktop: 4, phone: 1 }); // page views, as before
  });
  it('merge day by day, and an older summary merges as empty', () => {
    const old = readSummary({ views: 9, visits: 4, devices: { desktop: 9 } });
    expect(old.visitDevices).toEqual({});
    expect(mergeSummaries(old, thisWeek).visitDevices).toEqual(thisWeek.visitDevices);
    expect(mergeSummaries(thisWeek, thisWeek).visitDevices['2026-12-15']).toEqual({
      large: 2,
      phone: 2,
      computer: 2,
    });
    expect(readSummary(JSON.parse(JSON.stringify(thisWeek)))).toEqual(thisWeek);
    expect(
      readSummary({ visitDevices: { '2026-12-14': 'x', '2026-12-15': { phone: 'y' } } })
        .visitDevices,
    ).toEqual({ '2026-12-14': {}, '2026-12-15': { phone: 0 } });
  });
});

describe('the dashboard', () => {
  const build = (range: Range, weeks: { weekStart: number; summary: Summary }[]) =>
    buildDashboard({
      now: NOW,
      range,
      current: thisWeek,
      weeks,
      months: [],
      cohorts: [],
      lastClosedWeek: null,
      pages: [],
    }).visitDevices;
  /** A week with daily totals from before visits were counted by device. */
  const oldWeek = (start: number) => ({
    weekStart: start,
    summary: {
      ...emptySummary(),
      views: 9,
      visits: 4,
      devices: { desktop: 9 },
      days: { [new Date(start).toISOString().slice(0, 10)]: { views: 9, visits: 4, emails: 0 } },
    },
  });

  it('adds up the range, and says nothing when every visit in it was counted', () => {
    expect(build('30d', [])).toEqual({
      counts: { phone: 1, tablet: 0, laptop: 1, large: 1, computer: 1 },
      total: 4,
      since: null,
    });
  });
  it('says from when it counts if the range has older visits, and never uses their page views', () => {
    const weeks = [oldWeek(WEEK - 7 * DAY), oldWeek(WEEK - 63 * DAY)];
    for (const range of ['30d', '90d', 'all'] as const)
      expect(build(range, weeks)).toMatchObject({ total: 4, since: '2026-12-14' });
    // in weeks older than daily totals too
    const v1 = { weekStart: WEEK - 63 * DAY, summary: { ...emptySummary(), views: 9, visits: 4 } };
    expect(build('all', [v1])).toMatchObject({ total: 4, since: '2026-12-14' });
  });
  it('counts the exact days of the range', () => {
    const before = summarize([view(NOW - 8 * DAY, { device: 'phone' })], extras);
    const weeks = [{ weekStart: WEEK - 7 * DAY, summary: before }];
    expect(build('7d', weeks)).toMatchObject({ total: 4, since: null });
    expect(build('30d', weeks)).toMatchObject({ total: 5, since: null });
  });
});
