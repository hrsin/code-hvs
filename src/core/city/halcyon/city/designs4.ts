import { type Design, mast, type Params, podium } from './design-parts';
import type { Kit } from './kit';
import { block, cornice } from './parts';
import { around, circle } from './outlines';

/** 7. Three sixteen-sided drums of clustered columns, each narrower than the last. */
export const drums: Design = (k, p) => drumsOver(k, p, () => 0);

/** The same, its lowest drum open at the foot: `from` gives the height at which wall and column begin, by the sine of their angle. */
export function drumsOver(k: Kit, p: Params, from: (sine: number) => number): number {
  const S = { ...p.skin, bay: 5.2, major: 0 };
  const n = 16;
  const H = p.h;
  let y = 0;
  for (const [to, share] of [
    [0.46, 0.5],
    [0.78, 0.4],
    [1, 0.3],
  ] as const) {
    const r = p.w * share;
    const top = H * to;
    const open = (sine: number): number => (y ? y : from(sine));
    around(k, circle(r, n), (i) => open(-Math.sin(((i + 0.5) / n) * Math.PI * 2)), top, S, p);
    // from afar the columns blur into the drum; every second one still breaks its outline
    for (let i = 0; i < n; i += p.lod === 2 ? 2 : 1) {
      const a = (i / n) * Math.PI * 2;
      const c = r * 0.1;
      const foot = open(Math.sin(a));
      k.lathe(
        S.pier,
        Math.cos(a) * r,
        Math.sin(a) * r,
        p.lod === 2
          ? [
              [c * 1.2, foot],
              [c * 1.2, top + 2.5],
              [0.1, top + 3.9],
            ]
          : [
              [c, foot],
              [c, top + 2.5],
              [c * 0.8, top + 3.2],
              [0.1, top + 3.9],
            ],
        p.lod === 2 ? 4 : c > 3 ? 14 : 8,
        { drip: 1, base: 0, lamps: 0 },
      );
    }
    k.lathe(
      S.trim,
      0,
      0,
      [
        [r, top - 1.4],
        [r * 1.09, top - 0.9],
        [r * 1.09, top + 0.5],
        [r * 0.98, top + 0.5],
        [r * 0.98, top + 1.3],
        [0.1, top + 1.3],
      ],
      p.lod === 2 ? 12 : 24,
    );
    y = top + 1.3;
  }
  const r = p.w * 0.24;
  k.lathe(
    S.wall,
    0,
    0,
    [
      [r, y],
      [r, y + r * 0.6],
    ],
    p.lod === 2 ? 10 : 24,
    { lamps: 2.2, base: 0 },
  );
  k.lathe(
    p.crown,
    0,
    0,
    [
      [r * 1.08, y + r * 0.6],
      [r * 1.08, y + r * 0.7],
      [r * 0.92, y + r * 0.95],
      [r * 0.6, y + r * 1.25],
      [r * 0.24, y + r * 1.42],
      [r * 0.24, y + r * 1.9],
      [0.2, y + r * 2.2],
    ],
    p.lod === 2 ? 10 : 24,
  );
  if (p.mast) mast(k, y + r * 2.1, H * 0.09, p.crown, 0.6);
  return y + r * 2.2;
}

/** A smooth shaft closing in a bullet cap, stiffened by four tall fins, with a collar of light below the shoulder. */
export const bullet: Design = (k, p) => {
  const y0 = podium(k, p, 14);
  const S = { ...p.skin, major: 0 };
  const r = p.w * 0.34;
  const H = p.h;
  const n = p.lod === 2 ? 12 : 16;
  const cap = p.lod === 2 ? 14 : 28;
  around(k, circle(r, n), y0, H * 0.72, S, p);
  k.lathe(
    S.trim,
    0,
    0,
    [
      [r, H * 0.72 - 1],
      [r * 1.12, H * 0.72],
      [r * 1.12, H * 0.72 + 1.2],
      [r * 0.8, H * 0.72 + 1.2],
    ],
    cap,
  );
  around(k, circle(r * 0.82, n), H * 0.72 + 1.2, H * 0.9, S, p);
  k.lathe(
    p.crown,
    0,
    0,
    Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 0.49;
      return [r * 0.86 * Math.cos(a), H * 0.9 + r * 1.35 * Math.sin(a)] as const;
    }),
    cap,
    { drip: 1 },
  );
  for (let i = 0; i < 4; i++) {
    const back = k.at(0, 0, 0, (i * Math.PI) / 2 + Math.PI / 4);
    const z = r * 1.02;
    k.box(S.pier, 0, y0, z, r * 0.2, H * 0.6, r * 0.5, { lamps: 0, base: 0 });
    k.box(S.pier, 0, y0 + H * 0.6, z - r * 0.08, r * 0.2, H * 0.14, r * 0.3, {});
    k.box(p.crown, 0, H * 0.74, r * 0.84, r * 0.12, H * 0.2, r * 0.12, {});
    back();
  }
  if (p.mast) mast(k, H * 0.9 + r * 1.3, H * 0.1, p.crown, 0.7);
  return H * 0.9 + r * 1.35;
};

/** Slim shaft with quick shoulders and an eight-sided stepped spire. */
export const spire: Design = (k, p) => {
  let y = podium(k, p, 14);
  let w = p.w * 0.78;
  let d = p.d * 0.78;
  const S = p.skin;
  const H = p.h;
  const n = p.lod === 2 ? 8 : 16;
  for (const [to, s] of [
    [0.5, 0.86],
    [0.64, 0.7],
    [0.74, 0.52],
  ] as const) {
    block(k, w, d, y, H * to, S, p.lod, p.rng, true);
    y = cornice(
      k,
      w,
      d,
      H * to,
      [
        [0.7, S.pierD + 0.4],
        [0.5, S.pierD + 0.8],
      ],
      S.trim,
      2,
    );
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      k.lathe(
        p.crown,
        a * w * 0.44,
        b * d * 0.44,
        [
          [1.7, y],
          [1.7, y + 5],
          [1.1, y + 6],
          [0.1, y + 11],
        ],
        8,
        {},
        false,
      );
    }
    w = p.w * 0.78 * s;
    d = p.d * 0.78 * s;
  }
  let r = w * 0.52;
  for (let i = 0; i < 4; i++) {
    const h = H * 0.05;
    k.lathe(
      i % 2 ? S.wall : p.crown,
      0,
      0,
      [
        [r, y],
        [r * 0.92, y + h],
        [r * 1.02, y + h + 0.4],
        [r * 1.02, y + h + 1.1],
        [r * 0.7, y + h + 1.1],
      ],
      n,
      { lamps: i === 0 ? 2.4 : 0, base: 0 },
      n > 8,
    );
    y += h + 1.1;
    r *= 0.72;
  }
  k.lathe(
    p.crown,
    0,
    0,
    [
      [r, y],
      [r * 0.45, y + H * 0.09],
      [0.45, y + H * 0.12],
      [0.45, y + H * 0.17],
      [0.05, y + H * 0.175],
    ],
    n,
  );
  return y + H * 0.17;
};
