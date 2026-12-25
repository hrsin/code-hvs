import type { Skin } from './facade-parts';
import type { Lod } from './facade';
import { type Bucket, type Face, type Kit, norm, type P3 } from './kit';
import type { Surf } from './surfaces';
import { cross, minus, face } from './form-parts';

/** Shapes that a straight wall cannot make: leaning, twisting, bulging and woven. Outlines run counter-clockwise seen from above. */
export type Outline = readonly (readonly [number, number])[];

export interface Ring {
  y: number;
  pts: Outline;
}

/** Windows painted on a face of any slope: `glass` is the share of each storey that is window. */
export const windows = (S: Skin, seed: number, glass = S.winH, lod: Lod = 1): Face => ({
  surf: S.wall,
  relief: Math.round(glass * (lod === 2 ? 72 : 96)),
  seedA: Math.min(255, Math.round(S.lit * 100)),
  seedB: Math.round(S.floor * 10),
  lamps: Math.floor(seed * 320) / 8,
  base: 50,
});

/** Skin stretched over a stack of outlines, all with the same number of points. `skip` leaves a side open. */
export function loft(
  k: Kit,
  rings: readonly Ring[],
  f: Face | ((side: number, level: number) => Face),
  bucket: Bucket | ((side: number, level: number) => Bucket) = 'solid',
  skip: (side: number) => boolean = () => false,
): void {
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i]!;
    const B = rings[i + 1]!;
    const n = A.pts.length;
    let u0 = 0;
    for (let j = 0; j < n; j++) {
      const p = A.pts[j]!;
      const q = A.pts[(j + 1) % n]!;
      const r = B.pts[(j + 1) % n]!;
      const s = B.pts[j]!;
      const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!skip(j)) {
        const a: P3 = [p[0], A.y, p[1]];
        const b: P3 = [q[0], A.y, q[1]];
        const c: P3 = [r[0], B.y, r[1]];
        const d: P3 = [s[0], B.y, s[1]];
        const N = cross(minus(c, a), minus(d, b));
        if (Math.hypot(...N) > 1e-6) {
          k.quad(typeof bucket === 'function' ? bucket(j, i) : bucket, a, b, c, d, norm(...N), {
            u0,
            v0: A.y,
            ...(typeof f === 'function' ? f(j, i) : f),
          });
        }
      }
      u0 += w;
    }
  }
}

/** Flat lid over an outline. */
export function lid(k: Kit, pts: Outline, y: number, surf: Surf, up = true): void {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    face(k, [cx, y, cz], [a[0], y, a[1]], [b[0], y, b[1]], [cx, y, cz], [0, up ? 1 : -1, 0], {
      surf,
      u0: a[0],
      v0: a[1],
    });
  });
}

/** Polar outline: `r` gives the radius at an angle from 0 to 2 pi, before `turn` is taken off. */
export const polar = (
  n: number,
  r: (a: number) => number,
  turn = 0,
  x = 0,
  z = 0,
): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = -(i / n) * Math.PI * 2;
    const R = r(a < 0 ? a + Math.PI * 2 : 0);
    const t = a - turn;
    return [x + Math.cos(t) * R, z + Math.sin(t) * R];
  });
