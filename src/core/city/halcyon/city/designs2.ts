import { type Design, podium } from './design-parts';
import { block, cornice, terrace } from './parts';
import type { P3 } from './kit';
import { roundRect, around, cap, circle } from './outlines';

/** 3. Round-cornered block, continuous horizontal bands, recessed lantern on top. */
export const streamline: Design = (k, p) => {
  const S = { ...p.skin, bands: true };
  const seg = p.lod === 0 ? 7 : p.lod === 2 ? 3 : 4;
  let y = 0;
  let w = p.w;
  let d = p.d;
  const H = p.h;
  for (const [to, sc] of [
    [0.62, 0.8],
    [0.86, 0.6],
    [1, 0.42],
  ] as const) {
    const pts = roundRect(w, d, w * 0.3, seg);
    around(k, pts, y, H * to, S, p);
    y = H * to;
    for (const [h, e] of [
      [0.8, 0.9],
      [0.5, 1.4],
      [0.5, 0.8],
    ] as const) {
      const q = roundRect(w + e * 2, d + e * 2, w * 0.3 + e, seg);
      around(k, q, y, y + h, { ...S, trim: S.metal }, p, true);
      y += h;
      cap(k, q, y, S.wall);
    }
    w = p.w * sc;
    d = p.d * sc;
  }
  const round = p.lod === 2 ? 10 : 24;
  const r = w * 0.36;
  k.lathe(
    S.trim,
    0,
    0,
    [
      [r, y],
      [r, y + r * 0.9],
    ],
    round,
    { lamps: 2, base: 0 },
  );
  for (let i = 0; i < 4; i++) {
    k.lathe(
      p.crown,
      0,
      0,
      [
        [r, y + r * (0.2 + i * 0.22)],
        [r * 1.3, y + r * (0.2 + i * 0.22)],
        [r * 1.3, y + r * (0.2 + i * 0.22) + 0.6],
        [r, y + r * (0.2 + i * 0.22) + 0.8],
      ],
      round,
    );
  }
  y += r * 0.95;
  k.lathe(
    p.crown,
    0,
    0,
    [
      [r * 1.05, y],
      [r * 0.9, y + r * 0.3],
      [r * 0.5, y + r * 0.55],
      [0.3, y + r * 0.65],
    ],
    round,
  );
  return y + r * 0.6;
};

/** 2. Nine fused round shafts of rising height under copper caps. */
export const organ: Design = (k, p) => {
  const y0 = podium(k, p, 14);
  const r = p.w * 0.2;
  const S = { ...p.skin, major: 0, bay: 4.4 };
  const L: [number, number, number][] = [
    [0, 0, 1],
    [1, 0, 0.86],
    [-1, 0, 0.8],
    [0, 1, 0.74],
    [0, -1, 0.9],
    [0.8, 0.8, 0.6],
    [-0.8, 0.8, 0.52],
    [0.8, -0.8, 0.68],
    [-0.8, -0.8, 0.63],
  ];
  for (const [x, z, t] of L) {
    const X = x * r * 1.55;
    const Z = z * r * 1.55;
    const top = y0 + (p.h - y0) * t;
    const n = p.lod === 0 ? 14 : 10;
    around(k, circle(r, n, X, Z), y0, top, S, p);
    const c = p.lod === 0 ? 28 : 12;
    const R = r * 1.06;
    k.lathe(
      p.crown,
      X,
      Z,
      [
        [R, top - 1.2],
        [R * 1.05, top - 0.8],
        [R * 1.05, top + 0.6],
        [R * 0.94, top + 0.6],
        [R * 0.9, top + r * 0.35],
        [R * 0.68, top + r * 0.72],
        [R * 0.36, top + r * 0.92],
        [0.2, top + r],
      ],
      c,
    );
  }
  return p.h + r;
};

