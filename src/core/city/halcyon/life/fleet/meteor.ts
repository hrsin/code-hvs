import { carParts } from '../cruiser-shape';
import { Maker } from './maker';
import type { Detail, Part, Shape, V3 } from './parts';
/**
 * METEOR. The car that leads the way, and the one visitors will fly: the finned cruiser's long hood, swelling wings and wraparound glass,
 * rebuilt as a hot rod with a turbine on the back deck, cooling coils, rocket bells and side pipes.
 */
export function meteor(lod: Detail): Shape {
  const m = new Maker(lod);
  m.seams = [-1.25, 0.1, 1.35];
  m.wear = 0.2;
  m.tag = [0, 0.36, 3.05];
  for (const [k, g] of Object.entries(carParts([1, 0.22, 0.08][lod]!))) {
    m.add((k === 'roof' ? 'second' : k) as Part, g);
  }
  const X = 1.1;
  const Y = 0.56;
  // rear pods: coils that step in towards a flared bell, with the red lamp sunk inside it
  for (let i = 0; i < (m.mid ? 5 : 2); i++) {
    const z = 2.42 + i * 0.16;
    const r = 0.44 - i * 0.022;
    m.turned(
      'chrome',
      X,
      Y,
      [
        [r * 0.72, z],
        [r, z + 0.015],
        [r + 0.014, z + 0.04],
        [r, z + 0.065],
        [r * 0.72, z + 0.08],
      ],
      32,
      true,
    );
  }
  m.turned(
    'chrome',
    X,
    Y,
    [
      [0.2, 3.26],
      [0.25, 3.34],
      [0.35, 3.72],
      [0.36, 3.77],
      [0.325, 3.77],
      [0.22, 3.42],
    ],
    32,
    true,
  )
    .turned(
      'dark',
      X,
      Y,
      [
        [0.22, 3.42],
        [0.12, 3.4],
        [0.001, 3.4],
      ],
      24,
      true,
    )
    .turned(
      'tail',
      X,
      Y,
      [
        [0.15, 3.42],
        [0.14, 3.56],
        [0.07, 3.68],
        [0.001, 3.7],
      ],
      20,
      true,
    );
  if (m.fine) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      m.box(
        'chrome',
        0.016,
        0.12,
        0.22,
        X + Math.cos(a) * 0.24,
        Y + Math.sin(a) * 0.24,
        3.55,
        true,
        0,
        a + Math.PI / 2,
      );
    }
  }
  // the turbine on the back deck: open mouth, bullet, red bell
  const T = 0.94;
  m.turned(
    'second',
    0,
    T,
    [
      [0.2, 1.62],
      [0.26, 1.68],
      [0.29, 1.95],
      [0.27, 2.4],
      [0.2, 2.7],
    ],
    28,
  )
    .turned(
      'chrome',
      0,
      T,
      [
        [0.16, 1.64],
        [0.17, 1.56],
        [0.22, 1.53],
        [0.265, 1.58],
        [0.27, 1.7],
      ],
      28,
    )
    .turned(
      'jet',
      0,
      T,
      [
        [0.001, 1.72],
        [0.18, 1.72],
        [0.18, 1.78],
      ],
      22,
    )
    .turned(
      'chrome',
      0,
      T,
      [
        [0.001, 1.46],
        [0.03, 1.52],
        [0.075, 1.66],
        [0.08, 1.76],
      ],
      14,
    );
  m.turned(
    'chrome',
    0,
    T,
    [
      [0.12, 2.66],
      [0.15, 2.74],
      [0.225, 3.0],
      [0.23, 3.04],
      [0.2, 3.04],
      [0.12, 2.8],
    ],
    26,
  ).turned(
    'tail',
    0,
    T,
    [
      [0.1, 2.78],
      [0.08, 2.92],
      [0.001, 2.97],
    ],
    16,
  );
  for (const z of [1.86, 2.44]) {
    m.turned(
      'dark',
      0,
      T,
      [
        [0.24, z - 0.05],
        [0.305, z - 0.04],
        [0.305, z + 0.04],
        [0.24, z + 0.05],
      ],
      28,
    );
  }
  m.plate(
    'paint',
    [
      [1.75, 0.6],
      [2.75, 0.55],
      [2.6, 0.78],
      [1.85, 0.8],
    ],
    0.12,
    0,
    true,
  );
  // bullet nose, side pipes, sill light
  m.turned(
    'chrome',
    0,
    0.53,
    [
      [0.001, -3.78],
      [0.025, -3.74],
      [0.035, -3.5],
      [0.09, -3.46],
      [0.095, -3.4],
      [0.07, -3.38],
      [0.13, -3.2],
      [0.15, -3.02],
      [0.1, -2.9],
    ],
    22,
  );
  if (m.mid) {
    for (let i = 0; i < 3; i++) {
      m.pipe(
        'chrome',
        [
          [1.2, 0.42 - i * 0.02, -1.75 + i * 0.3],
          [1.38, 0.33, -1.62 + i * 0.3],
          [1.43, 0.24 - i * 0.012, -1.35 + i * 0.3],
          [1.44, 0.17, -0.7 + i * 0.22],
        ] as V3[],
        0.045,
        true,
        26,
      );
    }
    m.pipe(
      'chrome',
      [
        [1.44, 0.17, -0.75],
        [1.45, 0.15, 0.2],
        [1.46, 0.16, 1.25],
      ],
      0.075,
      true,
      26,
    ).turned(
      'dark',
      1.46,
      0.16,
      [
        [0.055, 1.22],
        [0.06, 1.34],
        [0.001, 1.3],
      ],
      14,
      true,
    );
    m.pipe(
      'neon',
      [
        [0.86, 0.1, -2.3],
        [1.04, 0.045, -1.2],
        [1.06, 0.02, 0.2],
        [1.04, 0.05, 1.5],
        [0.9, 0.12, 2.3],
      ],
      0.018,
      true,
      34,
    );
    m.pipe(
      'dark',
      [
        [0.16, 0.8, 1.95],
        [0.36, 0.74, 2.05],
        [0.7, 0.66, 2.2],
      ],
      0.03,
      true,
      16,
    ).greeble(0.3, 0.52, 0.72, 1.78, 2.2, 9, 41, true);
    m.pipe(
      'chrome',
      [
        [-0.86, 0.86, 1.15],
        [-0.88, 1.5, 1.4],
        [-0.9, 2.05, 1.72],
      ],
      0.007,
      false,
      10,
    );
  }
  if (m.fine) {
    for (let i = 0; i < 4; i++) {
      m.ring('chrome', 0.045, 0.008, -0.5 + i * 0.13, 1.0, -0.66).ball(
        'lit',
        0.034,
        -0.5 + i * 0.13,
        1.0,
        -0.665,
        [1, 1, 0.3],
        false,
        12,
      );
    }
  }
  return m.head(0.86, 0.55, -3.45).tail(X, Y, 3.8, 1.7).tail(0, T, 3.08, 0.9).done();
}
