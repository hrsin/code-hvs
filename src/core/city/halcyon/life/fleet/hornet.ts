import { Maker } from './maker';
import type { Detail, Shape } from './parts';

/** HORNET. A bike for one: rider lying over a long tank between two ringed repulsor discs. */
export function hornet(lod: Detail): Shape {
  const m = new Maker(lod);
  m.seams = [-0.5];
  m.wear = 0.3;
  m.skin(
    'paint',
    [
      { z: -1.0, y: 0.72, w: 0.07, t: 0.08, b: 0.12 },
      { z: -0.6, y: 0.76, w: 0.17, t: 0.2, b: 0.18 },
      { z: 0.0, y: 0.76, w: 0.19, t: 0.14, b: 0.2 },
      { z: 0.7, y: 0.78, w: 0.15, t: 0.12, b: 0.16 },
      { z: 1.35, y: 0.95, w: 0.07, t: 0.07, b: 0.07 },
    ],
    22,
  );
  // it hangs on two flat dishes, the rear one larger, each rimmed with light
  for (const [z, r, y] of [
    [-1.2, 0.34, 0.34],
    [1.05, 0.46, 0.3],
  ] as const) {
    m.upright(
      'dark',
      0,
      z,
      [
        [0, y - 0.05],
        [r * 0.7, y - 0.05],
        [r, y],
        [r, y + 0.07],
        [r * 0.6, y + 0.13],
        [0, y + 0.17],
      ],
      28,
    )
      .upright(
        'neon',
        0,
        z,
        [
          [r, y + 0.01],
          [r + 0.02, y + 0.02],
          [r + 0.02, y + 0.045],
          [r, y + 0.055],
        ],
        28,
      )
      .upright(
        'jet',
        0,
        z,
        [
          [0, y - 0.07],
          [r * 0.62, y - 0.07],
          [r * 0.66, y - 0.04],
        ],
        20,
      )
      .upright(
        'chrome',
        0,
        z,
        [
          [0.1, y + 0.14],
          [0.13, y + 0.16],
          [0.1, y + 0.26],
          [0, y + 0.27],
        ],
        14,
      );
  }
  m.pipe(
    'chrome',
    [
      [0.1, 0.42, -1.15],
      [0.13, 0.7, -0.95],
      [0.1, 0.95, -0.72],
    ],
    0.028,
    true,
  )
    .pipe(
      'chrome',
      [
        [0.05, 0.98, -0.72],
        [0.28, 1.03, -0.66],
        [0.36, 0.99, -0.52],
      ],
      0.02,
      true,
    )
    .pipe(
      'dark',
      [
        [0.12, 0.62, 0.3],
        [0.17, 0.45, 0.7],
        [0.16, 0.42, 1.05],
      ],
      0.045,
      true,
    )
    .box('dark', 0.26, 0.24, 0.5, 0, 0.5, 0.0);
  m.turned(
    'chrome',
    0.17,
    0.55,
    [
      [0.05, 0.3],
      [0.06, 0.9],
      [0.085, 1.5],
      [0.06, 1.5],
      [0, 1.4],
    ],
    14,
    true,
  )
    .turned(
      'tail',
      0.17,
      0.55,
      [
        [0.055, 1.42],
        [0, 1.52],
      ],
      10,
      true,
    )
    .ball('head', 0.1, 0, 0.88, -1.02, [1, 1, 0.6])
    .box('tail', 0.16, 0.05, 0.04, 0, 0.96, 1.4);
  // rider: torso down on the tank, arms to the bars, knees tucked
  m.skin(
    'inside',
    [
      { z: -0.32, y: 1.16, w: 0.16, t: 0.1, b: 0.1 },
      { z: -0.1, y: 1.14, w: 0.21, t: 0.13, b: 0.13 },
      { z: 0.35, y: 1.0, w: 0.17, t: 0.12, b: 0.12 },
      { z: 0.55, y: 0.94, w: 0.1, t: 0.08, b: 0.08 },
    ],
    14,
  )
    .ball('second', 0.14, 0, 1.3, -0.42, [0.95, 1, 1.12], false, 16)
    .box('glass', 0.2, 0.09, 0.08, 0, 1.3, -0.54);
  if (m.mid) {
    m.pipe(
      'inside',
      [
        [0.19, 1.15, -0.2],
        [0.33, 1.02, -0.35],
        [0.33, 1.0, -0.55],
      ],
      0.05,
      true,
      8,
    )
      .pipe(
        'inside',
        [
          [0.13, 0.94, 0.42],
          [0.25, 0.78, 0.0],
          [0.23, 0.5, 0.35],
        ],
        0.075,
        true,
        10,
      )
      .box('dark', 0.1, 0.09, 0.26, 0.23, 0.44, 0.28, true);
  }
  if (m.fine) {
    m.greeble(-0.1, 0.1, 0.62, -0.2, 0.25, 8, 3).box(
      'second',
      0.012,
      0.1,
      0.7,
      0.185,
      0.78,
      -0.2,
      true,
    );
  }
  return m.head(0, 0.88, -1.12, 1.4, false).tail(0, 0.6, 1.52, 1.1, false).done();
}
