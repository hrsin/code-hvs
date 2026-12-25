import { Maker } from './maker';
import type { Detail, Shape } from './parts';

/** SAUCER. A family disc: stepped rim, glass dome, lamps all round and one proud fin. */
export function saucer(lod: Detail): Shape {
  const m = new Maker(lod);
  m.seams = [-1.1, 0, 1.1];
  m.wear = 0.12;
  m.upright(
    'paint',
    0,
    0,
    [
      [0.9, 0.22],
      [1.7, 0.34],
      [2.15, 0.5],
      [2.2, 0.56],
      [2.15, 0.62],
      [1.75, 0.76],
      [1.2, 0.9],
      [1.0, 0.95],
    ],
    56,
  )
    .upright(
      'chrome',
      0,
      0,
      [
        [2.17, 0.5],
        [2.27, 0.52],
        [2.29, 0.56],
        [2.27, 0.6],
        [2.17, 0.62],
      ],
      56,
    )
    .upright(
      'second',
      0,
      0,
      [
        [1.78, 0.765],
        [1.62, 0.815],
        [1.5, 0.845],
      ],
      48,
    );
  m.upright(
    'chrome',
    0,
    0,
    [
      [1.06, 0.92],
      [1.08, 1.0],
      [1.0, 1.03],
      [0.94, 1.0],
    ],
    44,
  )
    .upright(
      'glass',
      0,
      0,
      [
        [0.98, 1.0],
        [0.96, 1.2],
        [0.82, 1.42],
        [0.55, 1.57],
        [0.2, 1.63],
        [0, 1.64],
      ],
      40,
    )
    .upright(
      'chrome',
      0,
      0,
      [
        [0.14, 1.61],
        [0.1, 1.68],
        [0.03, 1.72],
        [0.025, 1.95],
        [0.06, 1.98],
        [0, 2.04],
      ],
      14,
    );
  m.upright(
    'jet',
    0,
    0,
    [
      [0, 0.1],
      [0.6, 0.1],
      [0.75, 0.2],
    ],
    30,
  ).upright(
    'dark',
    0,
    0,
    [
      [0.7, 0.16],
      [0.95, 0.2],
      [1.0, 0.26],
    ],
    30,
  );
  const n = m.mid ? 18 : 6;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const z = -Math.cos(a);
    const x = Math.sin(a);
    if (Math.abs(x) < 0.62 && z < 0) continue;
    m.ball(z > 0.5 ? 'tail' : 'neon', 0.06, x * 2.12, 0.47, z * 2.12, [1, 0.8, 1], false, 10);
  }
  for (const x of [0.5, 0.95]) {
    m.ball('head', 0.13, x, 0.62, -Math.sqrt(2.1 ** 2 - x * x), [1, 0.8, 0.7], true).ring(
      'chrome',
      0.15,
      0.025,
      x,
      0.62,
      -Math.sqrt(2.14 ** 2 - x * x),
      true,
    );
  }
  m.plate(
    'paint',
    [
      [0.95, 0.9],
      [1.7, 1.45],
      [2.35, 1.6],
      [2.55, 1.55],
      [2.1, 0.6],
    ],
    0.08,
    0,
    true,
  );
  m.turned(
    'chrome',
    0.55,
    0.56,
    [
      [0.12, 1.95],
      [0.2, 2.2],
      [0.21, 2.45],
      [0.17, 2.45],
      [0.1, 2.25],
      [0, 2.2],
    ],
    20,
    true,
  ).turned(
    'tail',
    0.55,
    0.56,
    [
      [0.12, 2.28],
      [0.08, 2.44],
      [0, 2.5],
    ],
    14,
    true,
  );
  if (m.fine) {
    m.rider(-0.3, 1.0, -0.1, 'hair')
      .rider(0.3, 1.0, -0.1, 'hat')
      .box('inside', 1.1, 0.1, 0.2, 0, 0.98, -0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      m.box(
        'chrome',
        0.035,
        0.02,
        0.62,
        Math.sin(a) * 1.35,
        0.885,
        Math.cos(a) * 1.35,
        false,
        0,
        0,
        a,
      );
    }
  }
  return m.head(0.72, 0.62, -2.15).tail(0.55, 0.56, 2.5).done();
}
