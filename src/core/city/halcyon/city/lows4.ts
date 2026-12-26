import type { Design } from './design-parts';
import { around, cap, roundRect } from './outlines';
import { block, cornice } from './parts';
import { roofKit } from './roof-kit';

/** Cinema: a round-cornered streamline body with a tall fin standing out of its front. */
export const cinema: Design = (k, p) => {
  const { w, d, h, lod, rng } = p;
  const S = { ...p.skin, bands: true };
  let y = 0;
  let W = w;
  let D = d;
  for (const [to, s] of [
    [0.55, 0.78],
    [0.82, 0.55],
    [1, 0.5],
  ] as const) {
    const pts = roundRect(W, D, W * 0.32, lod === 2 ? 3 : 6);
    const rim = roundRect(W + 1.8, D + 1.8, W * 0.32 + 0.9, lod === 2 ? 3 : 6);
    around(k, pts, y, h * to, S, p);
    y = h * to;
    around(k, rim, y, y + 1.1, S, p, true);
    y += 1.1;
    cap(k, rim, y, 'bitumen');
    W = w * s;
    D = d * s;
  }
  for (let i = 0; i < 3; i++) {
    k.box(
      i === 1 ? p.crown : S.trim,
      0,
      0,
      d / 2 + 0.6 - i * 0.2,
      2.6 - i * 0.7,
      h * (1.05 + i * 0.13),
      3.4 - i * 0.6,
      { drip: 1 },
    );
  }
  roofKit(k, W * 0.8, D * 0.8, y + 0.02, rng, lod);
  return h;
};

/** Offices or civic hall: a broad base, two shoulders and a squat lantern. */
export const shoulders: Design = (k, p) => {
  const { w, d, h, skin: S, lod, rng } = p;
  cornice(
    k,
    w,
    d,
    0,
    [
      [6, 0.4],
      [0.6, 0.9],
    ],
    S.trim,
  );
  block(k, w, d, 6.6, h * 0.6, S, lod, rng);
  let y = cornice(
    k,
    w,
    d,
    h * 0.6,
    [
      [0.5, 0.5],
      [1.1, 1.2],
    ],
    S.trim,
  );
  roofKit(k, w, d, y, rng, lod);
  block(k, w * 0.6, d * 0.7, y, h * 0.86, S, lod, rng, true);
  y = cornice(
    k,
    w * 0.6,
    d * 0.7,
    h * 0.86,
    [
      [0.5, 0.5],
      [0.9, 1],
    ],
    S.trim,
  );
  k.flat('solid', -w * 0.3, -d * 0.35, w * 0.3, d * 0.35, y, { surf: 'pavers' });
  k.lathe(
    S.wall,
    0,
    0,
    [
      [w * 0.2, y],
      [w * 0.2, h],
    ],
    8,
    { lamps: 2.6, base: 0 },
    false,
  );
  k.lathe(
    p.crown,
    0,
    0,
    [
      [w * 0.23, h],
      [w * 0.23, h + 1],
      [w * 0.16, h + 3.4],
      [w * 0.16, h + 5],
      [0.2, h + 10],
    ],
    8,
    {},
    false,
  );
  return h + 10;
};
