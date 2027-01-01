import { cornice } from './parts';
import { type Kit, norm, type P3 } from './kit';
import type { Surf } from './surfaces';
import { type Design, podium, setbacks, mast } from './design-parts';

/** 1. Five setbacks of steel and dark glass, wearing a fan of stepped bronze rays like a headdress on each face. */
export const sunburst: Design = (k, p) => {
  const y0 = podium(k, p, 14);
  const t = setbacks(k, p, y0, p.h, [
    [0.44, 0.84],
    [0.64, 0.68],
    [0.79, 0.53],
    [0.9, 0.39],
    [1, 0.27],
  ]);
  const { lod } = p;
  let { y } = t;
  const R = p.w * 0.27;
  const core = p.w * 0.27;
  k.box(p.skin.wall, 0, y, 0, core, R * 0.5, core, { lamps: 3, base: 0 });
  const n = lod === 0 ? 15 : lod === 1 ? 9 : 7;
  for (let f = 0; f < 4; f++) {
    const back = k.at(0, y, 0, (f * Math.PI) / 2);
    const z = core / 2 + 0.6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.055 + (0.89 * i) / (n - 1));
      const long = i % 2 === 0;
      const L = R * (long ? 1.18 : 0.9) * (0.74 + 0.34 * Math.sin(a));
      const c = Math.cos(a);
      const s = Math.sin(a);
      const w0 = 0.35;
      const w1 = (long ? 0.085 : 0.06) * R + 0.4;
      const dep = long ? 1.1 : 0.7;
      ray(k, c, s, R * 0.14, L, w0, w1, z, dep, p.crown);
    }
    k.lathe(
      p.crown,
      0,
      z,
      [
        [R * 0.2, 0],
        [R * 0.2, 0.01],
      ],
      10,
    );
    for (const [r, d] of [
      [0.2, 1.5],
      [0.13, 1.9],
    ] as const) {
      disc(k, R * r, z, d, p.crown);
    }
    back();
  }
  y += R * 0.5;
  y = cornice(
    k,
    core,
    core,
    y,
    [
      [0.6, 0.5],
      [0.4, 0.8],
    ],
    p.crown,
  );
  let w = core * 0.72;
  for (const h of [R * 0.34, R * 0.26, R * 0.2]) {
    k.box(p.skin.wall, 0, y, 0, w, h, w, { lamps: 2.4, base: 0 });
    y = cornice(k, w, w, y + h, [[0.5, 0.35]], p.crown);
    w *= 0.68;
  }
  if (p.mast) mast(k, y, p.h * 0.1, p.crown);
  return y;
};

/** One bevelled ray of a fan, in the plane z. */
function ray(
  k: Kit,
  c: number,
  s: number,
  r0: number,
  r1: number,
  w0: number,
  w1: number,
  z: number,
  dep: number,
  surf: Surf,
): void {
  const P = (r: number, o: number, d: number): P3 => [c * r - s * o, s * r + c * o, z + d];
  const mid = dep;
  const e = dep * 0.25;
  const f = { surf, drip: 2 };
  k.quad(
    'solid',
    P(r0, 0, mid),
    P(r0, -w0, e),
    P(r1, -w1, e),
    P(r1, 0, mid),
    norm(s * 0.75, -c * 0.75, 0.66),
    f,
  );
  k.quad(
    'solid',
    P(r0, w0, e),
    P(r0, 0, mid),
    P(r1, 0, mid),
    P(r1, w1, e),
    norm(-s * 0.75, c * 0.75, 0.66),
    f,
  );
  k.quad('solid', P(r1, -w1, e), P(r1, -w1, -0.5), P(r1, w1, -0.5), P(r1, w1, e), [c, s, 0], f);
  k.quad(
    'solid',
    P(r0, -w0, -0.5),
    P(r1, -w1, -0.5),
    P(r1, -w1, e),
    P(r0, -w0, e),
    norm(s, -c, 0),
    f,
  );
  k.quad('solid', P(r1, w1, -0.5), P(r0, w0, -0.5), P(r0, w0, e), P(r1, w1, e), norm(-s, c, 0), f);
}

function disc(k: Kit, r: number, z: number, d: number, surf: Surf): void {
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const A: P3 = [Math.cos(a) * r, Math.sin(a) * r, z + d];
    const B: P3 = [Math.cos(b) * r, Math.sin(b) * r, z + d];
    k.quad('solid', [0, 0, z + d], A, B, [0, 0, z + d], [0, 0, 1], { surf });
    k.quad(
      'solid',
      [A[0], A[1], z],
      [B[0], B[1], z],
      B,
      A,
      norm(A[0], A[1], 0),
      { surf },
      norm(B[0], B[1], 0),
    );
  }
}

