import { describe, expect, it } from 'vitest';
import { ROLLUP_GRACE_MS, runRollup } from '@core/analytics/rollup';
import { createMemoryStore, type Store } from '@core/analytics/store';
import { weekEnd, weekKey } from '@core/analytics/periods';
import type { StoredEvent } from '@core/analytics/events';

const DAY = 86_400_000;
const W1 = Date.UTC(2026, 11, 7); // Monday, 2026-W50
const W2 = W1 + 7 * DAY; // 2026-W51
const NOW = W2 + 7 * DAY + 2 * DAY; // inside 2026-W52

const view = (at: number, id: string, visitor?: string): StoredEvent => ({
  t: 'view',
  view: id,
  path: '/',
  w: 1000,
  h: 800,
  first: true,
  at,
  country: 'IN',
  continent: 'AS',
  device: 'desktop',
  ...(visitor ? { visitor } : {}),
});

async function seeded(): Promise<Store> {
  const store = createMemoryStore();
  await store.insertEvents([
    view(W1 + DAY, 'a', 'vis'),
    view(W2 + DAY, 'b', 'vis'),
    view(NOW - DAY, 'c'),
  ]);
  await store.addEmail(W1 + 2 * DAY);
  return store;
}

describe('runRollup', () => {
  it('closes every finished week, oldest first, and keeps the current week raw', async () => {
    const store = await seeded();
    expect(await runRollup(store, NOW)).toEqual({ weeks: ['2026-W50', '2026-W51'], months: [] });
    expect(await store.rawEvents(W1, weekEnd(W2))).toEqual([]);
    expect((await store.rawEvents(weekEnd(W2), NOW + 1)).map((e) => e.view)).toEqual(['c']);
    const weeks = await store.weeks();
    expect(weeks.map((w) => w.summary.views)).toEqual([1, 1]);
    expect(weeks[0]!.summary.emails).toBe(1);
    // The same visitor came back in the second week.
    expect(weeks.map((w) => w.summary.returningVisits)).toEqual([0, 1]);
  });

  it('puts the per-day email counts into a closed week', async () => {
    const store = await seeded();
    await runRollup(store, NOW);
    const [w1] = await store.weeks();
    expect(w1!.summary.days[new Date(W1 + 2 * DAY).toISOString().slice(0, 10)]?.emails).toBe(1);
  });

  it('does nothing the second time', async () => {
    const store = await seeded();
    await runRollup(store, NOW);
    expect(await runRollup(store, NOW)).toEqual({ weeks: [], months: [] });
  });

  it('closes each week exactly once when two runs overlap', async () => {
    const store = await seeded();
    const [a, b] = await Promise.all([runRollup(store, NOW), runRollup(store, NOW)]);
    expect([...a.weeks, ...b.weeks].sort()).toEqual(['2026-W50', '2026-W51']);
    expect(await store.weeks()).toHaveLength(2);
  });

  it('closes December once its last ISO week has ended, and drops its weeks', async () => {
    const store = await seeded();
    // 2026-W53 runs 28 Dec to 3 Jan and belongs to December (its Thursday is 31 Dec).
    await store.insertEvents([view(Date.UTC(2026, 11, 29), 'd'), view(Date.UTC(2027, 0, 2), 'e')]);
    expect((await runRollup(store, Date.UTC(2027, 0, 2, 12))).months).toEqual([]);
    const r = await runRollup(store, Date.UTC(2027, 0, 5));
    expect(r.weeks).toContain('2026-W53');
    expect(r.months).toEqual(['2026-12']);
    expect(await store.weeks()).toEqual([]);
    const [dec] = await store.months();
    expect(dec!.summary.views).toBe(5);
    expect(weekKey(Date.UTC(2027, 0, 2))).toBe('2026-W53');
  });

  it('leaves raw events in place when closing a week fails', async () => {
    const store = await seeded();
    const broken: Store = {
      ...store,
      closeWeek: async () => {
        throw new Error('database down');
      },
    };
    await expect(runRollup(broken, NOW)).rejects.toThrow('database down');
    expect(await store.rawEvents(W1, weekEnd(W1))).toHaveLength(1);
  });

  it('waits a grace period after a week ends, so a request still in flight lands first', async () => {
    const store = await seeded();
    const justAfter = weekEnd(W1) + 60_000;
    expect((await runRollup(store, justAfter)).weeks).toEqual([]);
    expect((await runRollup(store, weekEnd(W1) + ROLLUP_GRACE_MS)).weeks).toEqual(['2026-W50']);
  });

  it('forgets visitor IDs not seen for a year', async () => {
    const store = await seeded();
    await runRollup(store, NOW);
    const later = NOW + 400 * DAY;
    await store.insertEvents([view(later - DAY, 'z', 'vis')]);
    await runRollup(store, later + 7 * DAY);
    const weeks = await store.weeks();
    expect(weeks.at(-1)!.summary.returningVisits).toBe(0);
  });

  it('does nothing on an empty store', async () => {
    expect(await runRollup(createMemoryStore(), NOW)).toEqual({ weeks: [], months: [] });
  });
});
