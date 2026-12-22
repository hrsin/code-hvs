import { createGovernor } from '@core/city/governor';
import type { Tier } from '@core/city/engine/quality';
import { describe, expect, it } from 'vitest';

const RANGE = {
  high: { max: 1.25, min: 1 },
  medium: { max: 1.25, min: 1 },
  low: { max: 1.25, min: 0.8 },
  phone: { max: 2, min: 1.25 },
};

/** A visit: `fpsAt` is the device's frame rate for what it is given at a time. Returns where it ends and each change. */
function visit(
  start: Tier,
  fpsAt: (tier: Tier, dpr: number, t: number) => number,
  { seconds = 60, range = RANGE as Record<Tier, { max: number; min: number }> } = {},
) {
  const governor = createGovernor(start, (t) => range[t]);
  let now = { tier: start, dpr: range[start].max };
  const changes: (typeof now)[] = [];
  for (let t = 0; t < seconds;) {
    const dt = 1 / fpsAt(now.tier, now.dpr, t);
    t += dt;
    const to = governor.feed(dt);
    if (to) changes.push((now = to));
  }
  return { ...now, changes };
}

/** ms for 1x pixels of each tier, as measured; the rest of a frame scales with the pixels. */
const MS: Record<Tier, number> = { high: 6, medium: 4, low: 1.5, phone: 1.5 };
const card = (slower: number) => (tier: Tier, dpr: number) =>
  Math.min(60, 1000 / (MS[tier] * dpr * dpr * slower));

describe('governor', () => {
  it('leaves a device that keeps up alone, also on a 50 Hz screen', () => {
    expect(visit('high', () => 60).changes).toEqual([]);
    expect(visit('high', () => 50).changes).toEqual([]);
  });

  it('lowers the resolution before the tier', () => {
    const { changes, tier } = visit('high', card(2.8));
    expect(changes[0]).toEqual({ tier: 'high', dpr: 1 });
    expect(tier).toBe('high');
  });

  it('goes to a lighter tier, sharp again, when fewer pixels are not enough', () => {
    const { changes, tier } = visit('high', card(3.6));
    expect(changes.some((c) => c.tier === 'medium' && c.dpr === 1.25)).toBe(true);
    expect(tier).toBe('medium');
  });

  it('still reacts to a heavy section late in the visit', () => {
    const r = visit('high', (tier, dpr, t) => (t < 30 ? 60 : card(3.6)(tier, dpr)), {
      seconds: 90,
    });
    expect(r.tier).toBe('medium');
  });

  it('does not settle for 50 fps on a device that has shown it can do 60', () => {
    const range = { ...RANGE, high: { max: 1, min: 1 } };
    const fps = (tier: Tier, _: number, t: number) => (t < 10 || tier !== 'high' ? 60 : 50);
    expect(visit('high', fps, { range }).tier).toBe('medium');
  });

  it('a small gain is still a gain on a device that can do 60: it goes on', () => {
    const fps = (tier: Tier, dpr: number, t: number) =>
      t < 5 ? 60 : tier === 'high' ? 48 : Math.min(60, 51 / (dpr / 1.25) ** 2);
    const range = { ...RANGE, high: { max: 1, min: 1 } };
    const r = visit('high', fps, { range });
    expect(r.tier).toBe('medium');
    expect(r.dpr).toBeLessThan(1.25);
  });

  it('steps the tier down on a screen with no spare pixels to give', () => {
    const range = { ...RANGE, high: { max: 1, min: 1 }, medium: { max: 1, min: 1 } };
    expect(visit('high', card(4.5), { range }).tier).toBe('medium');
  });

  it('does not strip the city for a frame rate cap (a laptop on battery at 30 Hz)', () => {
    const { tier, dpr } = visit('high', () => 30, { seconds: 120 });
    expect(tier).toBe('medium');
    expect(dpr).toBe(1.25);
  });

  it('goes all the way down on a device that crawls', () => {
    expect(visit('high', card(20)).tier).toBe('low');
  });

  it('a phone changes its resolution only', () => {
    const { changes } = visit('phone', card(20));
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((c) => c.tier === 'phone')).toBe(true);
  });

  it('settles: a visit going back and forth between light and heavy sections does not keep resizing', () => {
    const { changes } = visit(
      'medium',
      (tier, dpr, t) => (Math.floor(t / 15) % 2 ? card(5)(tier, dpr) : 60),
      { seconds: 300 },
    );
    expect(changes.length).toBeLessThanOrEqual(4);
  });
});