/** 4. Square shaft with deep piers, a colonnaded drum and a ribbed verdigris dome. */
export const dome: Design = (k, p) => {
  const y0 = podium(k, p, 17);
  const t = setbacks(k, p, y0, p.h * 0.86, [
    [0.8, 0.86],
    [1, 0.66],
  ]);
  const r = p.w * 0.3;
  const far = p.lod === 2;
  const n = p.lod === 0 ? 48 : far ? 12 : 20;
  const S = p.skin;
  let y = t.y;
  k.lathe(
    S.trim,
    0,
    0,
    [
      [r * 1.16, y],
      [r * 1.16, y + 1.6],
      [r * 1.08, y + 1.6],
      [r * 1.08, y + 2.6],
      [r * 0.9, y + 2.6],
    ],
    n,
    { lamps: 2.6, base: 0 },
  );
  y += 2.6;
  const h = p.h * 0.055;
  const c = 20;
  if (!far) {
    for (let i = 0; i < c; i++) {
      const a = (i / c) * Math.PI * 2;
      k.lathe(
        S.trim,
        Math.sin(a) * r,
        Math.cos(a) * r,
        [
          [0.75, y],
          [0.75, y + 0.6],
          [0.52, y + 0.8],
          [0.46, y + h - 0.9],
          [0.8, y + h - 0.3],
          [0.8, y + h],
        ],
        p.lod === 0 ? 12 : 6,
        { lamps: 0, base: 0 },
      );
    }
  }
  k.lathe(
    S.wall,
    0,
    0,
    [
      [r * 0.86, y],
      [r * 0.86, y + h],
    ],
    n,
    { lamps: 2.2, base: 0 },
  );
  y += h;
  k.lathe(
    S.trim,
    0,
    0,
    [
      [r * 0.86, y],
      [r * 1.12, y],
      [r * 1.12, y + 0.8],
      [r * 1.18, y + 1.2],
      [r * 1.18, y + 1.7],
      [r * 1.02, y + 1.7],
      [r * 1.02, y + 3.2],
    ],
    n,
  );
  y += 3.2;
  const q = p.lod === 0 ? 14 : far ? 5 : 7;
  const arc = Array.from({ length: q + 1 }, (_, i) => {
    const a = (i / q) * 1.36;
    return [r * Math.cos(a), y + r * 1.12 * Math.sin(a)] as const;
  });
  k.lathe(p.crown, 0, 0, arc, n, { drip: 1 });
  const top = arc[q]!;
  if (!far) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (let j = 0; j < q; j++) {
        const [r0, a0] = arc[j]!;
        const [r1, a1] = arc[j + 1]!;
        const w = 0.28;
        const s = Math.sin(a);
        const co = Math.cos(a);
        const at = (R: number, Y: number, o: number, up: number): P3 => [
          s * (R + up) + co * o,
          Y + up * 0.5,
          co * (R + up) - s * o,
        ];
        k.quad(
          'solid',
          at(r0, a0, -w, 0.35),
          at(r0, a0, w, 0.35),
          at(r1, a1, w, 0.35),
          at(r1, a1, -w, 0.35),
          norm(s, 0.6, co),
          { surf: p.crown },
        );
        for (const e of [-1, 1]) {
          const f = [
            at(r0, a0, w * e, 0),
            at(r0, a0, w * e, 0.35),
            at(r1, a1, w * e, 0.35),
            at(r1, a1, w * e, 0),
          ] as const;
          const nn = norm(co * e, 0, -s * e);
          if (e > 0) k.quad('solid', f[1], f[0], f[3], f[2], nn, { surf: p.crown });
          else k.quad('solid', f[0], f[1], f[2], f[3], nn, { surf: p.crown });
        }
      }
    }
  }
  k.lathe(
    S.trim,
    0,
    0,
    [
      [top[0] * 1.25, top[1] - 0.3],
      [top[0] * 1.25, top[1] + 0.9],
      [top[0] * 0.8, top[1] + 0.9],
      [top[0] * 0.8, top[1] + r * 0.36],
      [top[0] * 1.1, top[1] + r * 0.38],
      [top[0] * 1.1, top[1] + r * 0.42],
      [top[0] * 0.5, top[1] + r * 0.55],
      [0.4, top[1] + r * 0.72],
    ],
    far ? 8 : 16,
    { lamps: 1.4, base: 0 },
  );
  y = top[1] + r * 0.7;
  if (p.mast) mast(k, y, p.h * 0.07, p.crown, 0.5);
  return y;
};
