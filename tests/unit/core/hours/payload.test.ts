import { describe, expect, it } from 'vitest';
import { EMPTY_PAYLOAD, hoursPayload, parseHoursPayload } from '@core/hours/payload';
import { createMemoryHoursStore } from '@core/hours/store';
import { SEED_KINDS } from '@core/hours/forms';

const NOW = Date.UTC(2026, 11, 18, 6);

describe('hoursPayload', () => {
  it('is empty without a database', async () => {
    expect(await hoursPayload(null, NOW)).toEqual(EMPTY_PAYLOAD);
  });

  it('gives the days and only the kinds that have hours, within the last 366 days', async () => {
    const s = createMemoryHoursStore();
    await s.seedKindsOnce(SEED_KINDS);
    await s.setDay('2026-12-17', { coding: 2, socials: 0.5 });
    await s.setDay('2026-12-18', { coding: 1 });
    await s.setDay('2025-12-17', { coding: 9 }); // 367 days back: outside
    await s.setDay('2026-12-10', { gaming: 1 });
    await s.removeKind('gaming');
    expect(await hoursPayload(s, NOW)).toEqual({
      kinds: [
        { id: 'coding', name: 'Coding' },
        { id: 'socials', name: 'Socials' },
      ],
      days: [
        { date: '2026-12-17', coding: 2, socials: 0.5 },
        { date: '2026-12-18', coding: 1 },
      ],
    });
  });
});

describe('parseHoursPayload', () => {
  it('accepts a good payload', () => {
    const p = {
      kinds: [{ id: 'coding', name: 'Coding' }],
      days: [{ date: '2026-12-18', coding: 2 }],
    };
    expect(parseHoursPayload(p)).toEqual(p);
  });
  it.each([
    ['an HTML string', '<html>'],
    ['no days', { kinds: [] }],
    ['a kind called all', { kinds: [{ id: 'all', name: 'All' }], days: [] }],
    ['a value over 24', { kinds: [], days: [{ date: '2026-12-18', coding: 30 }] }],
    ['a bad date', { kinds: [], days: [{ date: 'yesterday' }] }],
  ])('refuses %s', (_, json) => expect(parseHoursPayload(json)).toBeNull());
});
