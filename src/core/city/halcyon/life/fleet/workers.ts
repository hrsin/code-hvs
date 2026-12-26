import { Maker } from './maker';
import type { Detail, Shape } from './parts';

/** BEETLECAB. A tall round taxi: chequer band, roof light, fat bumpers. */
export function cab(lod: Detail): Shape {
  const m = new Maker(lod);
  m.seams = [-0.95, 0.15, 1.2];
  m.wear = 0.35;
  m.tag = [0, 0.44, 2.36];
  m.skin(
    'paint',
    [
      { z: -2.2, y: 0.55, w: 0.6, t: 0.2, b: 0.24, n: 2.6 },
      { z: -1.85, y: 0.55, w: 0.9, t: 0.42, b: 0.34, n: 2.8 },
      { z: -0.9, y: 0.55, w: 1.02, t: 0.55, b: 0.38, n: 3 },
      { z: 0.8, y: 0.55, w: 1.04, t: 0.56, b: 0.38, n: 3 },
      { z: 1.8, y: 0.55, w: 0.95, t: 0.46, b: 0.34, n: 2.8 },
      { z: 2.25, y: 0.55, w: 0.62, t: 0.2, b: 0.22, n: 2.5 },
    ],
    36,
  );
  m.skin(
    'glass',
    [
      { z: -1.25, y: 1.02, w: 0.6, t: 0.04, b: 0.04, n: 2.6 },
      { z: -0.7, y: 1.02, w: 0.84, t: 0.58, b: 0.05, n: 2.8 },
      { z: 0.7, y: 1.02, w: 0.86, t: 0.62, b: 0.05, n: 2.8 },
      { z: 1.45, y: 1.02, w: 0.62, t: 0.06, b: 0.04, n: 2.6 },
    ],
    32,
  ).skin(
    'second',
    [
      { z: -0.72, y: 1.05, w: 0.84, t: 0.58, b: 0, n: 2.8 },
      { z: -0.1, y: 1.05, w: 0.88, t: 0.65, b: 0, n: 2.9 },
      { z: 0.72, y: 1.05, w: 0.86, t: 0.61, b: 0, n: 2.8 },
    ],
    24,
    false,
    42,
    138,
  );
  m.box('neon', 0.7, 0.18, 0.2, 0, 1.83, 0).box('dark', 0.84, 0.05, 0.28, 0, 1.72, 0);
  if (m.mid) {
    for (let i = 0; i < 12; i++) {
      for (const r of [0, 1]) {
        m.box(
          (i + r) % 2 ? 'dark' : 'second',
          0.02,
          0.085,
          0.17,
          1.04,
          0.62 + r * 0.085,
          -0.95 + i * 0.17,
          true,
        );
      }
    }
  }
  // round wings over torpedo repulsors
  for (const z of [-1.35, 1.35]) {
    m.skin(
      'paint',
      [
        { z: z - 0.65, x: 0.98, y: 0.5, w: 0.1, t: 0.05, b: 0.1 },
        { z: z - 0.3, x: 0.99, y: 0.5, w: 0.2, t: 0.32, b: 0.14, n: 2.6 },
        { z: z + 0.3, x: 0.99, y: 0.5, w: 0.2, t: 0.32, b: 0.14, n: 2.6 },
        { z: z + 0.65, x: 0.98, y: 0.5, w: 0.1, t: 0.05, b: 0.1 },
      ],
      16,
      true,
    )
      .turned(
        'dark',
        1.0,
        0.27,
        [
          [0, z - 0.52],
          [0.1, z - 0.5],
          [0.2, z - 0.3],
          [0.21, z + 0.25],
          [0.14, z + 0.5],
          [0, z + 0.48],
        ],
        18,
        true,
      )
      .turned(
        'chrome',
        1.0,
        0.27,
        [
          [0.2, z - 0.26],
          [0.235, z - 0.24],
          [0.235, z - 0.16],
          [0.21, z - 0.14],
        ],
        18,
        true,
      )
      .box('jet', 0.2, 0.03, 0.5, 1.0, 0.06, z, true);
  }
  m.ball('head', 0.17, 0.62, 0.7, -2.02, [1, 1, 0.6], true)
    .ring('chrome', 0.19, 0.035, 0.62, 0.7, -2.05, true)
    .ball('tail', 0.1, 0.66, 0.68, 2.08, [1, 1.5, 0.7], true);
  m.pipe(
    'chrome',
    [
      [-1.05, 0.36, -1.9],
      [-0.7, 0.33, -2.38],
      [0.7, 0.33, -2.38],
      [1.05, 0.36, -1.9],
    ],
    0.075,
  ).pipe(
    'chrome',
    [
      [-1.05, 0.36, 1.9],
      [-0.7, 0.33, 2.38],
      [0.7, 0.33, 2.38],
      [1.05, 0.36, 1.9],
    ],
    0.075,
  );
  if (m.fine) {
    for (let i = -4; i <= 4; i++) {
      m.box('chrome', 0.035, 0.3 - Math.abs(i) * 0.03, 0.05, i * 0.085, 0.62, -2.2);
    }
    m.box('inside', 1.5, 0.4, 0.14, 0, 1.05, 0.7)
      .rider(-0.4, 1.05, -0.05, 'hat')
      .rider(0.36, 1.05, 0.5, 'hair')
      .box('chrome', 0.03, 0.04, 0.2, 1.06, 0.9, -0.05, true)
      .box('chrome', 0.1, 0.08, 0.05, 1.05, 1.08, -0.95, true)
      .greeble(-0.4, 0.4, 1.03, 1.5, 1.85, 8, 21);
  }
  return m.head(0.62, 0.7, -2.2).tail(0.66, 0.68, 2.2, 1.3).done();
}

