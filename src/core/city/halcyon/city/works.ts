import type { Design } from './design-parts';
import { loft, type Ring, windows } from './forms';
import { face, tube } from './form-parts';
import { lift, riser, square } from './work-parts';
import { block, cornice } from './parts';
import { roofKit } from './roof-kit';
import { SKINS } from './skins';

/** 9. Truncated stepped pyramid: battered walls, lit slots, corner ribs, and cooling stacks on the roof. */
export const pyramid: Design = (k, p) => {
  const S = p.skin;
  const n = 6;
  const H = p.h;
  const W = (i: number) => p.w * (1 - i * 0.088);
  const step = H / n;
  for (let i = 0; i < n; i++) {
    const w = W(i);
    const v = w * 0.93;
    const y = i * step;
    const y1 = y + step;
    loft(
      k,
      [
        { y, pts: square(w, w) },
        { y: y1, pts: square(v, v) },
      ],
      { surf: S.wall, drip: 0.5, base: 0 },
    );
    // three slots of light to a side, each a painted window strip a little proud of the slope
    loft(
      k,
      [
        { y: y + step * 0.2, pts: square(w * 0.99 + 0.5, w * 0.99 + 0.5) },
        { y: y + step * 0.42, pts: square(w * 0.973 + 0.5, w * 0.973 + 0.5) },
      ],
      windows(S, p.rng.next(), 0.62, p.lod),
      'strip',
    );
    if (p.lod < 2) {
      loft(
        k,
        [
          { y: y + step * 0.58, pts: square(w * 0.96 + 0.5, w * 0.96 + 0.5) },
          { y: y + step * 0.72, pts: square(w * 0.95 + 0.5, w * 0.95 + 0.5) },
        ],
        windows(S, p.rng.next(), 0.62, p.lod),
        'strip',
      );
    }
    cornice(
      k,
      v,
      v,
      y1,
      [
        [1.4, 1.4],
        [0.8, 0.5],
      ],
      S.trim,
    );
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        tube(
          k,
          [(a * w) / 2, y, (b * w) / 2],
          [(a * v) / 2, y1 + 1, (b * v) / 2],
          1.9,
          'blackSteel',
          4,
        );
      }
    }
  }
  const t = W(n);
  k.flat('solid', -t / 2, -t / 2, t / 2, t / 2, H + 2.3, { surf: 'bitumen' });
  for (const [x, z, s] of [
    [-0.24, -0.2, 1],
    [0.22, -0.24, 0.8],
    [0.24, 0.22, 1.1],
    [-0.2, 0.24, 0.72],
  ] as const) {
    const r = t * 0.15 * s;
    k.lathe(
      'concrete',
      x * t,
      z * t,
      [
        [r, H + 2],
        [r * 0.72, H + 2 + r * 1.9],
        [r * 0.86, H + 2 + r * 3],
        [r * 0.76, H + 2 + r * 3],
        [r * 0.6, H + 2 + r * 2],
      ],
      p.lod === 2 ? 8 : 16,
      { drip: 0.5 },
    );
  }
  return H + t * 0.5;
};

/** 10. Concrete slab held between stepped buttresses, with lifts running up both ends. */
export const buttress: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const w = p.w;
  const d = p.d * 0.46;
  const y0 = 12;
  k.box('wetConcrete', 0, 0, 0, w + 6, y0, p.d * 0.9, { base: 0 });
  block(k, w, d, y0, H, S, p.lod, p.rng);
  const n = 5;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * (w - 4);
      for (const [h, out, t] of [
        [0.42, 0.21, 4.4],
        [0.68, 0.14, 3.8],
        [0.88, 0.07, 3.2],
      ] as const) {
        const o = p.d * out;
        k.box(S.pier, x, 0, s * (d / 2 + o / 2), t, H * h, o, { drip: 0.5, base: 0 }, 'b');
        face(
          k,
          [x - t / 2, H * h, s * (d / 2 + o)],
          [x + t / 2, H * h, s * (d / 2 + o)],
          [x + t / 2, H * h + o * 1.5, (s * d) / 2],
          [x - t / 2, H * h + o * 1.5, (s * d) / 2],
          [0, 1, s],
          { surf: S.trim },
        );
      }
    }
  }
  lift(k, w / 2 + 2, 0, H * 0.95, 0.42);
  lift(k, -w / 2 - 2, 0, H * 0.95, 0.71);
  let y = cornice(
    k,
    w,
    d,
    H,
    [
      [2, 1.2],
      [1, 2.2],
    ],
    S.trim,
  );
  roofKit(k, w, d, y, p.rng, p.lod);
  y += 1;
  for (const x of [-0.28, 0.05, 0.3]) {
    k.box('blackSteel', x * w, y, 0, w * 0.17, H * 0.05, d * 0.7, { drip: 0.4 });
  }
  return y + H * 0.05;
};

/** 11. Thin floors stacked as separate plates, deep shadow between them, about a pinched neck wrapped in pipes. */
export const plates: Design = (k, p) => {
  const H = p.h;
  const n = Math.round(H / (p.lod === 2 ? 11 : 6.6));
  const size = (t: number) => 0.62 + 0.38 * Math.cos((t - 0.02) * Math.PI * 1.75) * (1 - t * 0.35);
  const core = p.w * 0.15;
  k.box(
    'darkSteel',
    0,
    0,
    0,
    core * 2,
    H,
    core * 2,
    windows({ ...SKINS.black, lit: 1.6 }, p.rng.next(), 0.8, p.lod),
    'bt',
    'strip',
  );
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const w = p.w * size(t);
    const d = p.d * size(t) * 0.94;
    const y = (i / n) * H;
    const off = Math.sin(i * 2.4) * p.w * 0.02;
    k.box(p.skin.wall, off, y, -off, w, 1.5, d, { drip: 0.2 }, '');
    if (p.lod < 2) {
      k.box(
        'blackSteel',
        off,
        y + 1.5,
        -off,
        w * 0.9,
        (H / n - 1.5) * 0.98,
        d * 0.9,
        windows(p.skin, p.rng.next(), 0.86),
        'bt',
        'strip',
      );
    }
  }
  if (p.lod === 2) {
    loft(
      k,
      Array.from({ length: 7 }, (_, i): Ring => {
        const s = size(i / 6) * 0.9;
        return { y: (i / 6) * H, pts: square(p.w * s, p.d * s) };
      }),
      windows(p.skin, 0.4, 0.5, 2),
      'strip',
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    const r = p.w * 0.27;
    riser(
      k,
      Math.cos(a) * r,
      Math.sin(a) * r,
      H * 0.34,
      H * (0.72 + (i % 3) * 0.05),
      1.1,
      p.lod === 2 ? 4 : 7,
    );
  }
  k.box('blackSteel', 0, H, 0, core * 2.4, H * 0.05, core * 2.4);
  for (const s of [-1, 1]) {
    k.lathe(
      'galvanised',
      s * core,
      0,
      [
        [1.2, H * 1.05],
        [1.2, H * 1.1],
        [2.6, H * 1.105],
        [2.6, H * 1.115],
        [0.2, H * 1.12],
      ],
      8,
    );
  }
  return H * 1.1;
};
