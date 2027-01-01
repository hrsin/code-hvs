import { BARS, PANE } from './plan';
import type { Kit } from '../../kit';
import { Rng } from '../../../engine/rng';
import { pillow } from '../cloth';
import { loft } from '../../forms';
import type { Surf } from '../../surfaces';

/** Under a roof only a little sky reaches a surface. */
export const IN = 0.46;

/** Where the camera comes in: the middle leaf of the glass wall to the right, local z and width. */
export const GATE = { z: 0.7, w: 2.8 } as const;

export function piece(
  k: Kit,
  s: Surf,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  ao = IN,
  skip = '',
): void {
  k.box(s, x, y, z, w, h, d, { ao: [ao * 0.86, ao] }, skip);
}

export function glowing(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  relief: number,
): void {
  k.box('darkSteel', x, y, z, w, h, d, { relief }, '', 'lamp');
}

/** Floorboards, panelling, plaster, beams. */
export function shell(k: Kit): void {
  k.box('timber', 0, -0.6, 0, 11, 0.58, 9, {}, '');
  for (let i = 0; i < 46; i++) {
    const x = -5.5 + (i + 0.5) * (11 / 46);
    k.box(
      'walnut',
      x,
      -0.03,
      0,
      11 / 46 - 0.008,
      0.03,
      9,
      { ao: [IN, IN * (0.86 + ((i * 7) % 5) * 0.07)], u0: i * 1.37 },
      'bew',
    );
  }
  const wall = (x: number, z: number, w: number, d: number, y0 = 0, y1 = 6.4) => {
    if (y0 < 1.1) {
      piece(k, 'walnut', x, y0, z, w, 1.1 - y0, d);
      piece(k, 'mattBlackGlass', x, 1.1, z, w, y1 - 1.1, d, IN * 0.9);
    } else piece(k, 'mattBlackGlass', x, y0, z, w, y1 - y0, d, IN * 0.9);
  };
  wall(-5.46, 0, 0.12, 9);
  wall(0, 4.46, 11, 0.12);
  piece(k, 'walnut', 0, 6.34, 0, 11, 0.3, 9, IN * 0.8);
  for (let i = 0; i < 44; i++) {
    piece(k, 'walnut', 0, 6.26, -4.4 + i * 0.205, 10.9, 0.08, 0.06, IN * 0.9);
  }
  glowing(k, 0, 6.25, -4.24, 10.6, 0.02, 0.05, 11);
  glowing(k, 5.24, 6.25, 0, 0.05, 0.02, 8.5, 11);
  for (const [x, z, w, d] of [
    [-5.36, 0, 0.1, 9],
    [0, 4.36, 10.8, 0.1],
  ] as const) {
    piece(k, 'walnut', x, 0, z, w * 1.4, 0.2, d);
    piece(k, 'walnut', x, 1.06, z, w * 1.5, 0.08, d);
    piece(k, 'brass', x, 3.5, z, w * 0.8, 0.045, d);
  }
  for (let i = 0; i < 12; i++) {
    piece(k, 'walnut', -5.38, 0.26, -4 + i * 0.75, 0.05, 0.72, 0.56, IN * 0.9);
    if (i < 11) piece(k, 'walnut', -4.7 + i * 0.94, 0.26, 4.38, 0.72, 0.72, 0.05, IN * 0.9);
  }
}

/** Two walls of glass from floor to ceiling in the thinnest black frames that would hold them. No mullion crosses the Herald. */
export function windowWall(k: Kit, r: Rng): void {
  const Z = PANE.z;
  const X = 5.46;
  for (const x of BARS) piece(k, 'smoked', x, 0, Z, 0.055, 6.4, 0.16, 0.6);
  piece(k, 'smoked', X, 0, Z, 0.085, 6.4, 0.085, 0.6);
  for (const z of [GATE.z - GATE.w / 2, GATE.z + GATE.w / 2, 4.45]) {
    piece(k, 'smoked', X, 0, z, 0.16, 6.4, 0.055, 0.6);
  }
  for (const y of [0, 6.3]) {
    piece(k, 'smoked', 0, y, Z, 11, 0.07, 0.17, 0.6);
    piece(k, 'smoked', X, y, 0, 0.17, 0.07, 9, 0.6);
  }
  glowing(k, 0, 0.072, Z + 0.1, 10.7, 0.006, 0.012, 3);
  glowing(k, X - 0.1, 0.072, 0, 0.012, 0.006, 8.7, 3);
  // a low bench of walnut to sit on and look out, clear of the desk
  piece(k, 'walnut', -3.5, 0.26, -4.02, 3.7, 0.07, 0.62, IN * 1.2);
  for (const x of [-5.1, -1.9]) piece(k, 'smoked', x, 0, -4.02, 0.06, 0.26, 0.5);
  for (let i = 0; i < 3; i++) {
    pillow(
      k,
      -4.7 + i * 1.1 + r.range(-0.1, 0.1),
      0.34,
      -4.02,
      0.6,
      0.46,
      0.2,
      r.range(-0.3, 0.3),
      (['wool', 'canvasCream', 'tileTeal'] as const)[i]!,
      IN,
    );
  }
  for (let i = 0; i < 7; i++) {
    const x = -(5.3 - i * 0.075);
    const w = 0.06 + (i % 2) * 0.03;
    loft(
      k,
      [
        [0.06, 0.05],
        [3.2, 0.05],
        [6.2, 0.06],
      ].map(([y, s]) => ({
        y: y!,
        pts: [
          [x - s! - w * 0.3, -4.12 + (i % 2) * 0.07],
          [x + s! + w * 0.3, -4.12 + (i % 2) * 0.07],
          [x + s!, -4.26],
          [x - s!, -4.26],
        ] as [number, number][],
      })),
      { surf: 'velvet', ao: [IN * 1.1, IN * 1.2] },
    );
  }
}
