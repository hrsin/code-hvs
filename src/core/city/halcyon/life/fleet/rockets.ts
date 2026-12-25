import type { Detail, Shape } from './parts';
import { Maker } from './maker';
import { cometHull } from './comet-hull';

/** COMET. The lead car: a ray-gun rocket for the street. Needle nose, bubble canopy, and two engine pods carried on swept wings. */
export function comet(lod: Detail): Shape {
  const m = new Maker(lod);
  const y = 0.56;
  m.seams = [-2.35, -1.62, 1.02, 1.9, 2.7];
  m.wear = 0.16;
  m.tag = [0, 0.3, 3.32];
  cometHull(m, y);
  // engine pods: glowing intake, bullet cone, cooling rings that step down to a flared nozzle
  const X = 1.42;
  const Y = 0.44;
  m.turned(
    'paint',
    X,
    Y,
    [
      [0.33, -1.35],
      [0.43, -1.2],
      [0.49, -0.5],
      [0.5, 0.4],
      [0.45, 1.25],
      [0.36, 1.45],
    ],
    34,
    true,
  ).turned(
    'chrome',
    X,
    Y,
    [
      [0.28, -1.3],
      [0.29, -1.42],
      [0.35, -1.47],
      [0.42, -1.42],
      [0.44, -1.24],
      [0.4, -1.2],
    ],
    34,
    true,
  );
  m.turned(
    'jet',
    X,
    Y,
    [
      [0, -1.17],
      [0.31, -1.17],
      [0.31, -1.1],
    ],
    26,
    true,
  ).turned(
    'chrome',
    X,
    Y,
    [
      [0, -1.5],
      [0.05, -1.44],
      [0.12, -1.25],
      [0.13, -1.1],
    ],
    16,
    true,
  );
  m.turned(
    'dark',
    X,
    Y,
    [
      [0.3, 1.4],
      [0.3, 2.5],
      [0.22, 2.6],
    ],
    24,
    true,
  );
  const rings = m.mid ? 6 : 2;
  for (let i = 0; i < rings; i++) {
    const z = 1.5 + (i / rings) * 1.0;
    const r = 0.46 - (i / rings) * 0.12;
    m.turned(
      'chrome',
      X,
      Y,
      [
        [r * 0.6, z],
        [r, z + 0.01],
        [r + 0.02, z + 0.04],
        [r, z + 0.07],
        [r * 0.6, z + 0.08],
      ],
      30,
      true,
    );
  }
  m.turned(
    'chrome',
    X,
    Y,
    [
      [0.2, 2.5],
      [0.24, 2.62],
      [0.36, 3.0],
      [0.37, 3.04],
      [0.33, 3.04],
      [0.2, 2.72],
      [0, 2.7],
    ],
    28,
    true,
  ).turned(
    'tail',
    X,
    Y,
    [
      [0.2, 2.74],
      [0.19, 2.9],
      [0.1, 3.12],
      [0, 3.2],
    ],
    20,
    true,
  );
  if (m.fine) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      m.box(
        'chrome',
        0.02,
        0.17,
        0.05,
        X + Math.cos(a) * 0.2,
        Y + Math.sin(a) * 0.2,
        -1.2,
        true,
        0,
        a + Math.PI / 2,
      );
    }
  }
  // wings, tail fin and pod fins
  m.plate(
    'paint',
    [
      [0.55, -0.55],
      [1.15, 0.1],
      [1.15, 1.25],
      [0.55, 1.75],
    ],
    0.1,
    0.5,
    false,
    true,
  );
  m.plate(
    'paint',
    [
      [1.15, 0.95],
      [2.3, 1.75],
      [3.35, 2.25],
      [3.75, 2.28],
      [3.5, 1.7],
      [3.05, 0.7],
      [1.6, 0.8],
    ],
    0.085,
    0,
    true,
  );
  m.plate(
    'second',
    [
      [0.2, 0.92],
      [1.3, 1.22],
      [1.75, 1.24],
      [1.3, 0.8],
    ],
    0.05,
    X,
    true,
    true,
  );
  if (m.mid) {
    m.pipe(
      'chrome',
      [
        [0, 0.98, 1.15],
        [0, 1.78, 2.3],
        [0, 2.28, 3.35],
        [0, 2.31, 3.77],
      ],
      0.026,
      false,
      30,
    ).pipe(
      'chrome',
      [
        [0.6, 0.5, -0.5],
        [1.12, 0.5, 0.08],
      ],
      0.045,
      true,
      8,
    );
    m.pipe(
      'neon',
      [
        [0.62, 0.27, -1.9],
        [0.78, 0.22, -0.8],
        [0.84, 0.22, 0.5],
        [0.72, 0.26, 1.7],
      ],
      0.02,
      true,
      30,
    );
  }
  // headlamps in shoulder pods, main exhaust, repulsor dishes
  m.turned(
    'paint',
    0.52,
    0.74,
    [
      [0.13, -2.62],
      [0.155, -2.5],
      [0.13, -1.9],
      [0.02, -1.3],
    ],
    20,
    true,
  )
    .ball('head', 0.12, 0.52, 0.74, -2.6, [1, 1, 0.6], true)
    .ring('chrome', 0.14, 0.025, 0.52, 0.74, -2.62, true);
  m.turned(
    'chrome',
    0,
    y,
    [
      [0.28, 3.1],
      [0.3, 3.2],
      [0.24, 3.24],
      [0.3, 3.5],
      [0.26, 3.5],
      [0.14, 3.25],
      [0, 3.22],
    ],
    26,
  ).turned(
    'tail',
    0,
    y,
    [
      [0.15, 3.28],
      [0.1, 3.45],
      [0, 3.52],
    ],
    18,
  );
  for (const z of [-1.6, 1.5]) {
    m.upright(
      'jet',
      0,
      z,
      [
        [0, 0.06],
        [0.3, 0.06],
        [0.36, 0.2],
      ],
      24,
    );
  }
  m.upright(
    'jet',
    X,
    0.3,
    [
      [0, -0.11],
      [0.2, -0.11],
      [0.26, 0],
    ],
    20,
    true,
  );
  if (m.fine) {
    for (let i = 0; i < 5; i++) {
      m.box('dark', 0.03, 0.17, 0.05, 0.735 - i * 0.012, 0.62, 0.95 + i * 0.14, true, -0.4);
    }
    m.box('inside', 0.9, 0.12, 0.2, 0, 0.92, -0.85)
      .ring('inside', 0.13, 0.014, -0.25, 1.03, -0.68)
      .box('inside', 1.0, 0.34, 0.12, 0, 0.98, 0.56, false, -0.15);
    m.rider(-0.26, 0.98, 0.28, 'hat').rider(0.26, 0.98, 0.28, 'hair');
    m.greeble(-0.3, 0.3, 0.97, 1.25, 1.7, 14, 77);
    m.pipe(
      'dark',
      [
        [0.62, 0.42, 0.9],
        [0.9, 0.38, 1.2],
        [1.2, 0.36, 1.5],
      ],
      0.03,
      true,
    );
    m.box('chrome', 0.02, 0.02, 0.3, 0.77, 0.72, -0.2, true);
  }
  return m.head(0.52, 0.74, -2.75).tail(X, Y, 3.15, 1.5).tail(0, y, 3.55, 1.0).done();
}
