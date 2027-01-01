import type { Design } from './design-parts';
import { lawn, panes, rings, smooth } from './height-parts';
import { lid, loft, polar } from './forms';
import { garden, tube } from './form-parts';
import type { P3 } from './kit';

/** 28. A glazed core inside a basket of woven gold, with gardens in the gaps. */
export const lattice: Design = (k, p) => {
  const H = p.h;
  const R = p.w * 0.45;
  const core = R * 0.66;
  const m = p.lod === 2 ? 10 : 20;
  const size = (t: number) => 1 - 0.24 * smooth(t) + 0.07 * Math.sin(t * Math.PI * 2.4);
  lawn(k, p, R);
  loft(
    k,
    rings(p.lod === 2 ? 5 : 10, 2, H * 0.97, (t) => polar(m, () => core * size(t))),
    panes(p, 0.86),
    'strip',
  );
  const bands = p.lod === 2 ? 6 : 11;
  const seg = p.lod === 2 ? 7 : 15;
  const sweep = 1.9;
  for (const s of [1, -1]) {
    for (let i = 0; i < bands; i++) {
      let last: P3 | null = null;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg;
        const a = (i / bands) * Math.PI * 2 + s * t * sweep;
        const r = R * size(t);
        const q: P3 = [Math.cos(a) * r, 2 + H * t, Math.sin(a) * r];
        if (last) tube(k, last, q, p.lod === 2 ? 1.1 : 0.85, 'gold', p.lod === 2 ? 3 : 4);
        last = q;
      }
    }
  }
  for (let i = 1; i < 7; i += p.lod === 2 ? 2 : 1) {
    const t = i / 7 - 0.02;
    const r = R * size(t) * 0.97;
    const a = i * 2.2;
    const y = H * t;
    const q = polar(m, () => r);
    loft(
      k,
      [
        { y, pts: q },
        { y: y + 1.2, pts: q },
      ],
      { surf: 'satinAluminium' },
    );
    lid(k, q, y + 1.2, 'timber');
    lid(k, q, y, 'satinAluminium', false);
    for (const e of [0, 2.1]) {
      garden(
        k,
        Math.cos(a + e) * r * 0.82,
        y + 1.2,
        Math.sin(a + e) * r * 0.82,
        r * 0.4,
        r * 0.4,
        1,
        p.lod,
        p.rng,
        2,
      );
    }
  }
  const r = R * size(1);
  k.lathe(
    'gold',
    0,
    0,
    [
      [r * 1.04, H],
      [r * 1.04, H + 3],
      [r * 0.9, H + 3],
    ],
    m * 2,
  );
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [core * 0.76, H],
      [core * 0.7, H + 9],
      [core * 0.3, H + 18],
      [0.5, H + 21],
    ],
    m * 2,
  );
  return H + 20;
};

/** 29. Six-sided and narrow-waisted, hung with planted pods. */
export const waist: Design = (k, p) => {
  const H = p.h;
  const R = p.w * 0.48;
  const size = (t: number) =>
    t < 0.35 ? 1 - 0.46 * smooth(t / 0.35) : 0.54 + 0.34 * smooth((t - 0.35) / 0.65);
  const n = p.lod === 2 ? 7 : 12;
  const at = (t: number) => polar(6, () => R * size(t));
  lawn(k, p, R * 0.9);
  loft(k, rings(n, 2, H, at), panes(p, 0.52), 'strip');
  for (let i = 0; i < 6; i++) {
    let last: P3 | null = null;
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const a = (i / 6) * Math.PI * 2;
      const r = R * size(t) * 1.01;
      const q: P3 = [Math.cos(a) * r, 2 + (H - 2) * t, Math.sin(a) * r];
      if (last) tube(k, last, q, 1.1, 'satinAluminium', 4);
      last = q;
    }
  }
  const count = p.lod === 2 ? 9 : 16;
  for (let i = 0; i < count; i++) {
    const t = 0.22 + (i / count) * 0.68;
    const a = i * 2.4;
    const r = R * size(t) + 3;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = H * t;
    const c = 3.6 + (i % 3);
    k.lathe(
      'satinAluminium',
      x,
      z,
      [
        [0.4, y - c * 1.6],
        [c * 0.8, y - c * 0.6],
        [c, y],
        [c * 0.9, y + 0.6],
      ],
      p.lod === 2 ? 7 : 12,
      { drip: 1 },
    );
    garden(k, x, y + 0.2, z, c * 1.2, c * 1.2, 0.7, p.lod, p.rng, 1);
    tube(k, [x * 0.8, y + c, z * 0.8], [x, y, z], 0.3, 'gold', 3);
  }
  const top = at(1);
  loft(
    k,
    [
      { y: H, pts: top },
      { y: H + 2, pts: top.map(([x, z]) => [x * 1.06, z * 1.06] as [number, number]) },
    ],
    { surf: 'gold' },
  );
  lid(k, top, H + 1, 'satinAluminium');
  garden(k, 0, H + 1, 0, R * 0.9, R * 0.9, 1, p.lod, p.rng, 5);
  return H + 8;
};

