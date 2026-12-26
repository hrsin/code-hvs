import { Maker } from './maker';
import type { Detail, Shape } from './parts';

/** DUSTER. A sun-bleached open skiff: a tub slung between two long booms, one big caged fan behind, and somebody's luggage. */
export function duster(lod: Detail): Shape {
  const m = new Maker(lod);
  m.seams = [-2.2, -1.0, 0.4, 1.7];
  m.wear = 0.75;
  for (const x of [1.12]) {
    m.folded('paint', [
      {
        z: -1.9,
        p: [
          [0, 0.3],
          [0.5, 0.3],
          [0.62, 0.5],
          [0.5, 0.62],
          [0, 0.66],
        ],
      },
      {
        z: -0.6,
        p: [
          [0, 0.2],
          [0.72, 0.2],
          [0.82, 0.5],
          [0.72, 0.78],
          [0, 0.74],
        ],
      },
      {
        z: 1.4,
        p: [
          [0, 0.2],
          [0.72, 0.2],
          [0.82, 0.52],
          [0.7, 0.84],
          [0, 0.78],
        ],
      },
      {
        z: 2.0,
        p: [
          [0, 0.3],
          [0.55, 0.3],
          [0.62, 0.52],
          [0.5, 0.76],
          [0, 0.78],
        ],
      },
    ]);
    m.skin(
      'paint',
      [
        { z: -3.6, x, y: 0.42, w: 0.05, t: 0.05, b: 0.05 },
        { z: -3.3, x, y: 0.42, w: 0.15, t: 0.13, b: 0.12, n: 3 },
        { z: -1.5, x, y: 0.44, w: 0.2, t: 0.2, b: 0.18, n: 3.4 },
        { z: 1.4, x, y: 0.46, w: 0.23, t: 0.24, b: 0.2, n: 3.4 },
        { z: 2.6, x, y: 0.46, w: 0.17, t: 0.18, b: 0.14, n: 3 },
      ],
      18,
      true,
    )
      .turned(
        'dark',
        x,
        0.46,
        [
          [0.14, 2.55],
          [0.17, 2.75],
          [0.13, 3.0],
          [0.1, 3.0],
          [0, 2.9],
        ],
        16,
        true,
      )
      .turned(
        'tail',
        x,
        0.46,
        [
          [0.1, 2.92],
          [0.06, 3.02],
          [0, 3.05],
        ],
        12,
        true,
      );
    m.skin(
      'second',
      [
        { z: -2.5, x, y: 0.44, w: 0.195, t: 0.19, b: 0.17, n: 3.2 },
        { z: -2.0, x, y: 0.44, w: 0.205, t: 0.205, b: 0.185, n: 3.3 },
      ],
      18,
      true,
    );
  }
  for (const z of [-0.9, 1.0]) m.box('dark', 2.2, 0.07, 0.24, 0, 0.42, z);
  m.box('dark', 0.5, 0.05, 0.16, 0.8, 0.5, -2.2, true, 0, 0, 0.5);
  // open cockpit, raked screen, riders
  m.box('inside', 1.16, 0.06, 1.7, 0, 0.79, 0.2)
    .box('paint', 0.1, 0.16, 1.9, 0.66, 0.86, 0.2, true)
    .box('inside', 1.1, 0.5, 0.14, 0, 1.0, 0.75, false, -0.2)
    .box('paint', 1.3, 0.2, 0.3, 0, 0.84, -0.85, false, 0.3)
    .box('glass', 1.16, 0.4, 0.025, 0, 1.08, -0.72, false, 0.75);
  if (m.mid) {
    m.rider(-0.3, 1.02, 0.45, 'helmet')
      .rider(0.3, 1.02, 0.45, 'hair')
      .pipe(
        'chrome',
        [
          [-0.62, 0.92, -0.62],
          [-0.58, 1.24, -0.5],
          [0.58, 1.24, -0.5],
          [0.62, 0.92, -0.62],
        ],
        0.02,
      );
  }
  // the fan in its cage
  const fy = 1.05;
  const fz = 1.75;
  m.ring('second', 0.62, 0.07, 0, fy, fz)
    .ring('dark', 0.5, 0.02, 0, fy, fz + 0.16)
    .turned(
      'chrome',
      0,
      fy,
      [
        [0, fz - 0.3],
        [0.1, fz - 0.2],
        [0.16, fz],
        [0.14, fz + 0.3],
        [0, fz + 0.42],
      ],
      18,
    );
  for (let i = 0; i < (m.mid ? 7 : 3); i++) {
    const a = (i / 7) * Math.PI * 2;
    m.box('dark', 0.13, 0.5, 0.025, Math.sin(a) * 0.36, fy + Math.cos(a) * 0.36, fz, false, 0, -a);
  }
  m.box('dark', 0.08, 0.5, 0.2, 0.42, 0.75, fz, true, 0, 0.3);
  // nose lamps mismatched, repulsor plates, kit strapped on wherever it fits
  m.ball('head', 0.13, 1.12, 0.5, -3.32, [1, 1, 0.6], true).ring(
    'dark',
    0.145,
    0.03,
    1.12,
    0.5,
    -3.33,
    true,
  );
  for (const z of [-2.3, 1.7]) m.box('jet', 0.26, 0.04, 0.7, 1.12, 0.23, z, true);
  if (m.fine) {
    m.greeble(-0.5, 0.5, 0.66, -1.75, -1.05, 26, 11)
      .greeble(0.98, 1.26, 0.66, -0.9, 1.3, 14, 19, true)
      .box('inside', 0.5, 0.3, 0.34, 0.2, 0.98, 1.2)
      .box('second', 0.34, 0.22, 0.3, -0.28, 0.94, 1.2, false, 0, 0, 0.3);
    m.turned(
      'second',
      -0.75,
      0.92,
      [
        [0, 0.9],
        [0.12, 0.9],
        [0.12, 1.5],
        [0, 1.5],
      ],
      14,
    );
    m.pipe(
      'dark',
      [
        [1.12, 0.66, 1.2],
        [0.9, 0.9, 1.5],
        [0.55, 0.8, 1.65],
      ],
      0.035,
      true,
    )
      .pipe(
        'second',
        [
          [0.6, 0.7, -1.5],
          [0.85, 0.75, -1.9],
          [1.1, 0.64, -2.1],
        ],
        0.02,
        true,
      )
      .pipe(
        'dark',
        [
          [-0.62, 0.95, 1.05],
          [-0.64, 1.9, 1.1],
          [-0.6, 2.35, 1.2],
        ],
        0.01,
      )
      .box('chrome', 0.06, 0.02, 0.6, 1.12, 0.66, -1.6, true);
    m.plate(
      'second',
      [
        [1.9, 0.6],
        [2.9, 1.15],
        [3.05, 1.12],
        [2.7, 0.55],
      ],
      0.03,
      1.2,
      true,
      true,
    );
  }
  return m.head(1.12, 0.5, -3.45, 1.8).tail(1.12, 0.46, 3.05, 1.5).done();
}
