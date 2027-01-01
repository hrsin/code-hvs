import type { Rng } from '../../engine/rng';
import { face, tube } from '../form-parts';
import type { Kit, P3 } from '../kit';
import { HALL, NETWORK } from '../metro-plan';
import { PLATFORM, Y } from '../metro-station';
import { planter } from '../parts';
import { globe } from '../street';
import { around, ROOM } from './hall-plan';
import { clock } from './portal';

const { foot: FOOT, rise, floor } = ROOM;
const DECK = Y + PLATFORM;

/** A sun of brass let into a floor: two rings, and rays between them. */
export function sun(k: Kit, y: number, r0: number, r1: number, rays: number): void {
  for (const r of [r0, r1]) {
    k.lathe(
      'brass',
      0,
      0,
      [
        [r + 0.4, y],
        [r, y],
      ],
      48,
      { drip: 50, base: 50 },
    );
  }
  for (let i = 0; i < rays; i++) {
    const a = ((i + 0.5) / rays) * Math.PI * 2;
    const p = (r: number, e: number): P3 => {
      const [x, , z] = around(r, y, a);
      const w = (0.05 + 0.012 * r) * e;
      return [x + Math.cos(a) * w, y + 0.005, z - Math.sin(a) * w];
    };
    face(k, p(r0 + 0.4, -1), p(r0 + 0.4, 1), p(r1, 1), p(r1, -1), [0, 1, 0], { surf: 'brass' });
  }
}

/** The round platform between the two beams, its edge a little inside them, on a ring of fluted columns. */
export function platform(k: Kit, rng: Rng): void {
  // half its width at each step along it, taken from the beam as it really runs
  const edge = NETWORK.points
    .filter(([x, z]) => x > 9.5 && Math.abs(z - HALL.z) < 50 && x < 60)
    .map(([x, z]) => [x, z - HALL.z] as const)
    .sort((a, b) => a[1] - b[1]);
  const rows = edge.filter((_, i) => i % 3 === 0 || i === edge.length - 1);
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1]!, rows[i]!];
    const slant = Math.hypot(b[0] - a[0], b[1] - a[1]) / (b[1] - a[1]);
    const w = (x: number, d: number): number => x - d * slant;
    const c = (e: number, d: number, y: number): [P3, P3] => [
      [e * w(a[0], d), y, a[1]],
      [e * w(b[0], d), y, b[1]],
    ];
    const strip = (
      e0: number,
      d0: number,
      e1: number,
      d1: number,
      y: number,
      up: number,
      surf: 'smoked' | 'hazard' | 'blackSteel' | 'brass',
    ): void => {
      const [p, q] = c(e0, d0, y);
      const [s, t] = c(e1, d1, y);
      face(k, p, q, t, s, [0, up, 0], { surf, ao: up > 0 ? [1, 1] : [0.6, 0.6] });
    };
    strip(-1, 1.75, 1, 1.75, DECK, 1, 'smoked');
    strip(-1, 1.75, 1, 1.75, DECK - 1.6, -1, 'blackSteel');
    for (const e of [-1, 1]) {
      strip(e, 1.95, e, 2.3, DECK + 0.02, 1, 'hazard');
      const [p, q] = c(e, 1.75, DECK - 1.6);
      const [s, t] = c(e, 1.75, DECK);
      face(k, p, q, t, s, [e, 0, 0], { surf: 'brass' });
    }
  }
  for (const e of [-1, 1]) {
    const [x, z] = rows[e < 0 ? 0 : rows.length - 1]!;
    k.box('brass', 0, DECK - 1.6, z, (x - 1.75) * 2, 2.6, 0.3, {}, '');
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const [x, , z] = around(21, 0, a);
    k.lathe(
      'blackSteel',
      x,
      z,
      [
        [1.5, floor],
        [1.5, floor + 1],
        [0.95, floor + 1.4],
        [0.8, 15],
        [2.9, DECK - 1.6],
      ],
      12,
      { drip: 0.4 },
      false,
    );
    k.lathe(
      'brass',
      x,
      z,
      [
        [1.3, 14.4],
        [1.3, 15],
        [0.9, 15.2],
      ],
      12,
    );
    k.lathe(
      'darkSteel',
      x,
      z,
      [
        [1.05, 13.4],
        [1.05, 14],
      ],
      12,
      { relief: 14 },
      true,
      'lamp',
    );
  }
  core(k);
  sun(k, DECK + 0.02, 6, 13, 16);
  sun(k, DECK + 0.02, 15, 25.5, 32);
  // light in the ceiling over the concourse
  for (const r of [12, 29]) {
    k.lathe(
      'darkSteel',
      0,
      0,
      [
        [r, DECK - 1.63],
        [r + 0.5, DECK - 1.63],
      ],
      40,
      { relief: 14 },
      true,
      'lamp',
    );
  }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) planter(k, e * 17, DECK, s * 8, 2.4, 6, rng, 0.7);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const [x, , z] = around(34.5, 0, a);
    planter(k, x, floor, z, 4, 4, rng, 0.8);
  }
}