/** 30. Two spires that lean together and share a garden bridge. */
export const pair: Design = (k, p) => {
  const H = p.h;
  const n = p.lod === 2 ? 7 : 12;
  const m = p.lod === 2 ? 8 : 14;
  const r0 = p.w * 0.2;
  lawn(k, p, p.w * 0.42);
  const axis = (s: number, t: number): [number, number] => [
    s * p.w * (0.27 - 0.2 * Math.sin(t * Math.PI * 0.62)),
    s * p.d * 0.05 * t,
  ];
  for (const [s, h] of [
    [-1, 1],
    [1, 0.86],
  ] as const) {
    const top = H * h;
    const at = (t: number) => {
      const [x, z] = axis(s, t);
      return polar(m, (a) => r0 * (1 - 0.86 * t ** 1.7) * (1 + 0.16 * Math.cos(a * 2)), 0, x, z);
    };
    const f = panes(p, 0.78);
    loft(
      k,
      rings(n, 2, top, at),
      (j) => (j % 4 === 1 ? { surf: 'satinAluminium', drip: 3 } : f),
      (j) => (j % 4 === 1 ? 'solid' : 'strip'),
    );
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      let last: P3 | null = null;
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const [x, z] = axis(s, t);
        const r = r0 * (1 - 0.86 * t ** 1.7) * (1 + 0.16 * Math.cos(a * 2)) * 1.01;
        const q: P3 = [x + Math.cos(a) * r, 2 + (top - 2) * t, z + Math.sin(a) * r];
        if (last) tube(k, last, q, 0.6, 'gold', 3);
        last = q;
      }
    }
    const [x, z] = axis(s, 1);
    k.lathe(
      'gold',
      x,
      z,
      [
        [r0 * 0.15, top],
        [0.5, top + 16],
        [0.05, top + 28],
      ],
      6,
    );
  }
  for (const [s, h] of [
    [-1, 1],
    [1, 0.86],
  ] as const) {
    for (const t of [0.16, 0.42, 0.66]) {
      const [x, z] = axis(s, t);
      const r = r0 * (1 - 0.86 * t ** 1.7) * 1.55;
      const y = H * h * t;
      k.lathe(
        'satinAluminium',
        x,
        z,
        [
          [r * 0.6, y - r * 0.4],
          [r, y],
          [r, y + 1],
          [r * 0.4, y + 1.6],
        ],
        m + 2,
        { drip: 0.5 },
      );
      garden(k, x + s * r * 0.6, y + 1.2, z, r * 0.5, r * 0.8, 0.8, p.lod, p.rng, 2);
    }
  }
  for (const t of [0.3, 0.52]) {
    const w = p.w * (0.46 - t * 0.3);
    k.box('satinAluminium', 0, H * t, 0, w, 1.8, 9, {}, '');
    k.box('gold', 0, H * t - 0.8, 0, w, 0.8, 5, {}, '');
    garden(k, 0, H * t + 1.8, 0, w * 0.8, 7, 0.8, p.lod, p.rng, 3);
  }
  return H + 26;
};
