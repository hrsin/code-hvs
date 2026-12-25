import type { Design } from './design-parts';
import { block, cornice } from './parts';
import { barrel } from './designs3';
import { roofKit } from './roof-kit';

/** Apartment block: brick, a light well cut into the back, and rooms added on the roof. */
export const flats: Design = (k, p) => {
  const { w, d, h, skin: S, lod, rng } = p;
  const a = w * 0.36;
  cornice(
    k,
    w,
    d,
    0,
    [
      [5, 0.35],
      [0.5, 0.8],
    ],
    S.trim,
  );
  block(k, w, d * 0.5, 5.5, h, S, lod, rng, false, 0, d * 0.25);
  for (const s of [-1, 1]) {
    block(k, a, d * 0.5, 5.5, h * 0.9, S, lod, rng, false, (s * (w - a)) / 2, -d * 0.25);
    roofKit(
      k,
      a,
      d * 0.5,
      cornice(k, a, d * 0.5, h * 0.9, [[1.1, 0.6]], S.trim, 0, (s * (w - a)) / 2, -d * 0.25),
      rng,
      2,
      (s * (w - a)) / 2,
      -d * 0.25,
    );
  }
  const y = cornice(
    k,
    w,
    d * 0.5,
    h,
    [
      [0.6, 0.4],
      [1.2, 1],
    ],
    S.trim,
    0,
    0,
    d * 0.25,
  );
  roofKit(k, w, d * 0.5, y, rng, lod, 0, d * 0.25);
  return y;
};

/** Market or station hall: a high barrel roof between two square end towers. */
export const hall: Design = (k, p) => {
  const { w, d, h, skin: S, lod, rng } = p;
  const wall = h * 0.5;
  const t = w * 0.26;
  block(
    k,
    w,
    d,
    0,
    wall,
    { ...S, bay: 6, winH: 0.74, floor: wall / 2, lit: 2.2, plant: 0, bands: false },
    lod,
    rng,
  );
  const y = cornice(
    k,
    w,
    d,
    wall,
    [
      [0.7, 0.5],
      [0.9, 1.1],
    ],
    S.trim,
  );
  k.flat('solid', -w / 2, -d / 2, w / 2, d / 2, y, { surf: 'pavers' });
  barrel(k, 0, 0, w * 0.82, d * 0.92, y, p.crown, lod === 2 ? 8 : 14);
  for (const [a, b] of [
    [-1, 1],
    [1, 1],
  ] as const) {
    const x = (a * (w + t * 0.3)) / 2;
    const z = (b * (d - t)) / 2;
    k.box(S.wall, x, 0, z, t, h, t, { base: 0, drip: 0.3 });
    const e = cornice(
      k,
      t,
      t,
      h,
      [
        [0.6, 0.5],
        [0.5, 0.9],
      ],
      S.trim,
      0,
      x,
      z,
    );
    k.box(p.crown, x, e, z, t * 0.66, t * 0.3, t * 0.66);
    k.box(p.crown, x, e + t * 0.3, z, t * 0.4, t * 0.3, t * 0.4);
  }
  return h;
};
