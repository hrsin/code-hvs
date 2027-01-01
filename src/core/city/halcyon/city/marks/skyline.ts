import type { Kit } from '../kit';
import { drumsOver } from '../designs4';
import { SKINS } from '../skins';
import { Rng } from '../../engine/rng';
import { globe } from '../street';
import { garden, port, tube } from '../form-parts';
import { portal } from './portal';

export const HERALD = { at: [0, 640, -1500], h: 350 } as const;

export const IVORY = { x: -165, z: 860 } as const;

/** Storeys of the tower's wall that its portals take out: its windows then go on in step with those beside them. */
const STOREYS = 28;
const STOREY = (556 * 0.46) / 66;

/** The tower the Herald stands on, with a portal to the south and one to the north where the metro runs in (marks/hall.ts). */
export function heraldTower(k: Kit, shut = false): void {
  const back = k.at(0, 0, HERALD.at[2]);
  drumsOver(
    k,
    {
      w: 128,
      d: 128,
      h: 556,
      skin: SKINS.stream,
      crown: 'galvanised',
      steps: 4,
      mast: false,
      rng: new Rng(3),
      lod: 1,
    },
    (sine) => (Math.abs(sine) > 0.95 ? STOREYS * STOREY : 0),
  );
  for (const turn of [0, Math.PI]) {
    const undo = k.at(0, 0, 0, turn);
    portal(k, shut);
    undo();
  }
  back();
}

/** The Ivory Tower: pale satin aluminium that tapers to a needle, with rounded shoulders, rows of portholes and a garden partway up. */
export function ivoryTower(k: Kit): void {
  const back = k.at(IVORY.x, 0, IVORY.z);
  const rng = new Rng(19);
  const shoulder = (r0: number, r1: number, y: number, h: number): [number, number][] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 7) * Math.PI * 0.5;
      return [r1 + (r0 - r1) * Math.cos(a), y + h * Math.sin(a)];
    });
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [35, 0],
      [35, 7],
      [33, 8],
      [31, 90],
      [29.5, 226],
    ],
    44,
    { base: 0 },
  );
  k.lathe('satinAluminium', 0, 0, shoulder(29.5, 21, 226, 16), 44, { drip: 1 });
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [21, 242],
      [19.5, 330],
    ],
    44,
    { drip: 1, base: 0 },
  );
  k.lathe('satinAluminium', 0, 0, shoulder(19.5, 12.5, 330, 13), 44, { drip: 1 });
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [12.5, 343],
      [11.4, 398],
    ],
    36,
    { drip: 1 },
  );
  k.lathe('satinAluminium', 0, 0, shoulder(11.4, 4, 398, 15), 36, { drip: 1 });
  k.lathe(
    'gold',
    0,
    0,
    [
      [4.2, 412],
      [4.2, 414],
      [2, 416],
      [1.5, 436],
      [2.6, 437],
      [2.6, 438.4],
      [1.1, 440],
      [0.75, 464],
      [0.3, 482],
      [0.05, 484],
    ],
    14,
  );
  globe(k, 0, 427, 0, 2.6);
  // tall stepped windows in ranks, with a shaft of plain metal between each pair; one ring of portholes under each shoulder
  for (const [y0, y1, step, n, r] of [
    [16, 204, 11.6, 14, (y: number) => 33 - (y / 226) * 3.4],
    [252, 316, 11.2, 10, (y: number) => 21 - ((y - 242) / 88) * 1.5],
    [349, 388, 10.4, 6, (y: number) => 12.5 - ((y - 343) / 55) * 1.1],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      for (const e of [-1, 1]) {
        const u = k.at(0, 0, 0, a + (e * 1.75) / r(y0));
        k.box('gold', 0, y0 - 2.4, r(y0) + 0.16, 0.24, y1 - y0 + 6, 0.5, {}, '');
        u();
      }
      for (let y = y0; y < y1; y += step) {
        const u = k.at(0, 0, 0, a);
        const R = r(y + 4) + 0.12;
        const lit = rng.chance(0.4);
        k.box('bronze', 0, y, R, 2.7, 7.6, 0.44, { drip: 0.4 }, '');
        k.box('bronze', 0, y + 7.6, R, 1.7, 0.9, 0.4, {}, '');
        for (const x of [-0.62, 0.62]) {
          for (let q = 0; q < 3; q++) {
            k.wall(
              lit && (q || rng.chance(0.7)) ? 'lamp' : 'solid',
              [x - 0.5, y + 0.45 + q * 2.36, R + 0.24],
              [1, 0, 0],
              [0, 0, 1],
              1,
              2.1,
              { surf: 'smoked', relief: lit ? 4 : 0, seedA: rng.int(0, 200) },
            );
          }
        }
        k.box('satinAluminium', 0, y - 1.5, R + 0.1, 3.3, 0.7, 0.9, { drip: 0.2 });
        u();
      }
    }
  }
  for (const [y, n, R] of [
    [219, 22, 29.8],
    [324, 16, 19.7],
    [394, 10, 11.6],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const u = k.at(0, 0, 0, ((i + 0.5) / n) * Math.PI * 2);
      port(k, 0, y, R + 0.4, 0.7, 0.9, 1.25, 12, 'bronze');
      port(k, 0, y, R + 0.14, 0, 0, 0.95, 10, 'smoked', 'lamp', 4);
      u();
    }
  }
  // the terrace: a saucer of garden held on gilded brackets
  const Y = 242;
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [22, Y - 6],
      [38, Y + 1],
      [38.6, Y + 2],
      [38.6, Y + 3.4],
      [37.8, Y + 3.4],
      [37.8, Y + 2.2],
    ],
    48,
    { drip: 0.4 },
  );
  k.lathe(
    'grass',
    0,
    0,
    [
      [37.8, Y + 2.3],
      [20, Y + 2.3],
    ],
    40,
  );
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    garden(k, s * 31, Y + 2.3, c * 31, 7, 7, 0.5, 1, rng, i % 3 ? 1 : 2);
    tube(k, [s * 28, Y - 22, c * 28], [s * 36, Y, c * 36], 0.7, 'gold', 6);
    k.box('darkSteel', s * 38.2, Y + 3.4, c * 38.2, 0.6, 0.5, 0.6, { relief: 1 }, '', 'lamp');
  }
  for (const y of [8, 226, 330, 398]) {
    k.lathe(
      'gold',
      0,
      0,
      [
        [(y < 100 ? 33 : y < 300 ? 29.5 : y < 380 ? 19.5 : 11.4) + 0.2, y - 1],
        [(y < 100 ? 33 : y < 300 ? 29.5 : y < 380 ? 19.5 : 11.4) + 0.9, y - 0.4],
        [(y < 100 ? 33 : y < 300 ? 29.5 : y < 380 ? 19.5 : 11.4) + 0.2, y + 0.4],
      ],
      40,
    );
  }
  back();
}
