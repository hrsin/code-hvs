import type { Design } from './design-parts';
import { block, cornice } from './parts';
import { roofKit } from './roof-kit';
import { lid, loft } from './forms';
import { face, garden } from './form-parts';
import type { P3 } from './kit';
import { around } from './outlines';

/** Hotel: a crescent of rooms round a drive, with a lit canopy at its door. */
export const hotel: Design = (k, p) => {
  const { w, d, h, lod, rng } = p;
  const n = lod === 2 ? 7 : 13;
  const S = p.skin;
  const R = w * 0.62;
  const r = R - d * 0.36;
  const a0 = Math.PI * 1.13;
  const a1 = Math.PI * 1.87;
  const arc = (q: number, dir: 1 | -1): [number, number][] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = dir > 0 ? i / n : 1 - i / n;
      const a = a0 + (a1 - a0) * t;
      return [Math.cos(a) * q, Math.sin(a) * q + R * 0.62];
    });
  const pts = [...arc(r, 1), ...arc(R, -1)];
  around(k, pts, 0, h, { ...S, lit: 1.7 }, p);
  loft(
    k,
    [
      { y: h, pts },
      { y: h + 2, pts },
    ],
    { surf: S.trim },
  );
  for (let i = 0; i < n; i++) {
    const A = pts[i]!;
    const B = pts[i + 1]!;
    const C = pts[pts.length - 2 - i]!;
    const D = pts[pts.length - 1 - i]!;
    const v = (q: readonly [number, number]): P3 => [q[0], h + 1, q[1]];
    face(k, v(A), v(B), v(C), v(D), [0, 1, 0], { surf: 'bitumen' });
  }
  for (const t of [0.34, 0.67]) {
    loft(
      k,
      [
        { y: h * t, pts: [...arc(r - 1.4, 1), ...arc(R + 1.4, -1)] },
        { y: h * t + 1, pts: [...arc(r - 1.4, 1), ...arc(R + 1.4, -1)] },
      ],
      { surf: S.trim },
    );
  }
  const z = R * 0.62 - r;
  k.lathe(
    p.crown,
    0,
    z + 9,
    [
      [0.6, 5],
      [11, 6],
      [11, 7],
      [0.2, 9],
    ],
    24,
  );
  k.lathe(
    'darkSteel',
    0,
    z + 9,
    [
      [10.6, 5.8],
      [0.2, 5],
    ],
    20,
    { relief: 4 },
    true,
    'lamp',
  );
  for (const s of [-1, 1]) {
    k.lathe(
      'brass',
      s * 7,
      z + 12,
      [
        [0.4, 0],
        [0.4, 6],
      ],
      8,
    );
  }
  k.lathe(
    'grass',
    0,
    z + 24,
    [
      [8, 0.1],
      [7.6, 0.8],
      [0.2, 1],
    ],
    20,
  );
  k.lathe(
    'limestone',
    0,
    z + 24,
    [
      [3, 0.8],
      [3, 1.8],
      [0.6, 2],
      [0.4, 5],
    ],
    14,
  );
  garden(k, 0, 0.8, z + 24, 9, 9, 0.3, lod, rng, 2);
  return h;
};

