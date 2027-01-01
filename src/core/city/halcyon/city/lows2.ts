import type { Design } from './design-parts';
import { block, cornice } from './parts';
import { barrel } from './designs3';
import { loft } from './forms';
import { awning, garden, port, tube } from './form-parts';
import { around, cap, roundRect } from './outlines';
import { roofKit } from './roof-kit';

/** Six more everyday buildings between the towers. */

/** Station: a glazed train shed behind a front with a clock tower. */
export const station: Design = (k, p) => {
  const { w, d, h, skin: S, lod, rng } = p;
  const y = h * 0.34;
  block(k, w, d, 0, y, { ...S, bay: 5.4, floor: y / 2, winH: 0.72, lit: 2.4 }, lod, rng);
  const e = cornice(
    k,
    w,
    d,
    y,
    [
      [0.8, 0.6],
      [1, 1.4],
    ],
    S.trim,
  );
  for (const s of [-1, 1]) {
    barrel(k, s * w * 0.22, 0, w * 0.4, d * 0.94, e, p.crown, lod === 2 ? 7 : 12);
  }
  const t = w * 0.24;
  const x = w * 0.36;
  const z = d * 0.4;
  k.box(S.wall, x, 0, z, t, h * 0.9, t, { drip: 0.4 });
  cornice(k, t, t, h * 0.9, [[0.8, 0.7]], S.trim, 0, x, z);
  for (let f = 0; f < 4; f++) {
    const back = k.at(x, 0, z, (f * Math.PI) / 2);
    port(
      k,
      0,
      h * 0.78,
      t / 2 + 0.3,
      0.3,
      0,
      t * 0.36,
      lod === 2 ? 10 : 20,
      'brushedSteel',
      'lamp',
      4,
    );
    port(k, 0, h * 0.78, t / 2 + 0.5, 0.5, t * 0.36, t * 0.42, lod === 2 ? 10 : 20, p.crown);
    k.box('darkSteel', 0, h * 0.78, t / 2 + 0.6, 0.35, t * 0.3, 0.1, {});
    k.box('darkSteel', t * 0.09, h * 0.78 - 0.2, t / 2 + 0.6, t * 0.2, 0.35, 0.1, {});
    back();
  }
  loft(
    k,
    [
      {
        y: h * 0.9 + 0.8,
        pts: [
          [x - t / 2, z + t / 2],
          [x + t / 2, z + t / 2],
          [x + t / 2, z - t / 2],
          [x - t / 2, z - t / 2],
        ],
      },
      {
        y: h * 1.12,
        pts: [
          [x - 0.3, z + 0.3],
          [x + 0.3, z + 0.3],
          [x + 0.3, z - 0.3],
          [x - 0.3, z - 0.3],
        ],
      },
    ],
    { surf: p.crown },
  );
  for (let i = 0; i < 4; i++) {
    awning(k, (i - 1.8) * w * 0.17, y * 0.52, d / 2, w * 0.14, 5, 'greenSteel');
  }
  return h * 1.12;
};

/** Bathhouse: a cluster of domes over warm glass. */
export const bathhouse: Design = (k, p) => {
  const { w, d, h, skin: S, lod, rng } = p;
  const y = h * 0.4;
  const n = lod === 2 ? 10 : 24;
  around(
    k,
    roundRect(w, d, w * 0.2, lod === 2 ? 2 : 5),
    0,
    y,
    { ...S, floor: y / 2, winH: 0.66, lit: 2.2 },
    p,
  );
  const q = roundRect(w + 2, d + 2, w * 0.2 + 1, lod === 2 ? 2 : 5);
  around(k, q, y, y + 1.4, S, p, true);
  cap(k, q, y + 1.4, 'pavers');
  for (const [x, z, s] of [
    [0, 0, 0.27],
    [-0.3, 0.28, 0.14],
    [0.3, 0.28, 0.14],
    [-0.3, -0.28, 0.14],
    [0.3, -0.28, 0.14],
  ] as const) {
    const r = w * s;
    const Y = y + 1.4;
    k.lathe(
      S.trim,
      x * w,
      z * d,
      [
        [r, Y],
        [r, Y + r * 0.5],
      ],
      n,
      { lamps: 2, base: 0 },
    );
    k.lathe(
      p.crown,
      x * w,
      z * d,
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * 1.5;
        return [r * 1.04 * Math.cos(a) + 0.05, Y + r * 0.5 + r * 1.04 * Math.sin(a)] as const;
      }),
      n,
      { drip: 1 },
    );
    k.lathe(
      'brass',
      x * w,
      z * d,
      [
        [r * 0.16, Y + r * 1.5],
        [r * 0.12, Y + r * 1.75],
        [0.1, Y + r * 2],
      ],
      8,
    );
  }
  k.box('tealEnamel', 0, y + 1.42, d * 0.42, w * 0.3, 0.3, d * 0.1);
  garden(k, 0, y + 1.4, -d * 0.44, w * 0.5, 2, 0.8, lod, rng, 2);
  return h;
};

/** Power substation: a blind steel hall with coils and insulators on its roof. */
export const substation: Design = (k, p) => {
  const { w, d, h, lod, rng } = p;
  const y = h * 0.52;
  k.box('gunmetal', 0, 0, 0, w, y, d, { drip: 0.5, base: 0 });
  for (let i = 0; i < 7; i++) {
    for (const s of [-1, 1]) {
      k.box('brushedSteel', (i / 6 - 0.5) * w * 0.94, 0, s * (d / 2 + 0.6), 2, y * 0.94, 1.6, {
        drip: 0.5,
        base: 0,
      });
    }
  }
  for (const s of [-1, 1]) {
    k.wall(
      'strip',
      [(-w / 2) * s, y * 0.66, s * (d / 2 + 0.1)],
      [s, 0, 0],
      [0, 0, s],
      w,
      y * 0.18,
      { surf: 'blackSteel', relief: 88, seedA: 240, seedB: 60, lamps: 3, base: 50 },
    );
  }
  const e = cornice(k, w, d, y, [[1.4, 1]], 'brushedSteel');
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * w * 0.29;
    const z = (i < 3 ? -1 : 1) * d * 0.22;
    const r = w * 0.085;
    k.box('blackSteel', x, e, z, r * 2.6, 2, r * 2.6);
    k.lathe(
      'copper',
      x,
      z,
      Array.from(
        { length: lod === 2 ? 4 : 12 },
        (_, j) =>
          [r * (j % 2 ? 1.12 : 0.92), e + 2 + (j * h * 0.24) / (lod === 2 ? 3 : 11)] as const,
      ),
      lod === 2 ? 8 : 14,
    );
    k.lathe(
      'satinAluminium',
      x,
      z,
      [
        [r * 0.5, e + 2 + h * 0.24],
        [r * 0.7, e + 4 + h * 0.25],
        [r * 0.3, e + 5 + h * 0.27],
        [r * 0.6, e + 7 + h * 0.28],
        [0.3, e + 9 + h * 0.32],
      ],
      10,
    );
    if (i % 3 < 2) {
      tube(k, [x, e + 8 + h * 0.31, z], [x + w * 0.29, e + 8 + h * 0.31, z], 0.25, 'copper', 4);
    }
  }
  for (const s of [-1, 1]) {
    k.box('darkSteel', s * w * 0.46, e, 0, 1, 5, 1, { relief: 5 }, '', 'lamp');
  }
  roofKit(k, w * 0.2, d * 0.3, e, rng, 2);
  return h;
};
