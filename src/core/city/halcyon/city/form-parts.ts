import { type Bucket, type Face, type Kit, norm, type P3 } from './kit';
import type { Lod } from './facade';
import type { Rng } from '../engine/rng';
import { bush } from './parts';
import type { Surf } from './surfaces';

export const minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A four-sided face turned to look towards `out`, whichever way its corners were given. */
export function face(
  k: Kit,
  a: P3,
  b: P3,
  c: P3,
  d: P3,
  out: P3,
  f: Face = {},
  bucket: Bucket = 'solid',
): void {
  const n = cross(minus(c, a), minus(d, b));
  const l = Math.hypot(...n);
  if (l < 1e-6) return;
  const u = norm(...n);
  if (dot(u, out) >= 0) k.quad(bucket, a, b, c, d, u, f);
  else k.quad(bucket, b, a, d, c, [-u[0], -u[1], -u[2]], f);
}

/** A straight bar between any two points. */
export function tube(
  k: Kit,
  a: P3,
  b: P3,
  r: number,
  surf: Surf,
  n = 5,
  bucket: Bucket = 'solid',
  relief = 0,
): void {
  const d = minus(b, a);
  const l = Math.hypot(...d) || 1;
  const ax: P3 = [d[0] / l, d[1] / l, d[2] / l];
  const u = norm(...cross(ax, Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(ax, u);
  const at = (p: P3, i: number): P3 => {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t) * r;
    const s = Math.sin(t) * r;
    return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
  };
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    face(
      k,
      at(a, i),
      at(a, i + 1),
      at(b, i + 1),
      at(b, i),
      [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s],
      { surf, drip: 2, base: 6, relief },
      bucket,
    );
  }
}

/** Flat ring standing upright and facing +z, with its outer edge: portholes, clocks, turbines. */
export function port(
  k: Kit,
  x: number,
  y: number,
  z: number,
  deep: number,
  r0: number,
  r1: number,
  n: number,
  surf: Surf,
  bucket: Bucket = 'solid',
  relief = 0,
): void {
  for (let i = 0; i < n; i++) {
    const p = (i / n) * Math.PI * 2;
    const q = ((i + 1) / n) * Math.PI * 2;
    const at = (t: number, r: number, Z: number): P3 => [
      x + Math.cos(t) * r,
      y + Math.sin(t) * r,
      Z,
    ];
    const m = (p + q) / 2;
    face(
      k,
      at(p, r0, z),
      at(q, r0, z),
      at(q, r1, z),
      at(p, r1, z),
      [0, 0, 1],
      { surf, relief, drip: 1 },
      bucket,
    );
    if (deep > 0) {
      face(
        k,
        at(p, r1, z),
        at(q, r1, z),
        at(q, r1, z - deep),
        at(p, r1, z - deep),
        [Math.cos(m), Math.sin(m), 0],
        { surf },
      );
      if (r0 > 0.1) {
        face(
          k,
          at(p, r0, z),
          at(q, r0, z),
          at(q, r0, z - deep),
          at(p, r0, z - deep),
          [-Math.cos(m), -Math.sin(m), 0],
          { surf, ao: [0.7, 0.5] },
        );
      }
    }
  }
}

/** A strip of garden: clipped ground cover, with loose shrubs and small trees where they can be seen. */
export function garden(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  lod: Lod,
  rng: Rng,
  trees = 0,
): void {
  k.box('grass', x, y, z, w, h, d, {});
  if (lod === 2) {
    for (let i = 0; i < trees; i++) {
      k.box(
        'grass',
        x + rng.range(-0.4, 0.4) * w,
        y + h,
        z + rng.range(-0.4, 0.4) * d,
        3.2,
        4.2,
        3.2,
        {},
      );
    }
    return;
  }
  const n = Math.min(14, Math.ceil((w + d) / 3.4));
  for (let i = 0; i < n; i++) {
    bush(
      k,
      x + rng.range(-0.46, 0.46) * w,
      y + h * 0.8,
      z + rng.range(-0.46, 0.46) * d,
      rng.range(0.9, 1.7),
      rng,
      4,
    );
  }
  for (let i = 0; i < trees; i++) {
    const X = x + rng.range(-0.4, 0.4) * w;
    const Z = z + rng.range(-0.4, 0.4) * d;
    const t = rng.range(4, 7);
    k.box('timber', X, y, Z, 0.3, t * 0.6, 0.3);
    bush(k, X, y + t * 0.6, Z, t * 0.42, rng, 6);
  }
}

/** Striped cloth on two poles, sloping out along +z from a wall. */
export function awning(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  out: number,
  surf: Surf,
): void {
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (i / n) * w;
    const b = a + w / n;
    const s: Surf = i % 2 ? 'canvasCream' : surf;
    face(
      k,
      [a, y, z],
      [b, y, z],
      [b, y - out * 0.45, z + out],
      [a, y - out * 0.45, z + out],
      [0, 1, 0.4],
      { surf: s },
    );
    face(
      k,
      [a, y - out * 0.45, z + out],
      [b, y - out * 0.45, z + out],
      [b, y - out * 0.45 - 0.5, z + out],
      [a, y - out * 0.45 - 0.5, z + out],
      [0, 0, 1],
      { surf: s },
    );
  }
}

/** Washing hung between two points: a line and a row of cloths. */
export function washing(k: Kit, a: P3, b: P3, rng: Rng): void {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.floor(L / 1.7);
  const at = (t: number): P3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * L * 0.05,
    a[2] + (b[2] - a[2]) * t,
  ];
  const out: P3 = norm(-(b[2] - a[2]), 0, b[0] - a[0]);
  tube(k, a, b, 0.05, 'darkSteel', 3);
  for (let i = 0; i < n; i++) {
    if (rng.chance(0.25)) continue;
    const p = at((i + 0.15) / n);
    const q = at((i + 0.8) / n);
    const h = rng.range(1, 2.1);
    const s = rng.pick(['canvasCream', 'canvasRed', 'plasterBlue', 'plasterOchre'] as const);
    for (const e of [1, -1]) {
      face(k, [p[0], p[1] - h, p[2]], [q[0], q[1] - h, q[2]], q, p, [out[0] * e, 0, out[2] * e], {
        surf: s,
      });
    }
  }
}