/** Warehouse: ribbed walls under a saw-toothed roof of north lights. */
export const warehouse: Design = (k, p) => {
  const { w, d, h, lod, rng } = p;
  const y = h * 0.66;
  const n = 5;
  const s = w / n;
  const col = rng.chance(0.5) ? 'ribbedRed' : 'ribbed';
  k.box('brickBrown', 0, 0, 0, w + 0.6, 5, d + 0.6, { base: 0 }, 'bt');
  k.box(col, 0, 5, 0, w, y - 5, d, { drip: 0.3 }, 'b');
  for (const e of [-1, 1]) {
    k.wall('strip', [(-w / 2) * e, y * 0.6, e * (d / 2 + 0.1)], [e, 0, 0], [0, 0, e], w, y * 0.2, {
      surf: 'darkSteel',
      relief: 90,
      seedA: 130,
      seedB: 60,
      lamps: 5,
      base: 50,
    });
    for (let i = 0; i < 3; i++) {
      k.box('greenSteel', (i - 1) * w * 0.28, 0, e * (d / 2 + 0.2), w * 0.14, y * 0.4, 0.5, {});
    }
  }
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * s;
    const H = h * 0.3;
    const a: P3 = [x, y, d / 2];
    const b: P3 = [x + s, y, d / 2];
    const c: P3 = [x + s, y + H, d / 2];
    const A: P3 = [x, y, -d / 2];
    const B: P3 = [x + s, y, -d / 2];
    const C: P3 = [x + s, y + H, -d / 2];
    face(k, a, A, C, c, [-1, 1, 0], { surf: 'ribbed', drip: 1 });
    face(k, b, B, C, c, [1, 0, 0], { relief: 11 }, 'lamp');
    face(k, a, b, c, c, [0, 0, 1], { surf: col });
    face(k, A, B, C, C, [0, 0, -1], { surf: col });
    if (lod < 2) {
      for (let j = 0; j < 7; j++) {
        k.box('darkSteel', x + s + 0.1, y, (j / 6 - 0.5) * d, 0.3, H, 0.4, {});
      }
    }
  }
  if (lod < 2) {
    for (let i = 0; i < 5; i++) {
      k.box(
        rng.pick(['ribbedRed', 'plasterBlue', 'plasterOchre'] as const),
        rng.range(-0.4, 0.4) * w,
        0,
        d / 2 + 5 + (i % 2) * 3,
        6,
        2.6 * (1 + (i % 2)),
        2.5,
      );
    }
  }
  return h;
};

/** School: three wings round a yard, with a ball court on the roof. */
export const school: Design = (k, p) => {
  const { w, d, h, skin: S, lod, rng } = p;
  const t = d * 0.3;
  const y = h * 0.8;
  block(k, w, t, 0, y, { ...S, winH: 0.66 }, lod, rng, false, 0, -d / 2 + t / 2);
  for (const s of [-1, 1]) {
    block(
      k,
      w * 0.28,
      d - t,
      0,
      y * 0.72,
      { ...S, winH: 0.66 },
      lod,
      rng,
      false,
      s * w * 0.36,
      t / 2,
    );
    const e = cornice(
      k,
      w * 0.28,
      d - t,
      y * 0.72,
      [
        [0.6, 0.5],
        [0.6, 1],
      ],
      S.trim,
      0,
      s * w * 0.36,
      t / 2,
    );
    if (s > 0) roofKit(k, w * 0.28, d - t, e, rng, lod, s * w * 0.36, t / 2);
    else garden(k, s * w * 0.36, e, t / 2, w * 0.22, (d - t) * 0.8, 0.6, lod, rng, 3);
  }
  const e = cornice(
    k,
    w,
    t,
    y,
    [
      [0.7, 0.6],
      [0.7, 1.2],
    ],
    S.trim,
    0,
    0,
    -d / 2 + t / 2,
  );
  const Z = -d / 2 + t / 2;
  k.box('tileTeal', 0, e, Z, w * 0.6, 0.12, t * 0.86);
  for (const q of [-0.28, 0, 0.28]) {
    k.flat('solid', q * w - 0.12, Z - t * 0.4, q * w + 0.12, Z + t * 0.4, e + 0.15, {
      surf: 'marking',
    });
  }
  for (let i = 0; i <= 8; i++) {
    for (const s of [-1, 1]) {
      k.box('galvanised', (i / 8 - 0.5) * w * 0.62, e, Z + s * t * 0.45, 0.18, 6, 0.18);
    }
  }
  for (const s of [-1, 1]) {
    for (const g of [2, 4, 6]) {
      k.box('galvanised', 0, e + g, Z + s * t * 0.45, w * 0.62, 0.1, 0.1, {}, '');
    }
  }
  k.box(S.wall, w * 0.4, e, Z, t * 0.4, h * 0.22, t * 0.5);
  lid(
    k,
    [
      [-w * 0.2, d / 2],
      [w * 0.2, d / 2],
      [w * 0.2, -d / 2 + t],
      [-w * 0.2, -d / 2 + t],
    ],
    0.2,
    'pavers',
  );
  garden(k, 0, 0.2, d * 0.3, w * 0.24, 3, 0.5, lod, rng, 3);
  return h;
};
