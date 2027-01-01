import type { Rng } from '../engine/rng';
import { RIVER } from './corridors';
import type { Kit } from './kit';
import { boat } from './river-boat';
import { atMouth, ISLAND, LAMPS, MOUTH, MOUTH_ANGLE, QUAY_Y, WATER_Y } from './river-plan';
import { BED, COPING, plant } from './river-quay';
import { globe, standard } from './street';

const D = RIVER.quay;

/** The ring's outer bank with its promenade, the island's wall, and the glass piers where the canal leaves. `plain` leaves out what shows only from close by. */
export function ring(k: Kit, r: Rng, plain: boolean): void {
  const undo = k.at(RIVER.x, 0, RIVER.z);
  const out = RIVER.outer;
  const from = -Math.PI / 2 + MOUTH_ANGLE;
  const arc = [72, {}, true, 'solid', from, from + Math.PI * 2 - MOUTH_ANGLE * 2] as const;
  const y = QUAY_Y - 0.02; // the canal's paving runs in over this one
  const wide = { drip: 50, base: 50 };
  k.lathe(
    'gunmetal',
    0,
    0,
    [
      [out, y],
      [out, BED],
    ],
    ...arc,
  );
  k.lathe(
    'champagneAluminium',
    0,
    0,
    [
      [out + 0.95, y],
      [out + 0.95, y + COPING],
      [out - 0.15, y + COPING],
      [out - 0.15, y - 0.1],
      [out, y - 0.1],
    ].map(([a, b]) => [a!, b!] as const),
    ...arc,
  );
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [out, WATER_Y + 1.84],
      [out - 0.3, WATER_Y + 1.84],
      [out - 0.3, WATER_Y + 1.5],
    ],
    ...arc,
  );
  k.lathe(
    'pavers',
    0,
    0,
    [
      [out + D, y],
      [out + 0.8, y],
    ],
    72,
    wide,
    ...(arc.slice(2) as [boolean, 'solid', number, number]),
  );
  k.lathe(
    'kerb',
    0,
    0,
    [
      [out + D + 0.3, -0.3],
      [out + D + 0.3, y + 0.04],
      [out + D - 0.2, y + 0.04],
    ],
    ...arc,
  );
  k.lathe(
    'gunmetal',
    0,
    0,
    [
      [ISLAND, BED],
      [ISLAND, 0.3],
    ],
    64,
  );
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [ISLAND, WATER_Y + 1.5],
      [ISLAND + 0.3, WATER_Y + 1.5],
      [ISLAND + 0.3, WATER_Y + 1.84],
      [ISLAND, WATER_Y + 1.84],
    ],
    64,
  );
  k.lathe(
    'champagneAluminium',
    0,
    0,
    [
      [ISLAND + 0.15, 0.2],
      [ISLAND + 0.15, 0.3 + COPING],
      [ISLAND - 0.95, 0.3 + COPING],
      [ISLAND - 0.95, 0.3],
    ],
    64,
  );
  const spot = (a: number, d: number, y0: number, f: () => void): void => {
    const back = k.at(Math.sin(a) * d, y0, Math.cos(a) * d, a);
    f();
    back();
  };
  for (const s of [-1, 1]) {
    // from the arc's end to the first length of the canal, and the pier that hides the joint
    const z = s * RIVER.half;
    const back = k.at((MOUTH - 120) / 2, 0, z, s > 0 ? 0 : Math.PI);
    k.box('gunmetal', 0, BED, 0.5, 8, QUAY_Y - BED, 1, { base: 0 }, 'tbsew');
    k.flat('solid', -3, 0.4, 3, 2.4, QUAY_Y, { surf: 'pavers' });
    back();
    pier(k, -121.6, z + s * 1.5);
  }
  const { r: R, n } = LAMPS.outer;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    if (atMouth(a, 2)) continue;
    spot(a, R, 0, () => standard(k, 0, 0, true));
  }
  // the road that takes the avenue's lanes round the water
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    if (!atMouth(a, 14)) {
      spot(a, out + D + 7.5, 0, () =>
        k.flat('solid', -2.2, -0.1, 2.2, 0.1, -0.16, { surf: 'marking' }),
      );
    }
  }
  if (!plain) dress(k, r, spot);
  undo();
}

/** Railings between the bridges' pylons, trees on the street side, and here and there a boat. */
function dress(
  k: Kit,
  r: Rng,
  spot: (a: number, d: number, y0: number, f: () => void) => void,
): void {
  const out = RIVER.outer;
  const { n } = LAMPS.outer;
  const posts = 300;
  for (let i = 0; i < posts; i++) {
    const a = ((i + 0.5) / posts) * Math.PI * 2;
    const off = Math.abs(((a / (Math.PI / 2)) % 1) - 0.5) * (Math.PI / 2) * out;
    if (off < 10) continue;
    for (const [d, y0] of [
      [out + 0.4, QUAY_Y],
      [ISLAND - 0.4, 0.3],
    ] as const) {
      if (d > out && atMouth(a, 3)) continue;
      const w = (d * Math.PI * 2) / posts + 0.05;
      spot(a, d, y0 + COPING, () => {
        k.box('greenSteel', 0, 0, 0, 0.11, 0.66, 0.11);
        k.box('bronze', 0, 0.62, 0, w, 0.09, 0.14, {}, '');
        k.box('greenSteel', 0, 0.24, 0, w, 0.05, 0.06, {}, '');
      });
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (atMouth(a, 6) || i % 10 === 5 || i % 10 === 0) continue;
    spot(a, out + 6.2, 0, () => plant(k, 0, 0, r));
  }
  for (const a of [0.42, 1.12, 2.1, 3.5, 5.15]) {
    spot(a, out - 3.2, 0, () => boat(k, 0, 0, r));
  }
}

/** Piers of matt black glass and bronze with a lantern, one on each side of the canal's mouth. */
function pier(k: Kit, x: number, z: number): void {
  k.box('mattBlackGlass', x, BED, z, 5, 4.9 - BED, 5, { drip: 0.4 });
  k.box('champagneAluminium', x, 4.9, z, 5.6, 0.6, 5.6, {}, '');
  k.box('mattBlackGlass', x, 5.5, z, 3.4, 5.5, 3.4, { drip: 0.3, lamps: 1.7 });
  k.box('champagneAluminium', x, 11, z, 4, 0.5, 4, {}, '');
  for (const d of [-1, 0, 1]) {
    k.box('bronze', x + d, 5.5, z, 0.2, 5.3, 3.8, {}, 'b');
    k.box('bronze', x, 5.5, z + d, 3.8, 5.3, 0.2, {}, 'b');
  }
  k.box('bronze', x, 11.5, z, 2, 1, 2);
  globe(k, x, 13.7, z, 1.25);
}
