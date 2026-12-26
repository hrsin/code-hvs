import type { Shape, V3 } from '../fleet/parts';
import { Maker } from '../fleet/maker';
import { glyph } from '../letters';
import { tube } from '../loft';

const HALF = 52;

const FAT = 12.5;

/** Radius of the envelope at a distance from its middle. */
const girth = (z: number): number =>
  FAT * Math.max(0, 1 - Math.abs(z / HALF) ** (z < 0 ? 2.3 : 1.9)) ** 0.62;

/** A liner of the air: ribbed envelope, long cabin with lit windows, four engines on outriggers, and its owner's name in lights along both sides. */
export function liner(name: string): Shape {
  const m = new Maker(1);
  m.seams = [-34, -20, -6, 8, 22, 36];
  m.wear = 0.06;
  m.blackout = true;
  const at = [-52, -50, -46, -38, -24, -6, 14, 30, 42, 49, 52];
  m.skin(
    'paint',
    at.map((z) => ({
      z,
      y: 0,
      w: Math.max(0.1, girth(z)),
      t: Math.max(0.1, girth(z)),
      b: Math.max(0.1, girth(z)),
    })),
    72,
  ).skin(
    'second',
    at.slice(1, -1).map((z) => ({ z, y: 0, w: girth(z) * 1.006, t: 0, b: girth(z) * 1.012 })),
    40,
    false,
    212,
    328,
  );
  for (let i = -4; i <= 4; i++) {
    const z = i * 10.5;
    const r = girth(z);
    m.turned(
      'chrome',
      0,
      0,
      [
        [r, z - 0.16],
        [r + 0.12, z],
        [r, z + 0.16],
      ],
      60,
    );
  }
  // cabin slung under the belly, two decks of windows
  m.skin(
    'second',
    [
      { z: -20, y: -13, w: 0.4, t: 0.6, b: 0.3 },
      { z: -17, y: -13.2, w: 1.9, t: 1.9, b: 1.3, n: 3 },
      { z: -8, y: -13.4, w: 2.5, t: 2.4, b: 1.7, n: 4 },
      { z: 6, y: -13.4, w: 2.4, t: 2.4, b: 1.6, n: 4 },
      { z: 14, y: -13, w: 0.8, t: 1.4, b: 0.5, n: 3 },
    ],
    40,
  );
  for (let i = 0; i < 16; i++) {
    for (const y of [-12.5, -14]) m.box('lit', 0.08, 0.72, 0.95, 2.5, y, -13 + i * 1.32, true);
  }
  for (const z of [-14, 24]) {
    const r = girth(z);
    const x = r * 0.78 + 4;
    const y = -r * 0.62 - 1.4;
    m.turned(
      'paint',
      x,
      y,
      [
        [0.2, z - 3.4],
        [1.1, z - 2.4],
        [1.2, z],
        [0.7, z + 2.8],
        [0.1, z + 3.3],
      ],
      22,
      true,
    )
      .turned(
        'chrome',
        x,
        y,
        [
          [1.0, z - 2.7],
          [1.24, z - 2.3],
          [1.1, z - 2.1],
        ],
        22,
        true,
      )
      .pipe(
        'dark',
        [
          [r * 0.7, -r * 0.62, z],
          [x, y, z],
        ],
        0.3,
        true,
        6,
      )
      .turned(
        'neon',
        x,
        y,
        [
          [0.55, z + 3],
          [0.4, z + 3.5],
          [0.1, z + 3.6],
        ],
        14,
        true,
      );
  }
  m.plate(
    'second',
    [
      [33, 5],
      [40, 15.5],
      [50.5, 17],
      [52, 14.5],
      [50, 1],
    ],
    0.5,
    0,
    true,
  )
    .plate(
      'second',
      [
        [33, -5],
        [40, -14],
        [50.5, -15],
        [52, -12.5],
        [50, -1],
      ],
      0.5,
      0,
      true,
    )
    .plate(
      'second',
      [
        [5, 33],
        [16, 41],
        [17, 50.5],
        [14, 51.5],
        [1, 50],
      ],
      0.5,
      0,
      false,
      true,
    );
  m.ball('head', 0.6, 0, -4, -47.5)
    .ball('tail', 0.5, 0, 17.3, 51)
    .ball('tail', 0.4, 17.3, 0, 51, [1, 1, 1], true);
  // the name follows the curve of the hull; on the left side it runs towards the tail, on the right towards the nose, so both read
  const H = 8;
  const gap = 0.26;
  let wide = -gap;
  for (const c of name) wide += glyph(c).w + gap;
  for (const s of [-1, 1]) {
    let u = -wide / 2;
    for (const c of name) {
      const g = glyph(c);
      for (const st of g.strokes) {
        const p = st.map(([a, b]): V3 => {
          const z = -s * (u + a) * H - 3;
          const y = (b - 0.5) * H + 0.8;
          const r = girth(z);
          return [s * (Math.sqrt(Math.max(0, r * r - y * y)) + 0.45), y, z];
        });
        m.add('neon', tube(p, 0.27, Math.max(2, st.length * 2), false, 6));
      }
      u += g.w + gap;
    }
  }
  return m.done();
}
