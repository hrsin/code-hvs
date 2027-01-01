import type { Kit } from './kit';
import type { Surf } from './surfaces';
import { loft } from './forms';
import { awning, garden, washing } from './form-parts';
import type { Params } from './design-parts';
import { waterTank } from './roof-things';

/** The Terraces: whole neighbourhoods stood on end, in tinted glass, champagne and rose aluminium, with balconies, awnings and washing. */

export const AWNING: Surf[] = ['canvasRed', 'tileTeal', 'paintOchre', 'paintBlue'];

export const square = (w: number, d: number, x = 0, z = 0): [number, number][] => [
  [x - w / 2, z + d / 2],
  [x + w / 2, z + d / 2],
  [x + w / 2, z - d / 2],
  [x - w / 2, z - d / 2],
];

/** Balconies scattered over one wall that faces +z: slab, rail, sometimes an awning, a plant or washing. */
export function balconies(
  k: Kit,
  p: Params,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  share = 0.4,
): void {
  if (p.lod === 2) return;
  const r = p.rng;
  const bay = 7.2;
  const fl = 10.2;
  for (let y = y0 + 4; y < y1 - 6; y += fl) {
    for (let x = x0 + bay / 2; x < x1 - 1; x += bay) {
      if (!r.chance(share)) continue;
      const w = r.range(4.4, 6.6);
      k.box(p.skin.trim, x, y, z + 1.1, w, 0.35, 2.2, { drip: 0.2 }, 'n');
      k.box(p.skin.metal, x, y + 0.35, z + 2.05, w, 1.05, 0.14, {}, 'bn');
      if (r.chance(0.34)) awning(k, x, y + 4.4, z, w, 2.4, r.pick(AWNING));
      else if (r.chance(0.4)) garden(k, x, y + 0.35, z + 1.3, w * 0.8, 0.8, 0.5, 1, r);
      else if (r.chance(0.3)) {
        washing(k, [x - w / 2, y + 3, z + 1.8], [x + w / 2, y + 3, z + 1.8], r);
      }
    }
  }
}

/** The same treatment on all four sides of a rectangle. */
export function dress(
  k: Kit,
  p: Params,
  w: number,
  d: number,
  y0: number,
  y1: number,
  share = 0.3,
  x = 0,
  z = 0,
): void {
  for (let i = 0; i < 4; i++) {
    const back = k.at(x, 0, z, (i * Math.PI) / 2);
    const a = i % 2 ? d : w;
    const b = i % 2 ? w : d;
    balconies(k, p, -a / 2, a / 2, y0, y1, b / 2, share);
    back();
  }
}

/** A water tank up close, a plain drum from afar. */
export const tank = (k: Kit, p: Params, x: number, y: number, z: number, r: number): void => {
  if (p.lod < 2) waterTank(k, x, y, z, r);
  else {
    k.lathe(
      'timber',
      x,
      z,
      [
        [r, y + r * 1.5],
        [r, y + r * 3.7],
        [0.1, y + r * 4.5],
      ],
      6,
    );
  }
};

/** Flared copper eaves, like the roof of a pagoda, one tier. */
export function eaves(
  k: Kit,
  w: number,
  d: number,
  y: number,
  h: number,
  out: number,
  surf: Surf,
): void {
  loft(
    k,
    [
      { y: y - 0.6, pts: square(w + out * 2, d + out * 2) },
      { y: y + h * 0.3, pts: square(w + out * 1.1, d + out * 1.1) },
      { y: y + h, pts: square(w * 0.8, d * 0.8) },
    ],
    { surf, drip: 1 },
  );
  const q = square(w + out * 2, d + out * 2);
  for (const [x, z] of q) k.box('brass', x * 0.985, y - 0.9, z * 0.985, 0.9, 2, 0.9);
  k.flat(
    'solid',
    -w / 2 - out,
    -d / 2 - out,
    w / 2 + out,
    d / 2 + out,
    y - 0.6,
    { surf: 'timber', ao: [0.5, 0.5] },
    false,
  );
}
