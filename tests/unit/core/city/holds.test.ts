/** The stops of the page, and the thread of roles at Experience (ADR-139): which role stands where, and when it was. */
import { describe, expect, it } from 'vitest';
import {
  holdRest,
  isRoll,
  landing,
  roleAt,
  ROLES,
  settled,
  standAt,
  STANDS,
  standOf,
  TOTAL,
} from '@core/city/halcyon/camera/holds';
import { scaleOf, stretchOf } from '@core/city/halcyon/city/marks/billboard-time';
import { sceneContent } from '@core/city/halcyon/port/content';
import { cityContent } from '../../helpers/city';

const FIRST = standOf(1);

describe('where the page rests', () => {
  it('has a stand for each role between Arrival and Projects, in order and apart', () => {
    expect(STANDS.map((s) => `${s.section}.${s.role}`)).toEqual([
      '0.0',
      ...Array.from({ length: ROLES }, (_, i) => `1.${i}`),
      '2.0',
      '3.0',
      '4.0',
    ]);
    STANDS.forEach((s, k) => {
      expect(s.rest).toBeGreaterThanOrEqual(s.from);
      expect(s.rest).toBeLessThanOrEqual(s.to);
      expect(s.from).toBeGreaterThan(STANDS[k - 1]?.to ?? -1);
      expect(standAt(s.rest)).toBe(k);
    });
    expect(STANDS.at(-1)!.to).toBeCloseTo(TOTAL);
    expect(holdRest(1)).toBe(STANDS[FIRST]!.rest); // a link to Experience goes to the newest
  });

  it.each([
    [5, 3], // a short flight: not nearly all of it again after a cut
    [6, 3.6],
    [20, 3.6],
  ])('comes in after a cut over the end of a flight of %d s: %d s', (whole, last) =>
    expect(landing(whole)).toBeCloseTo(last),
  );
});

describe('the thread of roles', () => {
  it('stands still at each role, and is half way between two in the middle of a turn', () => {
    expect(roleAt(0)).toBe(0);
    expect(roleAt(TOTAL)).toBe(ROLES - 1);
    STANDS.slice(FIRST, FIRST + ROLES).forEach((s, role) => {
      for (const T of [s.from, s.rest, s.to]) expect(roleAt(T), `${T}`).toBeCloseTo(role);
      if (isRoll(FIRST + role))
        expect(roleAt((s.to + STANDS[FIRST + role + 1]!.from) / 2)).toBeCloseTo(role + 0.5);
    });
  });

  it('never turns back as the page goes on', () => {
    for (let T = 0, last = 0; T <= TOTAL; T += 0.02) {
      const now = roleAt(T);
      expect(now, `at ${T}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = now;
    }
  });

  it('is never seen between two roles by whoever asked for less motion', () => {
    for (let T = 0; T <= TOTAL; T += 0.02) {
      const role = roleAt(settled(T));
      expect(role, `at ${T}`).toBeCloseTo(Math.round(role));
    }
    expect(settled(STANDS[0]!.to + 0.5)).toBe(STANDS[0]!.to + 0.5); // flights are not its business
  });

  it('carries as many roles as the content has', () =>
    expect(cityContent.experience).toHaveLength(ROLES));
});

describe('time along the thread', () => {
  const now = new Date(2026, 5, 15);
  it.each([
    ['Mar 2025 – Sep 2026', 2025 * 12 + 2, 2026 * 12 + 9],
    ['September 2023 — April 2024', 2023 * 12 + 8, 2024 * 12 + 4],
    ['Jan 2026 – Present', 2026 * 12, 2026 * 12 + 6],
  ])('reads %s', (period, from, to) => expect(stretchOf(period, now)).toEqual({ from, to }));
  it.each(['', 'last summer', 'Sep 2026 – Mar 2025'])('cannot read "%s"', (period) =>
    expect(stretchOf(period, now)).toBeNull(),
  );

  it('lays the middle of each real role under its pane, and runs back evenly', () => {
    const scale = scaleOf(sceneContent(cityContent).experience.map((r) => r.period))!;
    expect(scale.stretches).toHaveLength(ROLES);
    scale.stretches.forEach((s, i) => expect(scale.at((s.from + s.to) / 2)).toBeCloseTo(i));
    const places = scale.ticks.map((t) => t.at);
    expect(places).toEqual([...places].sort((a, b) => b - a));
    expect(scale.ticks.flatMap((t) => t.year ?? [])).toEqual([2024, 2025, 2026]);
  });

  it.each([
    ['out of order', ['Jan 2023 – Feb 2023', 'Jan 2024 – Feb 2024']],
    ['unreadable', ['Jan 2024 – Feb 2024', 'then']],
    ['missing', []],
  ])('carries no time where the periods are %s', (_, periods) =>
    expect(scaleOf(periods)).toBeNull(),
  );
});
