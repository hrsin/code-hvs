import type { Design } from './design-parts';
import { block, cornice } from './parts';
import { AWNING, balconies, dress, square, tank } from './terrace-parts';
import { loft, windows } from './forms';
import { awning, face, garden, tube, washing } from './form-parts';
import { roofKit } from './roof-kit';
import { SKINS } from './skins';
import { around, circle } from './outlines';

/** 17. A tower with an arch thirty storeys tall cut through it, homes in both legs. */
export const arch: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const w = p.w;
  const d = p.d * 0.62;
  const half = w * 0.27;
  const spring = H * 0.3;
  const n = p.lod === 2 ? 6 : 10;
  const leg = w / 2 - half;
  const crown = spring + half * 1.9;
  const curve = (x: number) => spring + Math.sqrt(Math.max(0, 1 - (x / half) ** 2)) * half * 1.9;
  for (const s of [-1, 1]) {
    const x = s * (half + leg / 2);
    block(k, leg, d, 0, H * 0.94, S, p.lod, p.rng, false, x);
    dress(k, p, leg, d, 8, H * 0.92, 0.3, x);
    k.box(S.trim, s * (half + leg * 0.5), 0, 0, leg + 2.4, 6, d + 2.4, { base: 0 });
  }
  for (let i = 0; i < n; i++) {
    const a = -half + (i / n) * half * 2;
    const b = a + (half * 2) / n;
    const ya = curve(a);
    const yb = curve(b);
    const top = Math.max(ya, yb) + 3;
    for (const e of [1, -1]) {
      face(
        k,
        [a, ya, (e * d) / 2],
        [b, yb, (e * d) / 2],
        [b, top, (e * d) / 2],
        [a, top, (e * d) / 2],
        [0, 0, e],
        { surf: S.trim, u0: a },
      );
    }
    face(k, [a, ya, -d / 2], [b, yb, -d / 2], [b, yb, d / 2], [a, ya, d / 2], [0, -1, 0], {
      surf: 'tealGlass',
      ao: [0.75, 0.75],
    });
    // a bright moulding follows the curve on both fronts
    for (const e of [1, -1]) {
      tube(k, [a, ya, e * (d / 2 + 0.4)], [b, yb, e * (d / 2 + 0.4)], 1.1, S.trim, 4);
    }
    block(k, (half * 2) / n, d, top, H * 0.94, S, p.lod, p.rng, false, (a + b) / 2);
  }
  for (const s of [-1, 1]) {
    const back = k.at(0, 0, 0, s > 0 ? 0 : Math.PI);
    balconies(k, p, -half, half, crown + 8, H * 0.92, d / 2, 0.45);
    back();
  }
  let y = cornice(
    k,
    w,
    d,
    H * 0.94,
    [
      [1, 0.8],
      [1.4, 2.2],
    ],
    S.trim,
  );
  roofKit(k, w, d, y, p.rng, p.lod);
  for (const s of [-1, 0, 1]) {
    const h = H * (s ? 0.06 : 0.1);
    k.box(S.wall, s * w * 0.32, y, 0, w * 0.2, h, d * 0.6, { drip: 0.4 });
    loft(
      k,
      [
        { y: y + h, pts: square(w * 0.24, d * 0.72, s * w * 0.32) },
        { y: y + h + 7, pts: square(0.6, d * 0.4, s * w * 0.32) },
      ],
      { surf: 'copper' },
    );
  }
  y += H * 0.1;
  return y;
};

/** 18. A cliff of balconies: each few floors step back behind a planted edge. */
export const cliff: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const n = 9;
  const h = H / n;
  let d = p.d * 1.12;
  const z1 = -d / 2;
  for (let i = 0; i < n; i++) {
    const w = p.w * (1 - (i % 3 === 2 ? 0.1 : 0.02) - i * 0.012);
    const z = z1 + d / 2;
    const y = i * h;
    block(k, w, d, y, y + h, S, p.lod, p.rng, false, 0, z);
    const nd = d * 0.87;
    const step = d - nd;
    const e = cornice(k, w, d, y + h, [[0.7, 0.9]], S.trim, 0, 0, z);
    k.flat('solid', -w / 2, z1, w / 2, z1 + d, e + 0.03, { surf: 'pavers' });
    if (i < n - 1) {
      garden(k, 0, e, z1 + d - 1.2, w * 0.94, 1.8, 1, p.lod, p.rng, 1);
      if (p.lod < 2) {
        for (let j = 0; j < 4; j++) {
          if (p.rng.chance(0.7)) {
            awning(
              k,
              (j - 1.5) * w * 0.23,
              e + 4.6,
              z1 + nd,
              w * 0.17,
              Math.min(4.4, step * 0.7),
              AWNING[(i + j) % 4]!,
            );
          }
        }
      }
    }
    const back = k.at(0, 0, 0, Math.PI);
    balconies(k, p, -w / 2, w / 2, y, y + h, -z1, 0.35);
    back();
    d = nd;
  }
  const y = H + 0.7;
  tank(k, p, -p.w * 0.2, y, z1 + d * 0.5, 3);
  k.box('copper', p.w * 0.18, y, z1 + d * 0.5, p.w * 0.3, 5, d * 0.6);
  return H + 8;
};

