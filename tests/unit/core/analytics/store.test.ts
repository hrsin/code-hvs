import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@core/analytics/store';
import { createSqlStore } from '@core/analytics/neonStore';
import { emptySummary, summarize } from '@core/analytics/summary';
import { weekEnd, weekStart } from '@core/analytics/periods';
import type { StoredEvent } from '@core/analytics/events';

const W1 = Date.UTC(2026, 10, 30); // Monday
const W2 = W1 + 7 * 86_400_000;
const view = (at: number, id: string): StoredEvent => ({
  t: 'view',
  view: id,
  path: '/',
  w: 1000,
  h: 800,
  at,
  country: null,
  continent: null,
  device: 'desktop',
});

describe('memory store', () => {
  it('closes a week once, deleting only that week', async () => {
    const store = createMemoryStore();
    await store.insertEvents([view(W1 + 1000, 'a'), view(W2 + 1000, 'b')]);
    await store.addEmail(W1 + 5);
    await store.addDropped(W1 + 5, 3);
    const s = summarize(await store.rawEvents(W1, weekEnd(W1)), {
      emails: await store.emails(W1, weekEnd(W1)),
      emailDays: {},
      dropped: await store.dropped(W1, weekEnd(W1)),
      returningVisitors: new Set(),
    });
    expect(await store.closeWeek(W1, s)).toBe(true);
    expect(await store.closeWeek(W1, s)).toBe(false);
    expect(await store.rawEvents(W1, weekEnd(W1))).toEqual([]);
    expect(await store.emails(W1, weekEnd(W1))).toBe(0);
    expect(await store.dropped(W1, weekEnd(W1))).toBe(0);
    expect((await store.rawEvents(W2, weekEnd(W2))).map((e) => e.view)).toEqual(['b']);
    expect(await store.weeks()).toEqual([
      { weekStart: W1, summary: { ...s, emails: 1, dropped: 3 } },
    ]);
    expect(await store.lastClosedWeek()).toBe(W1);
  });

  it('counts emails per UTC day', async () => {
    const store = createMemoryStore();
    await store.addEmail(Date.UTC(2026, 11, 18, 10));
    await store.addEmail(Date.UTC(2026, 11, 19, 1));
    await store.addEmail(Date.UTC(2026, 11, 19, 1));
    await store.addEmail(Date.UTC(2026, 11, 25));
    expect(await store.emailDays(Date.UTC(2026, 11, 18), Date.UTC(2026, 11, 21))).toEqual({
      '2026-12-18': 1,
      '2026-12-19': 2,
    });
  });

  it('merges a month of weeks into one row and removes them', async () => {
    const store = createMemoryStore();
    const one = { ...emptySummary(), views: 2 };
    await store.closeWeek(W1, one); // 2026-W49, Thursday 3 Dec
    await store.closeWeek(W2, one);
    expect(await store.closeMonth('2026-12')).toBe(true);
    expect(await store.closeMonth('2026-12')).toBe(false);
    expect(await store.weeks()).toEqual([]);
    const [m] = await store.months();
    expect(m).toEqual({ monthKey: '2026-12', summary: { ...one, views: 4 } });
    expect(await store.closeMonth('2027-01')).toBe(false);
  });

  it('knows returning visitors by the week they were first seen', async () => {
    const store = createMemoryStore();
    expect(await store.returningVisitors(W1, ['x', 'y'])).toEqual(new Set());
    expect(await store.returningVisitors(W1, ['x'])).toEqual(new Set());
    expect(await store.returningVisitors(W2, ['x', 'z'])).toEqual(new Set(['x']));
  });

  it('counts each first-week cohort and who came back', async () => {
    const store = createMemoryStore();
    const W3 = W2 + 7 * 86_400_000;
    await store.returningVisitors(W1, ['a', 'b']);
    await store.returningVisitors(W3, ['a']);
    expect(await store.cohorts()).toEqual([{ weekStart: W1, total: 2, back: 1 }]);
  });

  it('counts today and finds views', async () => {
    const store = createMemoryStore();
    const now = W1 + 10 * 3_600_000;
    await store.insertEvents([view(now - 1000, 'a'), view(W1 - 1000, 'old')]);
    expect(await store.countToday(now)).toBe(1);
    expect(await store.hasView('a')).toBe(true);
    expect(await store.hasView('nope')).toBe(false);
    expect(weekStart(now)).toBe(W1);
  });
});

describe('sql store cohorts', () => {
  it('reads dates and string counts from the database', async () => {
    const store = createSqlStore(async () => [
      { first_week: new Date(W1), total: '4', back: '1' },
      { first_week: new Date(W2).toISOString(), total: 2, back: 0 },
    ]);
    expect(await store.cohorts()).toEqual([
      { weekStart: W1, total: 4, back: 1 },
      { weekStart: W2, total: 2, back: 0 },
    ]);
  });
});
