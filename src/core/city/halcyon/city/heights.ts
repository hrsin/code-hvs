import type { Design } from './design-parts';
import { lid, loft, polar, windows } from './forms';
import { garden, tube } from './form-parts';
import { lawn, panes, rings } from './height-parts';
import type { P3 } from './kit';

/** 25. Petals of ceramic that swell at mid-height and close to a bud. */
export const bud: Design = (k, p) => {
  const H = p.h;
  const R = p.w * 0.46;
  const m = p.lod === 2 ? 24 : 36;
  const n = p.lod === 2 ? 9 : 18;
  const size = (t: number) =>
    (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.86)) *
    (t > 0.72 ? Math.cos(((t - 0.72) / 0.28) * Math.PI * 0.485) : 1);
  const outline = (t: number) =>
    polar(m, (a) => R * size(t) * (0.9 + 0.13 * Math.abs(Math.cos(a * 3))), t * 0.35);
  lawn(k, p, R * 0.66);
  const glass = panes(p, 0.8);
  const petal = (j: number) => {
    const c = Math.abs(Math.cos(((j + 0.5) / m) * Math.PI * 2 * 3));
    return c > 0.62;
  };
  loft(
    k,
    rings(n, 2, H, outline),
    (j) => (petal(j) ? { surf: 'satinAluminium', drip: 3 } : glass),
    (j) => (petal(j) ? 'solid' : 'strip'),
  );
  // a gold rib runs up each valley between petals
  for (let i = 0; i < 6; i++) {
    const pts = Array.from({ length: n + 1 }, (_, j): P3 => {
      const t = j / n;
      const a = ((i + 0.5) / 6) * Math.PI * 2 - t * 0.35;
      const r = R * size(t) * 0.915;
      return [Math.cos(a) * r, 2 + (H - 2) * t, Math.sin(a) * r];
    });
    for (let j = 0; j < n; j++) tube(k, pts[j]!, pts[j + 1]!, 0.75, 'gold', p.lod === 2 ? 3 : 5);
  }
  for (const t of [0.24, 0.48, 0.7]) {
    const q = polar(
      m,
      (a) => R * size(t) * (0.9 + 0.13 * Math.abs(Math.cos(a * 3))) + 2.6,
      t * 0.35,
    );
    loft(
      k,
      [
        { y: H * t, pts: q },
        { y: H * t + 1, pts: q },
      ],
      { surf: 'satinAluminium' },
    );
    lid(k, q, H * t + 1, 'grass');
    lid(k, q, H * t, 'satinAluminium', false);
  }
  k.lathe(
    'gold',
    0,
    0,
    [
      [1.6, H - 3],
      [0.6, H + 12],
      [1.5, H + 14],
      [0.1, H + 22],
    ],
    8,
  );
  return H + 20;
};

/** 26. Three-sided tower that turns a quarter as it climbs, in large flat facets of glass and ceramic. */
export const twist: Design = (k, p) => {
  const H = p.h;
  const R = p.w * 0.56;
  const n = p.lod === 2 ? 7 : 11;
  const at = (t: number) => {
    const s = R * (1 - t * 0.36);
    return polar(6, (a) => (Math.round(a / (Math.PI / 3)) % 2 ? s * 0.62 : s), -t * Math.PI * 0.5);
  };
  lawn(k, p, R * 0.7);
  const g = panes(p, 0.92);
  const w = panes(p, 0.5);
  const R2 = rings(n, 2, H, at);
  loft(k, R2, (j, i) => ((i + j) % 2 ? g : w), 'strip');
  for (let i = 0; i < n; i++) {
    const A = R2[i]!;
    const B = R2[i + 1]!;
    const P = (q: readonly [number, number], y: number): P3 => [q[0] * 1.01, y, q[1] * 1.01];
    for (let j = 0; j < 6; j++) {
      if (j % 2 === 0) {
        tube(k, P(A.pts[j]!, A.y), P(B.pts[j]!, B.y), 1, 'gold', p.lod === 2 ? 3 : 5);
      }
      tube(k, P(A.pts[j]!, A.y), P(A.pts[(j + 1) % 6]!, A.y), 0.6, 'satinAluminium', 3);
    }
  }
  const top = R2[n]!;
  lid(k, top.pts, H, 'satinAluminium');
  loft(
    k,
    [
      { y: H, pts: top.pts },
      { y: H + 9, pts: top.pts.map(([x, z]) => [x * 0.5, z * 0.5] as [number, number]) },
    ],
    { surf: 'gold' },
  );
  garden(k, 0, H + 9, 0, R * 0.3, R * 0.3, 1, p.lod, p.rng, 2);
  k.lathe(
    'gold',
    0,
    0,
    [
      [0.9, H + 9],
      [0.4, H + 34],
      [0.05, H + 35],
    ],
    6,
  );
  return H + 34;
};

/** 27. Bright needle with three saucer decks at uneven heights. */
export const needle: Design = (k, p) => {
  const H = p.h;
  const r = p.w * 0.13;
  const n = p.lod === 2 ? 8 : 28;
  lawn(k, p, r * 2.4);
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [r * 2.4, 0],
      [r * 1.5, H * 0.06],
      [r, H * 0.2],
      [r * 0.82, H * 0.62],
      [r * 0.5, H * 0.84],
      [0.8, H],
      [0.1, H * 1.06],
    ],
    n,
    { drip: 2 },
  );
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [r * 1.04, H * 0.2],
      [r * 0.86, H * 0.62],
    ],
    n,
    windows({ ...p.skin, lit: 1.5 }, p.rng.next(), 0.68, p.lod),
    true,
    'strip',
  );
  if (p.lod < 2) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      const c = Math.cos(a);
      const s = Math.sin(a);
      tube(k, [c * r * 2.4, 0, s * r * 2.4], [c * r * 1.05, H * 0.2, s * r * 1.05], 0.9, 'gold', 5);
    }
  }
  for (const [t, q, glass] of [
    [0.36, 2.9, 1],
    [0.6, 3.6, 1.5],
    [0.78, 2.2, 1.2],
  ] as const) {
    const R = r * q;
    const y = H * t;
    const h = R * 0.2;
    k.lathe(
      'satinAluminium',
      0,
      0,
      [
        [r * 0.8, y - R * 0.44],
        [R * 0.62, y - h],
        [R, y],
      ],
      n * 2,
      { drip: 1 },
    );
    k.lathe(
      'satinAluminium',
      0,
      0,
      [
        [R, y],
        [R * 0.99, y + h * 0.9],
      ],
      n * 2,
      windows({ ...p.skin, floor: h * 0.45, lit: 2.2 * glass }, p.rng.next(), 0.9, p.lod),
      true,
      'strip',
    );
    k.lathe(
      'satinAluminium',
      0,
      0,
      [
        [R * 1.05, y + h * 0.9],
        [R * 1.05, y + h * 1.15],
        [R * 0.7, y + h * 1.7],
      ],
      n * 2,
    );
    k.lathe(
      'grass',
      0,
      0,
      [
        [R * 0.7, y + h * 1.7],
        [r * 0.7, y + h * 2],
      ],
      n,
    );
    k.lathe(
      'gold',
      0,
      0,
      [
        [R * 1.02, y - 0.7],
        [R * 1.05, y - 0.2],
        [R, y + 0.3],
      ],
      n * 2,
    );
    if (p.lod < 2) {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        garden(
          k,
          Math.cos(a) * R * 0.5,
          y + h * 1.75,
          Math.sin(a) * R * 0.5,
          3,
          3,
          0.4,
          1,
          p.rng,
          1,
        );
      }
    }
  }
  return H;
};
