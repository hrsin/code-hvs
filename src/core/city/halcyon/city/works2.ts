import type { Design } from './design-parts';
import { around, circle } from './outlines';
import { SKINS } from './skins';
import { tube } from './form-parts';
import { riser } from './work-parts';
import { block, cornice } from './parts';
import { roofKit } from './roof-kit';

/** 13. Boxes added over the decades, no two storeys in line. */
export const heap: Design = (k, p) => {
  const H = p.h;
  const kit = [SKINS.foundry, SKINS.shed, SKINS.titanium, SKINS.black];
  const r = p.rng.fork(9);
  let y = 0;
  let i = 0;
  while (y < H * 0.92) {
    const h = r.range(H * 0.055, H * 0.13);
    const t = y / H;
    const w = p.w * r.range(0.6, 0.95) * (1 - t * 0.38);
    const d = p.d * r.range(0.6, 0.95) * (1 - t * 0.38);
    const x = r.range(-1, 1) * p.w * 0.09;
    const z = r.range(-1, 1) * p.d * 0.09;
    const S = kit[i % 4]!;
    block(k, w, d, y, y + h, S, p.lod, r, false, x, z);
    y = cornice(k, w, d, y + h, [[0.9, 0.8]], S.trim, 0, x, z);
    k.flat('solid', x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + 0.03, { surf: 'bitumen' });
    if (i % 2) {
      const s = r.chance(0.5) ? 1 : -1;
      const b = w * r.range(0.3, 0.46);
      k.box(
        r.pick(['ribbedRed', 'ribbed', 'heatTitanium'] as const),
        x + (s * (w + b)) / 2 - s,
        y - h * 0.86,
        z,
        b,
        h * 0.6,
        d * 0.42,
        {},
        '',
      );
      tube(
        k,
        [x + (s * w) / 2, y - h, z],
        [x + s * (w / 2 + b * 0.8), y - h * 0.86, z],
        0.5,
        'darkSteel',
        4,
      );
    }
    if (p.lod < 2) {
      for (let j = 0; j < 3; j++) {
        k.box(
          r.pick(['galvanised', 'heatTitanium', 'brushedSteel'] as const),
          x + r.range(-0.4, 0.4) * w,
          y,
          z + r.range(-0.42, 0.42) * d,
          r.range(2, 6),
          r.range(2, 5),
          r.range(2, 5),
        );
      }
    }
    i++;
  }
  for (const [x, z] of [
    [0.3, 0.42],
    [-0.36, 0.4],
    [0.42, -0.3],
  ] as const) {
    riser(k, x * p.w, z * p.d, 0, H * r.range(0.6, 0.85), 1.2, 5);
  }
  k.box('blackSteel', 0, y, 0, 5, H * 0.08, 5);
  return y + H * 0.08;
};

/** 14. A blackened steel cage of columns and braces round a smaller dark core. */
export const cage: Design = (k, p) => {
  const H = p.h;
  const S = p.skin;
  const w = p.w * 0.72;
  const bays = Math.max(4, Math.round(H / 46));
  const step = H / bays;
  const R = p.w / 2;
  const n = p.lod === 2 ? 4 : 6;
  block(k, w, w, 0, H * 0.97, S, p.lod, p.rng);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) k.box('blackSteel', a * R, 0, b * R, 3, H, 3, { drip: 3 }, 'b');
  }
  for (let f = 0; f < 4; f++) {
    const back = k.at(0, 0, 0, (f * Math.PI) / 2);
    for (let i = 0; i < bays; i++) {
      const y = i * step;
      const m = i % 2 ? 1 : -1;
      tube(k, [-R * m, y, R], [R * m, y + step, R], 0.95, 'blackSteel', n);
      if (p.lod < 2) tube(k, [R * m, y, R], [-R * m, y + step, R], 0.7, 'heatTitanium', 4);
      k.box('blackSteel', 0, y + step - 1.2, R, R * 2, 2.4, 1.8, {}, '');
      if (p.lod < 2) {
        k.box('galvanised', 0, y + step + 1.2, R - 3.4, R * 2, 0.35, 5, {}, '');
        k.box(
          'darkSteel',
          ((i % 3) - 1) * R * 0.5,
          y + step - 1.9,
          R + 0.7,
          1.6,
          0.6,
          0.6,
          { relief: 3 },
          '',
          'lamp',
        );
      }
    }
    back();
  }
  roofKit(k, w, w, cornice(k, w, w, H * 0.97, [[1.2, 0.6]], S.trim), p.rng, p.lod);
  for (const s of [-1, 1]) {
    tube(k, [s * R, H, -R], [s * R * 0.5, H * 1.08, 0], 0.9, 'blackSteel', 4);
  }
  k.box('blackSteel', 0, H * 1.08, 0, R, 2, 2, {}, '');
  return H * 1.08;
};

