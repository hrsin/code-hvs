import { Maker } from './maker';

/** Hull and cabin. */
export function cometHull(m: Maker, y: number): void {
  m.skin(
    'paint',
    [
      { z: -3.5, y, w: 0.13, t: 0.12, b: 0.12 },
      { z: -3.0, y, w: 0.3, t: 0.26, b: 0.24 },
      { z: -2.1, y, w: 0.56, t: 0.4, b: 0.36, n: 2.2 },
      { z: -1.0, y, w: 0.74, t: 0.42, b: 0.42, n: 2.4 },
      { z: 0.4, y, w: 0.8, t: 0.4, b: 0.44, n: 2.5 },
      { z: 1.6, y, w: 0.7, t: 0.46, b: 0.4, n: 2.3 },
      { z: 2.6, y, w: 0.46, t: 0.4, b: 0.3 },
      { z: 3.2, y, w: 0.3, t: 0.26, b: 0.22 },
    ],
    44,
  );
  // pale saddle over the back deck, like a painted aeroplane
  if (m.mid) {
    m.skin(
      'second',
      [
        { z: 1.0, y, w: 0.76, t: 0.45, b: 0.1, n: 2.4 },
        { z: 1.6, y, w: 0.712, t: 0.475, b: 0.1, n: 2.3 },
        { z: 2.6, y, w: 0.472, t: 0.415, b: 0.1 },
        { z: 3.1, y, w: 0.33, t: 0.29, b: 0.1 },
      ],
      20,
      false,
      18,
      162,
    );
  }
  m.turned(
    'chrome',
    0,
    y,
    [
      [0, -4.35],
      [0.035, -4.32],
      [0.045, -4.27],
      [0.018, -4.2],
      [0.02, -3.85],
      [0.07, -3.8],
      [0.075, -3.72],
      [0.05, -3.7],
      [0.06, -3.62],
      [0.14, -3.6],
      [0.145, -3.5],
      [0.1, -3.48],
      [0.12, -3.44],
      [0.19, -3.42],
      [0.195, -3.3],
      [0, -3.3],
    ],
    24,
  );
  // canopy: a glass bubble in a chrome collar with one hoop
  m.skin(
    'glass',
    [
      { z: -1.5, y: 0.9, w: 0.1, t: 0.02, b: 0.06 },
      { z: -1.2, y: 0.9, w: 0.42, t: 0.3, b: 0.06 },
      { z: -0.5, y: 0.9, w: 0.58, t: 0.56, b: 0.06 },
      { z: 0.3, y: 0.9, w: 0.57, t: 0.55, b: 0.06 },
      { z: 0.95, y: 0.92, w: 0.4, t: 0.3, b: 0.06 },
      { z: 1.25, y: 0.94, w: 0.1, t: 0.02, b: 0.06 },
    ],
    30,
  );
  if (m.mid) {
    const hoop = (z: number, w: number, h: number) =>
      m.pipe(
        'chrome',
        Array.from({ length: 11 }, (_, i) => {
          const a = (i / 10) * Math.PI;
          return [Math.cos(a) * w, 0.9 + Math.sin(a) * h, z] as [number, number, number];
        }),
        0.018,
        false,
        40,
      );
    hoop(0.35, 0.58, 0.56);
    m.pipe(
      'chrome',
      [
        [0.02, 0.9, -1.55],
        [0.44, 0.9, -1.2],
        [0.6, 0.9, -0.5],
        [0.6, 0.9, 0.3],
        [0.42, 0.92, 0.95],
        [0.02, 0.94, 1.3],
      ],
      0.03,
      true,
      50,
    );
  }
}
