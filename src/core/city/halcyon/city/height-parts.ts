import type { Face, Kit } from './kit';
import type { Params } from './design-parts';
import { type Ring, windows } from './forms';
import { garden } from './form-parts';

/** Garden Heights: pale aluminium, clear glass and gold, grown rather than stacked, with gardens in the air. */

/** A handful of outlines from bottom to top. `at` gives the outline at a height from 0 to 1. */
export const rings = (
  n: number,
  y0: number,
  y1: number,
  at: (t: number) => readonly (readonly [number, number])[],
): Ring[] =>
  Array.from({ length: n + 1 }, (_, i) => ({ y: y0 + ((y1 - y0) * i) / n, pts: at(i / n) }));

/** Window bands that share one seed up the whole height, so storeys do not jump from ring to ring. */
export const panes = (p: Params, glass: number): Face =>
  windows(p.skin, p.rng.next(), glass, p.lod);

/** Low planted foot that these towers stand in. */
export function lawn(k: Kit, p: Params, r: number): void {
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [r + 5, 0],
      [r + 5, 1.6],
      [r + 4, 1.6],
    ],
    p.lod === 2 ? 12 : 32,
    { base: 0 },
  );
  k.lathe(
    'grass',
    0,
    0,
    [
      [r + 4, 1.4],
      [r * 0.5, 2.2],
    ],
    p.lod === 2 ? 12 : 24,
  );
  if (p.lod < 2) {
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + 0.2;
      garden(k, Math.cos(a) * (r + 1.5), 1.4, Math.sin(a) * (r + 1.5), 3, 3, 0.4, 1, p.rng, 1);
    }
  }
}

export const smooth = (t: number) => t * t * (3 - 2 * t);
