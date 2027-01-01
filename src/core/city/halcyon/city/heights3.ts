import type { Design } from './design-parts';
import { lawn, panes, rings } from './height-parts';
import { lid, loft, polar, windows } from './forms';
import { garden, tube } from './form-parts';
import { roundRect } from './outlines';

/** 31. A hill of a building: every terrace is a different garden. */
export const hill: Design = (k, p) => {
  const n = 9;
  const H = p.h * 0.62;
  const h = H / n;
  const m = p.lod === 2 ? 2 : 5;
  for (let i = 0; i < n; i++) {
    const s = 1.24 * (1 - i / (n + 0.8)) ** 0.8;
    const w = p.w * s;
    const d = p.d * s;
    const off = i * p.w * 0.014;
    const q = roundRect(w, d, w * 0.36, m).map(([x, z]) => [x - off, z + off] as [number, number]);
    const y = i * h;
    loft(
      k,
      [
        { y, pts: q },
        { y: y + h, pts: q },
      ],
      { ...windows(p.skin, p.rng.next(), 0.6, p.lod), v0: 0 },
      'strip',
    );
    const rim = roundRect(w + 3, d + 3, w * 0.36 + 1.5, m).map(
      ([x, z]) => [x - off, z + off] as [number, number],
    );
    loft(
      k,
      [
        { y: y + h - 1.4, pts: rim },
        { y: y + h + 0.9, pts: rim },
      ],
      { surf: 'satinAluminium', drip: 0.3 },
    );
    lid(k, rim, y + h - 1.4, 'timber', false);
    lid(k, rim, y + h + 0.4, i % 3 === 1 ? 'timber' : 'grass');
    const c = p.lod === 2 ? 3 : 11;
    for (let j = 0; j < c; j++) {
      const a = (j / c) * Math.PI * 2 + i;
      const r = 0.44;
      garden(
        k,
        Math.cos(a) * w * r - off,
        y + h + 0.4,
        Math.sin(a) * d * r + off,
        5,
        5,
        0.6,
        p.lod,
        p.rng,
        1,
      );
    }
    if (i % 3 === 2) {
      k.box('tealEnamel', w * 0.2 - off, y + h + 0.5, d * 0.36 + off, w * 0.22, 0.3, d * 0.1, {});
    }
  }
  k.lathe(
    'gold',
    -p.w * 0.12,
    p.w * 0.12,
    [
      [0.8, H],
      [0.5, H + 26],
      [2.4, H + 27],
      [0.2, H + 30],
    ],
    8,
  );
  return H + 28;
};

/** 32. A ribbed shell, open on one side to a winter garden as tall as itself. */
export const shell: Design = (k, p) => {
  const H = p.h;
  const R = p.w * 0.47;
  const m = p.lod === 2 ? 14 : 28;
  const n = p.lod === 2 ? 8 : 14;
  const size = (t: number) =>
    Math.sqrt(Math.max(0.0004, 1 - t ** 2.6)) * (0.86 + 0.14 * Math.sin(t * Math.PI));
  const open = (j: number) => {
    const a = ((j + 0.5) / m) * Math.PI * 2;
    return a > Math.PI * 1.22 && a < Math.PI * 1.78;
  };
  lawn(k, p, R * 0.9);
  const R1 = rings(n, 2, H, (t) => polar(m, () => R * size(t)));
  loft(k, R1, panes(p, 0.46), 'strip', open);
  loft(
    k,
    R1.map((r) => ({
      y: r.y,
      pts: r.pts.map(([x, z]) => [x * 0.94, z * 0.94] as [number, number]),
    })).reverse(),
    { surf: 'satinAluminium', ao: [0.8, 0.8] },
    'solid',
    open,
  );
  for (let j = 0; j < m; j += p.lod === 2 ? 2 : 1) {
    const edge = open(j) !== open((j + m - 1) % m);
    if (open(j) && !edge) continue;
    for (let i = 0; i < n; i++) {
      const a = R1[i]!;
      const b = R1[i + 1]!;
      const q = a.pts[j]!;
      const r = b.pts[j]!;
      tube(
        k,
        [q[0] * 1.01, a.y, q[1] * 1.01],
        [r[0] * 1.01, b.y, r[1] * 1.01],
        edge ? 1.7 : 0.7,
        edge ? 'gold' : 'satinAluminium',
        p.lod === 2 ? 3 : 4,
      );
    }
  }
  // inside: a glazed back wall, and planted decks one above another
  loft(
    k,
    rings(4, 2, H * 0.86, (t) => polar(10, () => R * 0.42 * size(t))),
    { ...panes(p, 0.94), seedA: 230 },
    'strip',
  );
  for (let i = 1; i < 8; i += p.lod === 2 ? 2 : 1) {
    const t = i / 8.6;
    const r = R * size(t) * 0.92;
    const q = polar(m, () => r);
    loft(
      k,
      [
        { y: H * t, pts: q },
        { y: H * t + 1, pts: q },
      ],
      { surf: 'satinAluminium' },
    );
    lid(k, q, H * t + 1, 'timber');
    lid(k, q, H * t, 'satinAluminium', false);
    for (const e of [-0.5, 0, 0.5]) {
      garden(
        k,
        Math.sin(e) * r * 0.8,
        H * t + 1,
        Math.cos(e) * r * 0.8,
        r * 0.3,
        r * 0.24,
        1,
        p.lod,
        p.rng,
        2,
      );
    }
  }
  return H;
};
