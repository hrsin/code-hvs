import type { Shape } from '../fleet/parts';
import { Maker } from '../fleet/maker';

export const CAR = 14.2;

/** A streamlined car that straddles its beam. The end cars carry a bullet nose; `y` = 0 is the top of the beam. */
export function carriage(end: boolean): Shape {
  const m = new Maker(1);
  const h = CAR / 2 - 0.25;
  const y = 1.75;
  m.seams = [-3.6, -1.2, 1.2, 3.6];
  m.wear = 0.1;
  m.blackout = true;
  m.skin(
    'paint',
    end
      ? [
          { z: -h, y: 1.2, w: 0.25, t: 0.2, b: 0.25 },
          { z: -h + 0.5, y: 1.3, w: 0.85, t: 0.7, b: 0.75, n: 2.4 },
          { z: -h + 1.9, y: 1.55, w: 1.36, t: 1.3, b: 1.3, n: 3.2 },
          { z: -h + 3.6, y, w: 1.5, t: 1.5, b: 1.6, n: 4.4 },
          { z: 2, y, w: 1.5, t: 1.52, b: 1.6, n: 4.8 },
          { z: h, y, w: 1.44, t: 1.44, b: 1.54, n: 4.8 },
        ]
      : [
          { z: -h, y, w: 1.44, t: 1.44, b: 1.54, n: 4.8 },
          { z: 0, y, w: 1.5, t: 1.52, b: 1.6, n: 4.8 },
          { z: h, y, w: 1.44, t: 1.44, b: 1.54, n: 4.8 },
        ],
    40,
  );
  const z0 = end ? -h + 3.4 : -h + 0.7;
  const n = end ? 6 : 8;
  const w = (h - 0.7 - z0) / n;
  for (let i = 0; i < n; i++) {
    m.box('lit', 0.05, 0.82, w * 0.84, 1.49, 2.15, z0 + (i + 0.5) * w, true);
  }
  m.box('second', 0.05, 0.42, h - 0.4 - z0, 1.5, 1.2, (h - 0.4 + z0) / 2, true)
    .box('chrome', 0.06, 0.05, h - 0.4 - z0, 1.505, 1.45, (h - 0.4 + z0) / 2, true)
    .box('neon', 0.05, 0.05, h - 0.4 - z0, 1.505, 0.94, (h - 0.4 + z0) / 2, true);
  m.box('dark', 0.42, 1.5, h * 1.5, 1.02, -0.62, end ? 0.6 : 0, true);
  if (end) {
    m.skin(
      'glass',
      [
        { z: -h + 0.9, y: 1.72, w: 0.86, t: 0.38, b: 0.3, n: 2.6 },
        { z: -h + 1.9, y: 1.95, w: 1.33, t: 0.72, b: 0.36, n: 3 },
        { z: -h + 3.2, y: 2.15, w: 1.49, t: 0.62, b: 0.4, n: 4 },
      ],
      28,
    )
      .ball('head', 0.2, 0.62, 1.16, -h + 0.55, [1, 1, 0.6], true)
      .ring('chrome', 0.23, 0.04, 0.62, 1.16, -h + 0.5, true)
      .plate(
        'second',
        [
          [-h + 2.6, 3.1],
          [0.5, 3.75],
          [h - 0.6, 3.6],
          [h - 0.6, 3.1],
        ],
        0.12,
        0,
        true,
      );
  } else m.box('dark', 1.1, 0.35, 5, 0, 3.35, 0);
  m.box('dark', 1.8, 1.9, 0.6, 0, 1.75, h + 0.1);
  return m.done();
}
