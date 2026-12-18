import { describe, expect, it } from 'vitest';
import { createMemoryHoursStore } from '@core/hours/store';
import { createSqlHoursStore } from '@core/hours/neonStore';
import { SEED_KINDS } from '@core/hours/forms';

const none = { coding: null, gaming: null, youtube: null, socials: null, relaxing: null };

describe('memory hours store', () => {
  it('seeds the kinds once ever', async () => {
    const s = createMemoryHoursStore();
    await s.seedKindsOnce(SEED_KINDS);
    await s.seedKindsOnce(SEED_KINDS);
    expect((await s.kinds()).map((k) => k.id)).toEqual([
      'coding',
      'gaming',
      'youtube',
      'socials',
      'relaxing',
    ]);
    for (const k of await s.kinds()) await s.removeKind(k.id);
    await s.seedKindsOnce(SEED_KINDS);
    expect(await s.kinds()).toEqual([]);
  });

  it('saves a day: numbers stored, blanks removed', async () => {
    const s = createMemoryHoursStore();
    await s.seedKindsOnce(SEED_KINDS);
    await s.setDay('2026-12-18', { coding: 2, gaming: null });
    expect(await s.day('2026-12-18')).toEqual({ ...none, coding: 2 });
    await s.setDay('2026-12-18', { coding: null, gaming: 1 });
    expect(await s.day('2026-12-18')).toEqual({ ...none, gaming: 1 });
  });

  it('removing a kind removes its hours; entries are from a day on, in order', async () => {
    const s = createMemoryHoursStore();
    await s.seedKindsOnce(SEED_KINDS);
    await s.setDay('2026-12-02', { gaming: 1, coding: 3 });
    await s.setDay('2026-11-30', { coding: 1 });
    await s.setDay('2026-12-01', { coding: 2 });
    await s.removeKind('gaming');
    expect(await s.entries('2026-12-01')).toEqual([
      { day: '2026-12-01', kind: 'coding', hours: 2 },
      { day: '2026-12-02', kind: 'coding', hours: 3 },
    ]);
  });

  it('ignores hours for an unknown kind', async () => {
    const s = createMemoryHoursStore();
    await s.setDay('2026-12-02', { nope: 1 });
    expect(await s.entries('2020-01-01')).toEqual([]);
  });
});

describe('SQL hours store', () => {
  it('seeds in one statement guarded by a marker row', async () => {
    const texts: string[] = [];
    await createSqlHoursStore(async (t) => (texts.push(t), [])).seedKindsOnce(SEED_KINDS);
    expect(texts).toHaveLength(1);
    expect(texts[0]).toMatch(/insert into hour_meta[\s\S]*on conflict do nothing/);
  });

  it('reads days as text and hours as numbers', async () => {
    const s = createSqlHoursStore(async (t) =>
      /from hour_entries/.test(t)
        ? [
            {
              day: /to_char\((e\.)?day/.test(t) ? '2026-12-18' : new Date('2026-12-17T18:30:00Z'),
              kind: 'coding',
              hours: /hours::float8/.test(t) ? 2.5 : '2.50',
            },
          ]
        : [],
    );
    expect(await s.entries('2026-12-01')).toEqual([
      { day: '2026-12-18', kind: 'coding', hours: 2.5 },
    ]);
  });
});
