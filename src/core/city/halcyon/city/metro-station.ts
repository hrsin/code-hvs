import type { Kit } from './kit';
import { globe } from './street';

/** Height of the beams' tops, all over the network. */
export const Y = 22;
/** Height of a platform above the beams. */
export const PLATFORM = 0.95;
/** Length of an island platform. */
const L = 62;
const TOP = 5.6;

/** An island platform under a copper vault, with a stepped tower of matt black glass at each end that holds the stairs. */
export function island(k: Kit): void {
  const back = k.at(0, Y, 0);
  k.box('gunmetal', 0, -0.9, 0, 10.4, PLATFORM + 0.9, L, { drip: 0.3 }, '');
  k.flat('solid', -4.7, -L / 2, 4.7, L / 2, PLATFORM + 0.01, { surf: 'pavers' });
  for (const e of [-1, 1]) {
    k.box('hazard', e * 4.95, PLATFORM, 0, 0.35, 0.02, L, {});
    k.box('bronze', e * 5.25, 0.2, 0, 0.16, 0.5, L, {}, '');
    k.box('gunmetal', e * 2.4, -2.4, 0, 1, 1.5, L, {}, '');
  }
  for (let i = 0; i < 7; i++) {
    const q = -25.5 + i * 8.5;
    k.lathe(
      'greenSteel',
      0,
      q,
      [
        [0.34, PLATFORM],
        [0.34, 1.35],
        [0.17, 1.6],
        [0.14, TOP - 0.5],
        [0.4, TOP],
      ],
      8,
      {},
    );
    for (const e of [-1, 1]) {
      k.box('greenSteel', e * 2.4, TOP - 0.25, q, 4.8, 0.22, 0.24, {}, '');
      if (i < 6) k.box('timber', e * 0.55, PLATFORM + 0.42, q + 4.2, 0.55, 0.08, 3.4, {}, '');
    }
    if (i < 6) k.box('darkSteel', 0, PLATFORM, q + 4.2, 0.5, 0.42, 3, {});
  }
  vault(k);
  for (const e of [-1, 1]) {
    k.flat(
      'lamp',
      e * 2.3 - 0.14,
      -L / 2 + 3,
      e * 2.3 + 0.14,
      L / 2 - 3,
      TOP + 1.15,
      { relief: 1 },
      false,
    );
    k.box('bronze', e * 5.55, TOP + 0.25, 0, 0.22, 0.5, L - 3.6, {}, '');
    tower(k, e * (L / 2 + 0.6));
  }
  back();
}

function vault(k: Kit): void {
  const n = 10;
  const Z = L / 2 - 2;
  const roof = (a: number): readonly [number, number] => [
    Math.sin(a) * 5.7,
    TOP + 1.9 * Math.cos(a) ** 0.8 - 0.1,
  ];
  for (let i = 0; i < n; i++) {
    const [x0, y0] = roof(-1.35 + (2.7 * i) / n);
    const [x1, y1] = roof(-1.35 + (2.7 * (i + 1)) / n);
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / l;
    const ny = (x1 - x0) / l;
    k.quad('solid', [x0, y0, Z], [x1, y1, Z], [x1, y1, -Z], [x0, y0, -Z], [nx, ny, 0], {
      surf: 'copper',
    });
    const [u, v] = [y0 - 0.12, y1 - 0.12];
    k.quad('solid', [x1, v, Z], [x0, u, Z], [x0, u, -Z], [x1, v, -Z], [-nx, -ny, 0], {
      surf: 'champagneAluminium',
    });
  }
}

/** The stairs: a shaft of matt black glass between bronze fins, in three steps. */
function tower(k: Kit, z: number): void {
  const back = k.at(0, 0, z);
  k.box('gunmetal', 0, -Y, 0, 6.8, 1.6, 4.4, { base: 0 });
  k.box('mattBlackGlass', 0, -Y + 1.6, 0, 6, Y + 5.4, 3.6, { base: 0 });
  for (const x of [-3, -1, 1, 3]) k.box('bronze', x, -Y + 1.6, 0, 0.26, Y + 5.9, 4, {});
  for (const x of [-2, 0, 2]) {
    for (const s of [-1, 1]) {
      k.box('darkSteel', x, -Y + 3, s * 1.82, 0.5, Y + 2.5, 0.06, { relief: 11 }, 'tb', 'lamp');
    }
  }
  k.box('polishedTitanium', 0, 7, 0, 6.5, 0.5, 4.1, {}, '');
  k.box('mattBlackGlass', 0, 7.5, 0, 4.4, 4.9, 2.9, {});
  for (const x of [-2.2, 2.2]) k.box('bronze', x, 7.5, 0, 0.26, 5.3, 3.2, {});
  k.box('polishedTitanium', 0, 12.4, 0, 4.9, 0.5, 3.3, {}, '');
  k.box('bronze', 0, 12.9, 0, 3, 2.1, 2.2, {});
  k.lathe(
    'brass',
    0,
    0,
    [
      [0.5, 15],
      [0.32, 17],
      [0.08, 20],
    ],
    8,
    {},
  );
  back();
}

/** What marks the last station of a line: a pair of tall masts with a ring of lamps over the platform's far end. */
export function terminus(k: Kit): void {
  const back = k.at(0, Y, 0);
  for (const e of [-1, 1]) {
    const z = e * (L / 2 + 0.6);
    k.lathe(
      'bronze',
      0,
      z,
      [
        [1.5, 12.4],
        [1.5, 14.6],
        [0.9, 15.4],
        [0.55, 30],
        [0.9, 30.4],
        [0.9, 31.2],
        [0.3, 31.6],
      ],
      10,
    );
    for (const [y, r] of [
      [20, 3.2],
      [24, 2.5],
      [28, 1.8],
    ] as const) {
      k.lathe(
        'brass',
        0,
        z,
        [
          [r - 0.5, y],
          [r, y],
          [r + 0.12, y + 0.35],
          [r, y + 0.7],
          [r - 0.5, y + 0.7],
        ],
        20,
      );
      k.lathe(
        'darkSteel',
        0,
        z,
        [
          [r + 0.14, y + 0.18],
          [r + 0.14, y + 0.52],
        ],
        20,
        { relief: 3 },
        true,
        'lamp',
      );
      for (const a of [0, 1, 2, 3]) {
        const undo = k.at(0, 0, z, (a * Math.PI) / 2);
        k.box('bronze', 0, y + 0.2, r / 2, 0.14, 0.3, r, {}, '');
        undo();
      }
    }
    globe(k, 0, 32.6, z, 1.1);
  }
  back();
}