/** 6. Granite ziggurat with chevron notches cut back from every corner. */
export const chevron: Design = (k, p) => {
  let y = podium(k, p, 14);
  let w = p.w;
  let d = p.d;
  const H = p.h;
  const S = p.skin;
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = y + (H - 14) * [0.36, 0.2, 0.15, 0.12, 0.1, 0.07][i]!;
    const c = w * 0.13;
    for (const q of [0, 1]) {
      const a = q ? w - c * 2 : w;
      const b = q ? d : d - c * 2;
      block(k, a, b, y, t, S, p.lod, p.rng, i > 0);
    }
    const e = cornice(
      k,
      w,
      d - c * 2,
      t,
      [
        [0.9, 0.5],
        [0.5, 0.9],
      ],
      S.trim,
      2,
    );
    cornice(
      k,
      w - c * 2,
      d,
      t,
      [
        [0.9, 0.5],
        [0.5, 0.9],
      ],
      S.trim,
      2,
    );
    y = e;
    w *= 0.83;
    d *= 0.83;
    terrace(k, w * 1.12, d * 1.12, w, d, y, S, p.lod, p.rng, 0);
  }
  k.lathe(
    p.crown,
    0,
    0,
    [
      [w * 0.42, y],
      [w * 0.42, y + 3],
      [w * 0.3, y + 3],
      [w * 0.3, y + 9],
      [w * 0.18, y + 10],
      [w * 0.18, y + 16],
      [0.4, y + 24],
    ],
    8,
    {},
    false,
  );
  return y + 24;
};

/** 8. Slender blade: a curved sail of metal sheltering a stack of horizontal decks. */
export const sail: Design = (k, p) => {
  const S = p.skin;
  const y0 = podium(k, p, 14);
  const body = p.h * 0.7;
  const w = p.w * 0.72;
  const d = p.d;
  block(k, w, d, y0, body, S, p.lod, p.rng, true);
  let y = cornice(
    k,
    w,
    d,
    body,
    [
      [0.8, 0.5],
      [1.4, 1],
    ],
    S.trim,
    3,
  );
  const H = p.h - y;
  const n = p.lod === 0 ? 26 : 12;
  const X = -w / 2;
  const th = 1.8;
  const Zb = d * 0.36;
  const at = (t: number) => {
    const a = t * Math.PI * 0.5;
    return [X + w * 0.86 * (1 - Math.cos(a)), y + H * Math.sin(a)] as const;
  };
  for (let i = 0; i < n; i++) {
    const [xa, ya] = at(i / n);
    const [xb, yb] = at((i + 1) / n);
    const l = Math.hypot(xb - xa, yb - ya);
    const nx = -(yb - ya) / l;
    const ny = (xb - xa) / l;
    const z0 = Zb * (1 - 0.35 * (i / n));
    const z1 = Zb * (1 - (0.35 * (i + 1)) / n);
    const N: P3 = [nx, ny, 0];
    const M: P3 = [-nx, -ny, 0];
    const f = { surf: p.crown, v0: i * l, drip: 4 };
    k.quad('solid', [xa, ya, -z0], [xa, ya, z0], [xb, yb, z1], [xb, yb, -z1], N, f);
    k.quad(
      'solid',
      [xa - nx * th, ya - ny * th, z0],
      [xa - nx * th, ya - ny * th, -z0],
      [xb - nx * th, yb - ny * th, -z1],
      [xb - nx * th, yb - ny * th, z1],
      M,
      f,
    );
    for (const s of [1, -1]) {
      const A: P3 = [xa, ya, z0 * s];
      const B: P3 = [xa - nx * th, ya - ny * th, z0 * s];
      const C: P3 = [xb - nx * th, yb - ny * th, z1 * s];
      const E: P3 = [xb, yb, z1 * s];
      if (s > 0) k.quad('solid', A, B, C, E, [0, 0, 1], f);
      else k.quad('solid', B, A, E, C, [0, 0, -1], f);
    }
  }
  const r = d * 0.26;
  const cx = w * 0.02;
  k.lathe(
    S.wall,
    cx,
    0,
    [
      [r, y],
      [r, y + H * 0.62],
      [r * 0.8, y + H * 0.7],
      [r * 0.4, y + H * 0.745],
      [0.2, y + H * 0.76],
    ],
    24,
    { lamps: 2.5, base: 0 },
  );
  for (let i = 0; i < 6; i++) {
    const e = y + H * (0.08 + i * 0.1);
    k.box(p.crown, cx - w * 0.2, e, 0, w * 0.62, 0.7, d * 0.52, {}, '');
  }
  y += H;
  return y;
};
