import { describe, expect, it, vi } from 'vitest';
import { handleProfileAction } from '@core/profiles/action';
import { createMemoryProfileStore } from '@core/profiles/store';
import { SEED_PROFILES } from '@core/profiles/forms';

const T = Date.UTC(2026, 11, 18, 3);
const BACK = '/lab/profiles';

async function setup() {
  const store = createMemoryProfileStore();
  await store.seedIfEmpty(SEED_PROFILES);
  const refresh = vi.fn(async () => ({ updated: 1, failed: 0 }));
  const run = (form: Record<string, string>) => handleProfileAction(store, form, T, refresh);
  return { store, refresh, run, ids: (await store.list()).map((p) => p.id) };
}

describe('handleProfileAction', () => {
  it('adds a by-hand profile', async () => {
    const { store, run } = await setup();
    const r = await run({
      op: 'add',
      name: 'Kaggle',
      link: 'https://www.kaggle.com/x',
      kind: 'manual',
      metrics: 'medals',
    });
    expect(r).toEqual({ status: 303, location: `${BACK}#profile-4` });
    expect((await store.get(4))!.metrics).toEqual(['medals']);
  });

  it("saves entered numbers as today's snapshot", async () => {
    const { store, run, ids } = await setup();
    const li = ids[2]!;
    const r = await run({ op: 'enter', id: String(li), 'm:followers': '120', 'm:connections': '' });
    expect(r.status).toBe(303);
    expect(await store.snapshots(li)).toEqual([
      {
        day: '2026-12-18',
        values: {
          followers: 120,
          connections: null,
          'profile views': null,
          'post impressions': null,
        },
      },
    ]);
  });

  it('refreshes one automatic profile', async () => {
    const { refresh, run, ids } = await setup();
    await run({ op: 'refresh', id: String(ids[0]) });
    expect(refresh).toHaveBeenCalledWith(ids[0]);
  });

  it('edits and removes', async () => {
    const { store, run, ids } = await setup();
    await run({
      op: 'edit',
      id: String(ids[2]),
      name: 'LI',
      link: 'https://x.com/a',
      kind: 'manual',
      metrics: 'a',
    });
    expect((await store.get(ids[2]!))!.name).toBe('LI');
    expect(await run({ op: 'remove', id: String(ids[2]) })).toEqual({
      status: 303,
      location: BACK,
    });
    expect(await store.get(ids[2]!)).toBeNull();
  });

  it.each([
    ['an unknown action', { op: 'drop' }],
    ['a bad id', { op: 'remove', id: '1; drop table' }],
    ['a missing profile', { op: 'remove', id: '99' }],
    ['a bad number', { op: 'enter', id: '3', 'm:followers': '-4' }],
    ['a bad profile', { op: 'add', name: 'x', link: 'javascript:1', kind: 'manual', metrics: 'a' }],
  ])('refuses %s with 400 and changes nothing', async (_, form) => {
    const { store, run } = await setup();
    const before = JSON.stringify(await store.list());
    expect((await run(form as Record<string, string>)).status).toBe(400);
    expect(JSON.stringify(await store.list())).toBe(before);
    expect(await store.snapshots(3)).toEqual([]);
  });
});
