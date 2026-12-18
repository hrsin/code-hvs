import { describe, expect, it } from 'vitest';
import activityFile from '@content/site/activity.json';
import { CATEGORIES, HOURS } from '@core/city/about/pulse/content';
import { dayText, layDays, MONTHS, monthNumbers, strengths } from '@core/city/about/pulse/data';
import { buildActivity } from '@core/city/about/pulse/activity';
import type { Row } from '@core/city/about/pulse/content';

const base = activityFile.days as Row[];

describe('the static chart data is unchanged (pinned 2026-12-18)', () => {
  it('matches what the chart showed before live hours', () => {
    const d1 = layDays(1);
    expect(CATEGORIES.map((c) => c.id)).toEqual(['github']);
    expect(HOURS).toHaveLength(0);
    expect(MONTHS[0]).toEqual({ short: 'Jan', long: 'January 2026' });
    expect(MONTHS[11]).toEqual({ short: 'Dec', long: 'December 2026' });
    expect(d1).toHaveLength(349);
    expect(d1.at(-1)).toEqual({ t: 1797292800000, month: 11, weekday: 2, week: 50 });
    expect(layDays(2).at(-1)).toEqual({ t: 1797292800000, month: 11, weekday: 2, week: 24 });
    expect(monthNumbers(d1, 11, CATEGORIES[0]!)).toEqual({
      total: 541,
      active: 7,
      days: 15,
      soFar: true,
      busiest: 'Tue 8 Dec, 123 contributions',
      split: [],
    });
    expect(
      strengths(d1, CATEGORIES[0]!)
        .slice(-10)
        .map((x) => +x.toFixed(4)),
    ).toEqual([0.5357, 0.2284, 1, 0, 0, 0, 0, 0, 0, 0]);
    expect(dayText(d1.at(-1)!.t, CATEGORIES[0]!)).toBe('Tue, 15 Dec 2026: 0 contributions');
  });
});

describe('buildActivity with recorded hours', () => {
  const coding = { id: 'coding', name: 'Coding' };
  const reading = { id: 'reading', name: 'Reading' };

  it('adds a kind that has hours; "All hours" needs two', () => {
    const a = buildActivity(base, {
      kinds: [coding],
      days: [
        { date: '2026-12-10', coding: 2 },
        { date: '2026-12-11', coding: 1.5 },
      ],
    });
    expect(a.categories.map((c) => c.id)).toEqual(['github', 'coding']);
    expect(a.hours.map((c) => c.id)).toEqual(['coding']);
    const b = buildActivity(base, {
      kinds: [coding, reading],
      days: [{ date: '2026-12-10', coding: 2, reading: 1 }],
    });
    expect(b.categories.map((c) => c.id)).toEqual(['all', 'github', 'coding', 'reading']);
    const all = b.categories[0]!;
    expect(b.valueOf(Date.parse('2026-12-10T00:00:00Z'), all)).toBe(3);
    expect(b.amount(3, all)).toBe('3 h');
  });

  it('ends the window on a recorded day after the GitHub data', () => {
    const a = buildActivity(base, { kinds: [coding], days: [{ date: '2026-12-17', coding: 1 }] });
    expect(a.to).toBe('2026-12-17');
    expect(a.layDays(1).at(-1)!.t).toBe(Date.parse('2026-12-17T00:00:00Z'));
  });

  it('never lets hours replace the GitHub column, and skips kinds with no hours', () => {
    const a = buildActivity(base, {
      kinds: [coding, { id: 'github', name: 'Fake' }, reading],
      days: [{ date: '2026-12-08', github: 999, coding: 0, reading: 1 }],
    });
    expect(
      a.valueOf(
        Date.parse('2026-12-08T00:00:00Z'),
        a.categories.find((c) => c.id === 'github')!,
      ),
    ).toBe(123);
    expect(a.categories.map((c) => c.id)).toEqual(['github', 'reading']);
  });

  it('without hours is the same as the static data', () => {
    expect(buildActivity(base).categories).toEqual(CATEGORIES);
    expect(buildActivity(base, { kinds: [], days: [] }).to).toBe(activityFile.to);
  });
});
