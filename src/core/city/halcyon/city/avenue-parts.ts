import { Kit, type P3 } from './kit';
import { CANYON, globe, standard, WALK } from './street';
import { tree } from './parts';
import type { Rng } from '../engine/rng';

export const R = CANYON - WALK;

export const HERALD_Z = -1500;

export function shelter(k: Kit, x: number, z: number, full: boolean): void {
  k.box('concrete', x, 0.22, z, 3, 0.04, 8.4); // thin, for people stand on it
  k.box('galvanised', x, 3.05, z, 3.4, 0.24, 9.4, {}, '');
  k.flat('lamp', x - 1, z - 4, x + 1, z + 4, 3.02, { relief: 1 }, false);
  if (full) {
    for (const e of [-3.8, 0, 3.8]) k.box('darkSteel', x + 1.2, 0.3, z + e, 0.12, 2.8, 0.12);
  }
  k.box('timber', x + 0.9, 0.7, z, 0.5, 0.1, 6);
}

export function kiosk(k: Kit, x: number, z: number): void {
  k.lathe(
    'greenSteel',
    x,
    z,
    [
      [1.4, 0.22],
      [1.4, 1.2],
      [1.3, 1.25],
      [1.3, 2.6],
      [1.7, 2.65],
      [1.7, 2.95],
      [1.0, 3.3],
      [0.2, 3.9],
    ],
    8,
    {},
    false,
  );
  k.lathe(
    'darkSteel',
    x,
    z,
    [
      [1.34, 1.5],
      [1.34, 2.4],
    ],
    8,
    { relief: 4 },
    false,
    'lamp',
  );
}

/** A stepped round of stone at the Herald's feet, with a ring road about it and eight lit pylons. */
export function plaza(rng: Rng, k: Kit, halos: P3[]): void {
  const back = k.at(0, 0, HERALD_Z);
  const gate = Math.asin((R + 1) / 110);
  const disc = (r0: number, r1: number, y: number, a0 = 0, a1 = Math.PI * 2) => {
    k.lathe(
      'pavers',
      0,
      0,
      [
        [r1, -0.2],
        [r1, y],
        [r0, y],
      ],
      a1 - a0 > 6 ? 64 : 28,
      { drip: 50, base: 50 },
      true,
      'solid',
      a0,
      a1,
    );
    k.lathe(
      'kerb',
      0,
      0,
      [
        [r1 + 0.3, -0.2],
        [r1 + 0.3, y + 0.04],
        [r1 - 0.2, y + 0.04],
      ],
      a1 - a0 > 6 ? 64 : 28,
      {},
      true,
      'solid',
      a0,
      a1,
    );
  };
  for (const [r, y] of [
    [83, 0.3],
    [78, 0.75],
    [76.6, 1.2],
    [75.2, 1.65],
  ] as const) {
    disc(58, r, y);
  }
  for (const [a, b] of [
    [gate, Math.PI - gate],
    [Math.PI + gate, Math.PI * 2 - gate],
  ] as const) {
    k.lathe(
      'pavers',
      0,
      0,
      [
        [136, 0.18],
        [108, 0.18],
      ],
      28,
      { drip: 50, base: 50 },
      true,
      'solid',
      a,
      b,
    );
    k.lathe(
      'kerb',
      0,
      0,
      [
        [108.4, 0.22],
        [108, 0.22],
        [108, -0.2],
      ],
      28,
      {},
      true,
      'solid',
      a,
      b,
    );
  }
  for (let i = 0; i < 72; i++) {
    const undo = k.at(0, 0, 0, (i / 72) * Math.PI * 2);
    k.flat('solid', -2.2, 95.4, 2.2, 95.6, 0, { surf: 'marking' });
    undo();
  }
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    const undo = k.at(Math.sin(a) * 80.6, 0.3, Math.cos(a) * 80.6);
    standard(k, 0, 0, i % 2 === 0);
    undo();
    halos.push([Math.sin(a) * 80.6, 6.8, HERALD_Z + Math.cos(a) * 80.6]);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const undo = k.at(Math.sin(a) * 71, 1.65, Math.cos(a) * 71, a);
    k.box('limestone', 0, 0, 0, 3.4, 1.8, 3.4);
    k.box('limestoneTrim', 0, 1.8, 0, 2.4, 13, 2.4, { lamps: 2.4 });
    k.box('bronze', 0, 14.8, 0, 2.9, 0.5, 2.9);
    k.lathe(
      'bronze',
      0,
      0,
      [
        [1.1, 15.3],
        [0.7, 17],
        [0.1, 19.5],
      ],
      8,
    );
    globe(k, 0, 16.4, 1.1, 0.5);
    undo();
    halos.push([Math.sin(a) * 71, 18, HERALD_Z + Math.cos(a) * 71]);
  }
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.25) / 20) * Math.PI * 2;
    const r = 114;
    if (Math.abs(Math.sin(a)) * r > R + 6) {
      tree(k, Math.sin(a) * r, 0.2, Math.cos(a) * r, rng.range(8, 11), rng);
    }
  }
  back();
}
