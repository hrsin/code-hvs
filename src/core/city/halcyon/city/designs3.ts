import type { Kit, P3 } from './kit';
import type { Surf } from './surfaces';
import { type Design, podium } from './design-parts';
import { block, cornice } from './parts';

/** Half-round roof running along z, with a rib every few metres and a lit fan window in each end. */
export function barrel(
  k: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  surf: Surf,
  seg = 10,
  fan = true,
): number {
  const r = w / 2;
  const Z = d / 2;
  const at = (i: number, R: number, zz: number): P3 => {
    const a = (i / seg) * Math.PI;
    return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + zz];
  };
  const nor = (i: number): P3 => [Math.cos((i / seg) * Math.PI), Math.sin((i / seg) * Math.PI), 0];
  for (let i = 0; i < seg; i++) {
    k.quad(
      'solid',
      at(i, r, Z),
      at(i, r, -Z),
      at(i + 1, r, -Z),
      at(i + 1, r, Z),
      nor(i),
      { surf, u0: 0, v0: i * r * 0.3, drip: 1 },
      nor(i),
      nor(i + 1),
      nor(i + 1),
    );
    for (const s of [1, -1]) {
      const c: P3 = [x, y, z + s * Z];
      const a = at(i, r, s * Z);
      const b = at(i + 1, r, s * Z);
      const n: P3 = [0, 0, s];
      if (s > 0) k.quad('solid', c, a, b, c, n, { surf });
      else k.quad('solid', c, b, a, c, n, { surf });
      // panes sit between solid spokes, a little proud of the end wall
      if (!fan) continue;
      const q = 0.12;
      const lo = r * 0.34;
      const hi = r * 0.8;
      const e = s * (Z + 0.12);
      const p0 = at(i + q, lo, e);
      const p1 = at(i + q, hi, e);
      const p2 = at(i + 1 - q, hi, e);
      const p3 = at(i + 1 - q, lo, e);
      if (s > 0) k.quad('lamp', p0, p1, p2, p3, n, { relief: 4 });
      else k.quad('lamp', p3, p2, p1, p0, n, { relief: 4 });
    }
  }
  const ribs = seg < 9 ? -1 : Math.max(2, Math.round(d / 9));
  for (let j = 0; j <= ribs; j++) {
    const zz = (j / ribs - 0.5) * (d - 0.8);
    const R = r + 0.45;
    for (let i = 0; i < seg; i++) {
      k.quad(
        'solid',
        at(i, R, zz + 0.4),
        at(i, R, zz - 0.4),
        at(i + 1, R, zz - 0.4),
        at(i + 1, R, zz + 0.4),
        nor(i + 0.5),
        { surf },
      );
      k.quad(
        'solid',
        at(i, r, zz + 0.4),
        at(i, R, zz + 0.4),
        at(i + 1, R, zz + 0.4),
        at(i + 1, r, zz + 0.4),
        [0, 0, 1],
        { surf },
      );
      k.quad(
        'solid',
        at(i, R, zz - 0.4),
        at(i, r, zz - 0.4),
        at(i + 1, r, zz - 0.4),
        at(i + 1, R, zz - 0.4),
        [0, 0, -1],
        { surf },
      );
    }
  }
  return y + r;
}

/** 5. Two slabs under barrel vaults, holding a lower glazed vault between them. */
export const vault: Design = (k, p) => {
  const y0 = podium(k, p, 15);
  const S = p.skin;
  const w = p.w * 0.36;
  const mid = p.w * 0.3;
  const seg = p.lod === 2 ? 7 : 12;
  for (const [s, t] of [
    [-1, 1],
    [1, 0.86],
  ] as const) {
    const x = (s * (p.w - w)) / 2;
    const top = y0 + (p.h - y0) * t;
    block(k, w, p.d, y0, top * 0.62, S, p.lod, p.rng, true, x);
    const e = cornice(
      k,
      w,
      p.d,
      top * 0.62,
      [
        [0.8, 1.1],
        [0.5, 1.5],
      ],
      S.trim,
      0,
      x,
    );
    block(k, w * 0.94, p.d * 0.9, e, top, S, p.lod, p.rng, true, x);
    barrel(
      k,
      x,
      0,
      w * 0.94 + 1.8,
      p.d * 0.9 + 1.6,
      cornice(
        k,
        w * 0.94,
        p.d * 0.9,
        top,
        [
          [0.9, 1.2],
          [0.5, 0.9],
        ],
        S.trim,
        0,
        x,
      ),
      p.crown,
      seg,
    );
  }
  const low = y0 + (p.h - y0) * 0.7;
  block(
    k,
    mid,
    p.d * 0.78,
    y0,
    low,
    {
      ...S,
      wall: S.metal,
      pier: S.metal,
      bay: 2.6,
      pierW: 0.3,
      pierD: 0.4,
      major: 0,
      winH: 0.8,
      lit: 1.7,
      plant: 0,
    },
    p.lod,
    p.rng,
  );
  barrel(k, 0, 0, mid, p.d * 0.78, low, p.crown, seg);
  return p.h + w / 2;
};