/** SKYLINER. The city bus: two decks of warm windows in a ribbed shell, a dark wrap-round windscreen and a route sign. */
export function bus(lod: Detail): Shape {
  const m = new Maker(lod);
  m.seams = [-3.4, -1.1, 1.2, 3.5];
  m.wear = 0.35;
  m.blackout = true;
  const y = 1.35;
  m.skin(
    'paint',
    [
      { z: -5.6, y, w: 0.95, t: 0.7, b: 0.85, n: 3.4 },
      { z: -5.2, y, w: 1.2, t: 1.12, b: 1.05, n: 4 },
      { z: -4.2, y, w: 1.34, t: 1.34, b: 1.1, n: 5 },
      { z: 0, y, w: 1.36, t: 1.38, b: 1.1, n: 6 },
      { z: 4.4, y, w: 1.34, t: 1.32, b: 1.08, n: 5 },
      { z: 5.5, y, w: 1.12, t: 0.96, b: 0.9, n: 3.6 },
      { z: 5.85, y, w: 0.8, t: 0.6, b: 0.6, n: 3 },
    ],
    48,
  );
  // every pane is separate up close, one strip far away
  const panes = m.mid ? 12 : 1;
  const L = 8.2;
  for (const [h, v] of [
    [2.1, 0.46],
    [1.02, 0.5],
  ] as const) {
    for (let i = 0; i < panes; i++) {
      const z = -3.7 + ((i + 0.5) / panes) * L;
      m.box(
        'lit',
        0.05,
        v,
        (L / panes) * (panes > 1 ? 0.82 : 1),
        h > 1.5 ? 1.355 : 1.36,
        h,
        z,
        true,
        0,
        h > 1.5 ? 0.07 : -0.02,
      );
      if (m.fine) {
        m.box(
          'dark',
          0.07,
          v + 0.07,
          0.05,
          h > 1.5 ? 1.36 : 1.365,
          h,
          z - L / panes / 2,
          true,
          0,
          h > 1.5 ? 0.07 : -0.02,
        ).box('dark', 0.08, 0.03, L / panes, h > 1.5 ? 1.36 : 1.365, h - v / 2, z, true);
      }
    }
  }
  for (const h of m.mid ? [0.5, 0.6, 1.42, 1.52, 1.62] : [1.5]) {
    m.pipe(
      'chrome',
      [
        [1.27, h, -4.8],
        [1.37, h, -2],
        [1.37, h, 2],
        [1.3, h, 4.8],
      ],
      0.024,
      true,
      20,
    );
  }
  m.skin(
    'second',
    [
      { z: -4.5, y, w: 1.32, t: 1.35, b: 0, n: 5 },
      { z: 0, y, w: 1.36, t: 1.42, b: 0, n: 6 },
      { z: 4.5, y, w: 1.34, t: 1.35, b: 0, n: 5 },
    ],
    28,
    false,
    50,
    130,
  );
  // the driver's window wraps the whole nose under a visor
  m.skin(
    'glass',
    [
      { z: -5.66, y: 1.62, w: 0.86, t: 0.3, b: 0.42, n: 3.6 },
      { z: -5.2, y: 1.62, w: 1.215, t: 0.52, b: 0.5, n: 4 },
      { z: -4.5, y: 1.62, w: 1.335, t: 0.5, b: 0.46, n: 5 },
    ],
    34,
  )
    .box('second', 1.9, 0.07, 0.5, 0, 2.2, -5.4, false, 0.25)
    .box('neon', 1.3, 0.2, 0.08, 0, 2.42, -5.12, false, -0.5)
    .pipe(
      'chrome',
      [
        [-1.15, 0.5, -5.1],
        [-0.8, 0.44, -5.72],
        [0.8, 0.44, -5.72],
        [1.15, 0.5, -5.1],
      ],
      0.08,
    );
  if (m.fine) for (let i = 0; i < 5; i++) m.box('dark', 1.1, 0.035, 0.06, 0, 0.72 + i * 0.08, -5.6);
  m.plate(
    'second',
    [
      [2.6, 2.55],
      [4.4, 3.3],
      [5.5, 3.45],
      [5.6, 3.35],
      [5.0, 2.3],
    ],
    0.12,
    0,
    true,
  );
  for (const z of [-3.6, 3.4]) {
    m.turned(
      'dark',
      1.5,
      0.55,
      [
        [0, z - 0.9],
        [0.18, z - 0.88],
        [0.3, z - 0.6],
        [0.3, z + 0.5],
        [0.2, z + 0.9],
        [0, z + 0.86],
      ],
      20,
      true,
    )
      .turned(
        'chrome',
        1.5,
        0.55,
        [
          [0.29, z - 0.4],
          [0.34, z - 0.36],
          [0.34, z - 0.2],
          [0.29, z - 0.16],
        ],
        20,
        true,
      )
      .box('jet', 0.3, 0.03, 0.9, 1.5, 0.25, z, true);
  }
  m.ball('head', 0.17, 0.72, 0.86, -5.56, [1, 1, 0.5], true)
    .ring('chrome', 0.19, 0.035, 0.72, 0.86, -5.6, true)
    .box('tail', 0.14, 0.7, 0.06, 0.72, 1.35, 5.83, true)
    .box('dark', 0.9, 0.4, 0.1, 0, 0.98, 5.82);
  for (const z of [-1.6, 1.6]) m.box('jet', 1.5, 0.04, 1.2, 0, 0.25, z);
  if (m.fine) m.greeble(-0.5, 0.5, 2.73, -2, 3, 26, 9);
  return m.head(0.72, 0.86, -5.75, 2.3).tail(0.72, 1.35, 5.95, 1.5).done();
}
