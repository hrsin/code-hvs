import { describe, expect, it } from 'vitest';
import { gaps } from '@core/city/halcyon/city/clearance';
import { layout, LOWS, plainer, TOWERS } from '@core/city/halcyon/city/plan';
import { TIERS } from '@core/city/halcyon/engine/quality';
import { Rng, SEED } from '@core/city/halcyon/engine/rng';
import { Vector3 } from 'three/webgpu';

describe('the lighter city of the phone tier (ADR-109)', () => {
  it('leaves every other tier whole', () => {
    for (const tier of ['high', 'medium', 'low'] as const)
      expect(TIERS[tier], tier).toMatchObject({
        near: 320,
        route: false,
        piece: 32,
        band: 1250,
        signs: Infinity,
        models: Infinity,
        cars: 1,
        plain: false,
      });
  });

  it('builds less for phones', () => {
    const { near, route, signs, models, cars, plain, shadow, piece } = TIERS.phone;
    expect(piece).toBe(Infinity); // nothing is cut up: a phone has little to record
    expect({ route, plain }).toEqual({ route: true, plain: true });
    expect(near).toBeLessThan(320);
    expect(signs).toBeLessThan(51);
    expect(models).toBeLessThan(10);
    expect(cars).toBeLessThan(1);
    expect(shadow[1]).toBe(1);
  });

  const plan = layout(new Rng(SEED));
  it.each([
    ['towers', plan.towers, TOWERS],
    ['low buildings', plan.lows, LOWS],
  ] as const)('%s keep their place, design and height in fewer kinds', (_, list, kinds) => {
    const out = plainer(list, kinds);
    expect(out).toHaveLength(list.length);
    out.forEach((s, i) => {
      const was = list[i]!;
      expect([s.x, s.z, s.turn]).toEqual([was.x, was.z, was.turn]);
      expect(kinds[s.kind]!.f).toBe(kinds[was.kind]!.f);
      expect(kinds[s.kind]!.h * s.sy).toBeCloseTo(kinds[was.kind]!.h * was.sy, 6);
      expect(s.sx).toBeLessThanOrEqual(was.sx); // never wider: it must clear the camera's route
    });
    const count = (l: typeof out) => new Set(l.map((s) => s.kind)).size;
    expect(count(out)).toBeLessThan(count([...list]));
  });

  it('measures how far a place is from the route on the map', () => {
    const away = gaps([new Vector3(0, 300, 0), new Vector3(0, 300, 100)]);
    expect(away.flat(30, 0)).toBeCloseTo(30);
    expect(away.flat(0, 140)).toBeCloseTo(40);
  });
});
