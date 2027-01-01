import type { Rng } from '../engine/rng';
import { RIVER } from './corridors';
import type { Kit } from './kit';
import { bush } from './parts';
import { LAMPS, LENGTH, QUAY_Y, WATER_Y } from './river-plan';
import { boat } from './river-boat';
import { globe, standard } from './street';

/** The walls go this far below the water, past what any ripple shows. */
export const BED = WATER_Y - 2;
export const COPING = 0.46;
const D = RIVER.quay;
const L = LENGTH;

/**
 * One length of a canal's bank, seen from any distance: the wall, its coping, the paving and the glass of its lamps.
 * The water is at negative z and the street at positive z.
 */
export function bank(k: Kit): void {
  k.box('gunmetal', 0, BED, 0.5, L, QUAY_Y - BED, 1, { base: 0 }, 'tbsew');
  // a pale course at the water's edge keeps the line of the bank readable from far above
  k.box('satinAluminium', 0, WATER_Y + 1.5, -0.1, L, 0.34, 0.5, { drip: 0.1 }, 'sew');
  k.box('champagneAluminium', 0, QUAY_Y - 0.1, 0.4, L, COPING + 0.1, 1.1, { drip: 0.1 }, 'bew');
  k.flat('solid', -L / 2, 0.8, L / 2, D, QUAY_Y, { surf: 'pavers' });
  k.box('kerb', 0, -0.3, D, L, QUAY_Y + 0.34, 0.5, {}, 'bnew');
  for (const s of [-1, 1]) {
    const x = (s * LAMPS.gap) / 2;
    k.box('darkSteel', x, LAMPS.y - 0.3, LAMPS.back, 2, 0.5, 0.45, { relief: 3 }, '', 'lamp');
  }
}

/** What stands on a length of quay: posts, railing, trees and benches; on some, steps down to the water, or a boat at its rings. */
export function furniture(k: Kit, r: Rng, kind: 0 | 1 | 2): void {
  const stair = kind === 1 ? 7 : 0;
  for (const s of [-1, 1]) {
    const x = (s * LAMPS.gap) / 2;
    standard(k, x, LAMPS.back, true);
    k.box('champagneAluminium', x, QUAY_Y, LAMPS.back, 1.1, 0.5, 1.1);
    plant(k, x, 6.6, r);
    k.box('timber', x - 5.4, QUAY_Y + 0.4, 3, 2.6, 0.12, 0.7, {}, '');
    k.box('darkSteel', x - 5.4, QUAY_Y, 3, 2, 0.4, 0.5);
  }
  plant(k, 0, 6.6, r);
  for (const [a, b] of stair
    ? [
        [-L / 2, -stair / 2],
        [stair / 2, L / 2],
      ]
    : [[-L / 2, L / 2]]) {
    rail(k, a!, b!);
  }
  if (kind === 1) landing(k, stair);
  if (kind === 2) boat(k, r.range(-4, 4), -3.6, r);
}

/** A tree in a square of earth. */
export function plant(k: Kit, x: number, z: number, r: Rng): void {
  const h = r.range(6.5, 9);
  k.box('darkSteel', x, QUAY_Y, z, 1.9, 0.05, 1.9);
  k.box('timber', x, QUAY_Y, z, 0.3, h * 0.5, 0.3);
  bush(k, x, h * 0.62, z, h * 0.4, r, 7);
}

/** Two bronze bars on posts with a fan between every other pair. */
function rail(k: Kit, a: number, b: number): void {
  const y = QUAY_Y + COPING;
  const n = Math.round((b - a) / 2.2);
  k.box('bronze', (a + b) / 2, y + 0.62, 0.4, b - a, 0.09, 0.14, {}, '');
  k.box('greenSteel', (a + b) / 2, y + 0.24, 0.4, b - a, 0.05, 0.06, {}, '');
  for (let i = 0; i <= n; i++) {
    k.box('greenSteel', a + ((b - a) * i) / n, y, 0.4, 0.11, 0.66, 0.11);
  }
}

/** Steps down to a small stage just over the water. */
function landing(k: Kit, w: number): void {
  const n = 7;
  const down = QUAY_Y - WATER_Y - 0.3;
  for (let i = 0; i < n; i++) {
    const y = QUAY_Y - (down * (i + 1)) / n;
    k.box('brushedSteel', 0, BED, -0.3 - i * 0.55, w, y - BED, 0.6, { base: 0 }, 'bs');
  }
  k.box('brushedSteel', 0, BED, -5.2, w + 4, WATER_Y + 0.3 - BED, 2.6, { base: 0 });
  for (const e of [-1, 1]) {
    k.box('champagneAluminium', e * (w / 2 + 0.4), QUAY_Y, 0.4, 1, 1.7, 1.3);
    globe(k, e * (w / 2 + 0.4), QUAY_Y + 2.05, 0.4, 0.36);
    k.box('bronze', e * (w / 2 + 1.6), WATER_Y, -6.2, 0.3, 1.5, 0.3);
  }
}