/** The stairs' drum in the middle, and the clock tower that stands on it. */
function core(k: Kit): void {
  k.lathe(
    'smoked',
    0,
    0,
    [
      [7, floor],
      [7, DECK - 1.6],
    ],
    24,
    { base: 0 },
  );
  for (let i = 0; i < 12; i++) {
    const undo = k.at(0, 0, 0, (i / 12) * Math.PI * 2);
    k.box('brass', 0, floor, 7, 0.36, DECK - 3.2, 0.5, {}, 'b');
    k.box('darkSteel', 1.8, floor + 1, 6.85, 1.3, DECK - 6, 0.3, { relief: 13 }, 'tb', 'lamp');
    undo();
  }
  k.lathe(
    'blackSteel',
    0,
    0,
    [
      [4.4, DECK],
      [4.4, DECK + 1],
      [3.2, DECK + 1.2],
      [2.6, DECK + 5],
      [2.2, 42],
      [3.6, 43.5],
    ],
    8,
    { drip: 0.4 },
    false,
  );
  k.box('blackSteel', 0, 43.5, 0, 7.4, 7.4, 7.4, {}, '');
  k.box('brass', 0, 43.2, 0, 8, 0.5, 8, {}, '');
  k.box('brass', 0, 50.7, 0, 8, 0.6, 8, {}, '');
  for (let i = 0; i < 4; i++) {
    const undo = k.at(0, 0, 0, (i * Math.PI) / 2);
    clock(k, 0, 47.2, 4.1, 3.2, 13);
    k.box('brass', 0, DECK + 5, 2.5, 0.3, 14, 0.5, {}, 'b');
    undo();
  }
  k.lathe(
    'brass',
    0,
    0,
    [
      [3, 51.3],
      [2.2, 52.6],
      [1.2, 53.2],
      [0.5, 55],
    ],
    16,
  );
  globe(k, 0, 56.4, 0, 1.6, 14);
}

/** A great lamp of three rings, hung from the crown. */
export function lamps(k: Kit): void {
  for (const [r, y] of [
    [17, 82],
    [12, 77],
    [7, 72],
  ] as const) {
    k.lathe(
      'brass',
      0,
      0,
      [
        [r - 0.5, y + 1.1],
        [r - 0.5, y],
        [r + 0.5, y],
        [r + 0.5, y + 1.1],
        [r - 0.5, y + 1.1],
      ],
      40,
    );
    k.lathe(
      'darkSteel',
      0,
      0,
      [
        [r + 0.53, y + 0.2],
        [r + 0.53, y + 0.9],
      ],
      40,
      { relief: 14 },
      true,
      'lamp',
    );
    k.lathe(
      'darkSteel',
      0,
      0,
      [
        [r + 0.35, y - 0.03],
        [r - 0.35, y - 0.03],
      ]
        .reverse()
        .map(([a, b]) => [a!, b!] as const),
      40,
      { relief: 14 },
      true,
      'lamp',
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      tube(k, around(r, y + 1, a), around(5, FOOT + rise - 3, a), 0.09, 'brass', 3);
    }
  }
}