/** 15. Twin silos tied by catwalks and a conveyor, with tanks at their feet. */
export const silos: Design = (k, p) => {
  const H = p.h;
  const r = p.w * 0.235;
  const n = p.lod === 2 ? 12 : 22;
  const x = p.w * 0.27;
  k.box('gunmetal', 0, 0, 0, p.w, 10, p.d * 0.86, { base: 0 });
  for (const [s, t] of [
    [-1, 1],
    [1, 0.84],
  ] as const) {
    const h = H * t;
    const bands = p.lod === 2 ? 3 : 8;
    k.lathe(
      'brushedSteel',
      s * x,
      0,
      [
        [r, 10],
        [r, h],
      ],
      n,
      { drip: 1, base: 1 },
    );
    for (let i = 1; i <= bands; i++) {
      k.lathe(
        'heatTitanium',
        s * x,
        0,
        [
          [r, (h * i) / bands - 1.6],
          [r * 1.05, (h * i) / bands - 1.2],
          [r * 1.05, (h * i) / bands],
          [r, (h * i) / bands + 0.3],
        ],
        n,
      );
    }
    k.lathe(
      'galvanised',
      s * x,
      0,
      [
        [r * 1.08, h],
        [r * 1.08, h + 2],
        [r * 0.4, h + r * 0.5],
        [r * 0.4, h + r * 0.8],
        [0.2, h + r * 0.95],
      ],
      n,
    );
    around(
      k,
      circle(r * 0.6, 8, s * x, r * 0.62),
      h * 0.3,
      h * 0.78,
      { ...SKINS.shed, winH: 0.5, lit: 1.4 },
      p,
    );
  }
  for (const t of [0.24, 0.46, 0.68]) {
    k.box('blackSteel', 0, H * t, 0, x * 2, 1, 5, {}, '');
    for (const z of [-2.4, 2.4]) k.box('galvanised', 0, H * t + 2.2, z, x * 2, 0.25, 0.25, {}, '');
    if (p.lod < 2) {
      for (let i = -2; i <= 2; i++) {
        tube(
          k,
          [i * x * 0.3, H * t, 2.4],
          [i * x * 0.3 + x * 0.15, H * t + 2.3, 2.4],
          0.14,
          'darkSteel',
          3,
        );
      }
    }
  }
  tube(
    k,
    [-x, H * 0.88, r * 0.5],
    [x + r * 0.6, 14, p.d * 0.42],
    2.6,
    'ribbed',
    p.lod === 2 ? 4 : 6,
  );
  for (let i = 0; i < 4; i++) {
    k.lathe(
      i % 2 ? 'galvanised' : 'heatTitanium',
      (i - 1.5) * p.w * 0.23,
      -p.d * 0.36,
      [
        [4.6, 10],
        [4.6, 22 + (i % 3) * 5],
        [2.4, 25 + (i % 3) * 5],
        [0.2, 26 + (i % 3) * 5],
      ],
      12,
    );
  }
  riser(k, x + r + 1.6, 0, 10, H * 0.8, 1.2, 5);
  return H;
};
