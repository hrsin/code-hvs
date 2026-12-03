import { createRng } from '@core/utils/random';
import { RESERVED, STREET_Y } from '@core/scene/world/layout';
import { generateSkyline, SKYLINE_LAYERS } from '@core/scene/world/skylineLayout';
import { describe, expect, it } from 'vitest';

describe('createRng', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = createRng(42);
    const b = createRng(42);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(createRng(43)()).not.toBe(xs[0]);
  });
});

describe('generateSkyline', () => {
  const layers = generateSkyline();

  it('is deterministic', () => {
    expect(generateSkyline()).toEqual(layers);
  });

  it('builds every layer with a sensible count (draw calls stay one per layer)', () => {
    expect(layers).toHaveLength(SKYLINE_LAYERS.length);
    for (const l of layers) expect(l.length).toBeGreaterThan(30);
    expect(layers.flat().length).toBeLessThan(400);
  });

  it('keeps every prop footprint clear', () => {
    for (const b of layers.flat()) {
      for (const r of RESERVED) {
        const clear =
          Math.abs(b.x - r.x) >= b.w / 2 + r.hw || Math.abs(b.z - r.z) >= b.d / 2 + r.hd;
        expect(clear, `${r.id} overlapped at ${b.x.toFixed(1)},${b.z.toFixed(1)}`).toBe(true);
      }
    }
  });

  it('respects layer bounds and the low vista corridor in front of the deck', () => {
    layers.forEach((layer, i) => {
      const spec = SKYLINE_LAYERS[i]!;
      for (const b of layer) {
        expect(b.z).toBeLessThan(spec.z[1]);
        expect(b.z).toBeGreaterThan(spec.z[0]);
        const top = STREET_Y + b.h;
        expect(top).toBeLessThanOrEqual(spec.top[1] + 1e-9);
        if (spec.corridor && Math.abs(b.x) - b.w / 2 < spec.corridor.halfWidth)
          expect(top).toBeLessThanOrEqual(spec.corridor.maxTop);
      }
    });
  });

  it('neighbours in a layer never intersect', () => {
    for (const layer of layers) {
      for (let i = 0; i < layer.length; i++) {
        for (let j = i + 1; j < layer.length; j++) {
          const a = layer[i]!;
          const b = layer[j]!;
          const apart =
            Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2;
          expect(apart).toBe(true);
        }
      }
    }
  });
});
