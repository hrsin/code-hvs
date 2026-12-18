import { describe, expect, it } from 'vitest';
import { createMemoryProfileStore } from '@core/profiles/store';
import { SEED_PROFILES } from '@core/profiles/forms';

const linkedin = SEED_PROFILES[2]!;
const T = Date.UTC(2026, 11, 18, 3);

describe('memory profile store', () => {
  it('creates and lists profiles, with no update yet', async () => {
    const s = createMemoryProfileStore();
    const id = await s.create(linkedin);
    expect(await s.list()).toEqual([{ ...linkedin, id, lastError: null, updatedAt: null }]);
    expect(await s.get(id)).toMatchObject({ name: 'LinkedIn' });
    expect(await s.get(999)).toBeNull();
  });

  it('keeps one snapshot per day: a later one the same day replaces it', async () => {
    const s = createMemoryProfileStore();
    const id = await s.create(linkedin);
    await s.putSnapshot(id, '2026-12-17', { followers: 1 }, T - 864e5);
    await s.putSnapshot(id, '2026-12-18', { followers: 2 }, T);
    await s.putSnapshot(id, '2026-12-18', { followers: 3 }, T + 1000);
    expect(await s.snapshots(id)).toEqual([
      { day: '2026-12-17', values: { followers: 1 } },
      { day: '2026-12-18', values: { followers: 3 } },
    ]);
    expect((await s.get(id))!.updatedAt).toBe(T + 1000);
  });

  it('a stored snapshot clears the last error', async () => {
    const s = createMemoryProfileStore();
    const id = await s.create(linkedin);
    await s.setError(id, 'LeetCode answered 403', T);
    expect((await s.get(id))!.lastError).toBe('LeetCode answered 403');
    await s.putSnapshot(id, '2026-12-18', { followers: 3 }, T);
    expect((await s.get(id))!.lastError).toBeNull();
  });

  it('edits a profile and removes it with its snapshots', async () => {
    const s = createMemoryProfileStore();
    const id = await s.create(linkedin);
    await s.putSnapshot(id, '2026-12-18', { followers: 3 }, T);
    await s.update(id, { ...linkedin, name: 'LinkedIn (me)' });
    expect((await s.get(id))!.name).toBe('LinkedIn (me)');
    await s.remove(id);
    expect(await s.list()).toEqual([]);
    expect(await s.snapshots(id)).toEqual([]);
  });

  it('seeds only when there are no profiles', async () => {
    const s = createMemoryProfileStore();
    await s.seedIfEmpty(SEED_PROFILES);
    await s.seedIfEmpty(SEED_PROFILES);
    expect((await s.list()).map((p) => p.name)).toEqual(['GitHub', 'LeetCode', 'LinkedIn']);
  });
});

describe('SQL profile store', () => {
  it('maps rows, days and timestamps', async () => {
    const { createSqlProfileStore } = await import('@core/profiles/neonStore');
    const calls: [string, unknown[] | undefined][] = [];
    const s = createSqlProfileStore(async (text, params) => {
      calls.push([text, params]);
      if (text.includes('from profile_snapshots'))
        return [{ day: new Date('2026-12-18T00:00:00Z'), vals: { followers: 3 } }];
      return [
        {
          id: '7',
          name: 'LinkedIn',
          link: linkedin.link,
          kind: 'manual',
          username: null,
          metrics: linkedin.metrics,
          last_error: null,
          updated_at: '2026-12-18T03:00:00Z',
        },
      ];
    });
    expect(await s.list()).toEqual([{ ...linkedin, id: 7, lastError: null, updatedAt: T }]);
    expect(await s.snapshots(7)).toEqual([{ day: '2026-12-18', values: { followers: 3 } }]);
    await s.putSnapshot(7, '2026-12-18', { followers: 3 }, T);
    expect(calls.at(-1)![1]).toEqual([
      7,
      '2026-12-18',
      '{"followers":3}',
      '2026-12-18T03:00:00.000Z',
    ]);
  });
});
