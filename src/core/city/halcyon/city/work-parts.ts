import type { Kit } from './kit';

/** The Works: dense, rain-worn towers of brushed and black steel and heat-stained titanium, with their pipes and lifts on the outside. */

export const square = (w: number, d: number): [number, number][] => [
  [-w / 2, d / 2],
  [w / 2, d / 2],
  [w / 2, -d / 2],
  [-w / 2, -d / 2],
];

/** Pipe that climbs a wall at (x, z), held off it by brackets. */
export function riser(
  k: Kit,
  x: number,
  z: number,
  y0: number,
  y1: number,
  r: number,
  n = 6,
): void {
  k.lathe(
    'heatTitanium',
    x,
    z,
    [
      [r, y0],
      [r, y1],
    ],
    n,
    { drip: 2, base: 3 },
  );
  for (let y = y0 + 9; y < y1; y += 26) {
    k.lathe(
      'galvanised',
      x,
      z,
      [
        [r * 1.35, y],
        [r * 1.35, y + 0.9],
      ],
      n,
    );
  }
}

/** Outside lift: a dark shaft with a lit car part of the way up. */
export function lift(k: Kit, x: number, z: number, y1: number, at: number): void {
  k.box('blackSteel', x, 0, z, 4.4, y1, 3.6, { drip: 1 });
  k.box('galvanised', x, y1, z, 5.4, 3, 4.6);
  k.box('darkSteel', x, y1 * at, z, 4.8, 5, 4.2, { relief: 10 }, '', 'lamp');
}