/** 19. Two slabs that slid past each other, bridged at every tenth floor. */
export const slabs: Design = (k, p) => {
  const H = p.h;
  const d = p.d * 0.31;
  const z = p.d * 0.3;
  const S2 = SKINS.sky;
  const w = p.w * 0.76;
  for (const [s, S, t] of [
    [1, p.skin, 1],
    [-1, S2, 0.86],
  ] as const) {
    const x = s * p.w * 0.2;
    k.box(S.trim, x, 0, s * z, w + 1.6, 7, d + 1.6, { base: 0 });
    for (let i = 1; i < 5; i++) {
      k.box(S.trim, x, (H * t * i) / 5, s * z, w + 1.2, 1.1, d + 1.2, { drip: 0.2 }, '');
    }
    block(k, w, d, 0, H * t, S, p.lod, p.rng, false, x, s * z);
    dress(k, { ...p, skin: S }, w, d, 6, H * t, 0.24, x, s * z);
    const y = cornice(
      k,
      w,
      d,
      H * t,
      [
        [1, 0.7],
        [1, 1.6],
      ],
      S.trim,
      0,
      x,
      s * z,
    );
    roofKit(k, w, d, y, p.rng, p.lod, x, s * z);
    garden(k, x + w * 0.3, y, s * z, w * 0.24, d * 0.7, 0.8, p.lod, p.rng, 2);
  }
  const n = Math.floor((H * 0.84) / 36);
  for (let i = 1; i <= n; i++) {
    const x = Math.sin(i * 1.9) * w * 0.26;
    k.box('timber', x, i * 36, 0, 9, 1, p.d * 0.32, {}, '');
    k.box(
      'greenSteel',
      x,
      i * 36 + 1,
      0,
      8,
      5,
      p.d * 0.3,
      windows(SKINS.jade, p.rng.next(), 0.8),
      'tb',
      'strip',
    );
    k.box('copper', x, i * 36 + 6, 0, 9.6, 0.9, p.d * 0.32, {}, '');
    if (p.lod < 2) {
      washing(k, [x + 9, i * 36 + 14, -p.d * 0.14], [x + 9, i * 36 + 14, p.d * 0.14], p.rng);
    }
  }
  return H + 6;
};

/** 20. A glass cylinder with balconies climbing round it in a spiral, and three landing pads. */
export const spiral: Design = (k, p) => {
  const H = p.h;
  const r = p.w * 0.36;
  const S = p.skin;
  const n = p.lod === 2 ? 10 : 18;
  const turns = 4.5;
  const m = p.lod === 2 ? 22 : 84;
  around(k, circle(r, n), 0, H, S, p);
  k.lathe(
    S.trim,
    0,
    0,
    [
      [r * 1.12, 0],
      [r * 1.12, 7],
      [r, 8],
    ],
    n * 2,
    { base: 0 },
  );
  for (let i = 0; i < m; i++) {
    const t = i / m;
    const a = t * turns * Math.PI * 2;
    const back = k.at(0, 0, 0, a);
    const y = 12 + t * (H - 22);
    const w = ((r * Math.PI * 2 * turns) / m) * 1.06;
    k.box(S.pier, 0, y, r + 1.3, w, 0.8, 4.2, { drip: 0.2 }, 'n');
    k.box('brass', 0, y + 0.8, r + 3.2, w, 1.1, 0.16, {}, 'bn');
    if (p.lod < 2 && i % 3 === 0) garden(k, 0, y + 0.8, r + 2.6, w * 0.7, 0.8, 0.5, 1, p.rng);
    if (p.lod < 2 && i % 7 === 2) awning(k, 0, y + 5, r, w * 0.9, 3.4, AWNING[i % 4]!);
    back();
  }
  for (const [t, a] of [
    [0.38, 0.6],
    [0.63, 2.9],
    [0.84, 4.8],
  ] as const) {
    const x = Math.sin(a) * r * 1.62;
    const z = Math.cos(a) * r * 1.62;
    const y = H * t;
    const c = r * 0.52;
    k.lathe(
      'champagneAluminium',
      x,
      z,
      [
        [c * 0.3, y - 5],
        [c, y - 1.2],
        [c, y],
        [0.1, y],
      ],
      p.lod === 2 ? 8 : 20,
      { drip: 0.4 },
    );
    k.lathe(
      'darkSteel',
      x,
      z,
      [
        [c * 1.01, y - 0.7],
        [c * 1.01, y - 0.1],
      ],
      p.lod === 2 ? 8 : 20,
      { relief: 3 },
      true,
      'lamp',
    );
    tube(k, [x * 0.6, y - r * 0.5, z * 0.6], [x, y - 2, z], 1.1, S.trim, 5);
  }
  k.lathe(
    S.trim,
    0,
    0,
    [
      [r, H - 2],
      [r * 1.14, H],
      [r * 1.14, H + 2],
      [r * 0.7, H + 2],
    ],
    n * 2,
  );
  k.lathe(
    'brass',
    0,
    0,
    [
      [r * 0.7, H + 2],
      [r * 0.7, H + 8],
      [r * 0.62, H + 14],
      [r * 0.34, H + 20],
      [0.6, H + 24],
      [0.5, H + 34],
    ],
    p.lod === 2 ? 10 : 36,
  );
  return H + 34;
};
