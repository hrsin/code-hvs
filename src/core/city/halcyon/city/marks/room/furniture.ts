import type { Kit, P3 } from '../../kit';
import { Rng } from '../../../engine/rng';
import type { Surf } from '../../surfaces';
import { glowing, IN, piece } from './shell';
import { bush } from '../../parts';
import { face, tube } from '../../form-parts';
import { duvet, pillow, throwOver } from '../cloth';

/** Pushed back and turned aside, as if someone just stood up. */
export function deskChair(k: Kit): void {
  const u = k.at(1.05, 0, -1.25, 2.25);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.2832;
    tube(k, [0, 0.1, 0], [Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32], 0.018, 'bronze', 6);
    k.lathe(
      'rubber',
      Math.cos(a) * 0.32,
      Math.sin(a) * 0.32,
      [
        [0.026, 0],
        [0.026, 0.05],
      ],
      8,
    );
  }
  k.lathe(
    'bronze',
    0,
    0,
    [
      [0.03, 0.09],
      [0.026, 0.4],
    ],
    12,
    { ao: [IN, IN] },
  );
  const shell = (r0: number, out: number, s: Surf): void => {
    const n = 14;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 5; j++) {
        const p = (a: number, b: number): P3 => {
          const t = (a / n - 0.5) * 2.5;
          const v = b / 5;
          const R = r0 + v * 0.07;
          return [
            Math.sin(t) * R,
            0.46 + v * (0.46 - 0.2 * Math.abs(a / n - 0.5) * 2),
            -Math.cos(t) * R * 0.94,
          ];
        };
        const t = ((i + 0.5) / n - 0.5) * 2.5;
        face(
          k,
          p(i, j),
          p(i + 1, j),
          p(i + 1, j + 1),
          p(i, j + 1),
          [Math.sin(t) * out, 0.1, -Math.cos(t) * out],
          { surf: s, ao: [IN * 1.1, IN * 1.3] },
        );
      }
    }
  };
  shell(0.3, 1, 'walnut');
  shell(0.284, -1, 'wool');
  pillow(k, 0, 0.4, 0, 0.58, 0.56, 0.14, 0, 'wool', IN * 1.3);
  k.lathe(
    'walnut',
    0,
    0,
    [
      [0.1, 0.39],
      [0.27, 0.41],
      [0.29, 0.44],
    ],
    20,
    { ao: [IN, IN] },
  );
  u();
}

export function bedCorner(k: Kit, r: Rng): void {
  const u = k.at(-3.35, 0, 2.85, Math.PI);
  piece(k, 'walnut', 0, 0.16, 0, 2.02, 0.16, 2.5);
  for (const a of [-0.9, 0.9]) {
    for (const q of [-1.1, 1.1]) piece(k, 'walnut', a, 0, q, 0.08, 0.18, 0.08);
  }
  piece(k, 'walnut', 0, 0.1, -1.3, 2.2, 1.05, 0.08);
  for (let i = 0; i < 9; i++) {
    piece(k, 'walnut', -0.96 + i * 0.24, 0.3, -1.25, 0.2, 0.78, 0.03, IN * 0.9);
  }
  piece(k, 'linen', 0, 0.32, 0.02, 1.86, 0.24, 2.4, IN);
  duvet(k, 0, 0.58, 0.28, 1.84, 1.94, 'linen', IN * 1.25);
  pillow(k, -0.46, 0.55, -0.98, 0.78, 0.5, 0.2, 0.12, 'linen', IN * 1.35);
  pillow(k, 0.48, 0.55, -0.94, 0.78, 0.5, 0.2, -0.2, 'linen', IN * 1.35);
  pillow(k, 0.1, 0.68, -0.86, 0.5, 0.36, 0.17, 0.5, 'wool', IN * 1.3);
  throwOver(k, 0, 0.56, 0.86, 1.84, 0.62, 'wool', IN * 1.2, r);
  u();
  // bedside: a table, a lit shade, a radio with a round dial, a book left open
  const X = -1.86;
  const Z = 3.95;
  piece(k, 'walnut', X, 0.44, Z, 0.52, 0.05, 0.42, IN * 1.3);
  piece(k, 'walnut', X, 0.18, Z, 0.48, 0.03, 0.4);
  for (const a of [-0.22, 0.22]) {
    for (const q of [-0.17, 0.17]) piece(k, 'walnut', X + a, 0, Z + q, 0.035, 0.46, 0.035);
  }
  k.lathe(
    'ceramic',
    X + 0.12,
    Z + 0.06,
    [
      [0.06, 0.49],
      [0.075, 0.54],
      [0.05, 0.66],
      [0.014, 0.7],
      [0.012, 0.78],
    ],
    20,
    { ao: [0.7, 0.7] },
  );
  k.lathe(
    'darkSteel',
    X + 0.12,
    Z + 0.06,
    [
      [0.15, 0.76],
      [0.1, 0.96],
    ],
    24,
    { relief: 11 },
    true,
    'lamp',
  );
  piece(k, 'walnut', X - 0.12, 0.49, Z - 0.02, 0.24, 0.16, 0.12, 0.8);
  k.lathe(
    'brass',
    X - 0.12,
    Z - 0.085,
    [
      [0.001, 0.57],
      [0.001, 0.571],
    ],
    6,
  );
  piece(k, 'brass', X - 0.17, 0.53, Z - 0.082, 0.09, 0.09, 0.006, 0.9);
  piece(k, 'canvasCream', X - 0.07, 0.53, Z - 0.082, 0.08, 0.08, 0.004, 0.8);
  for (let i = 0; i < 7; i++) {
    piece(k, 'ironwork', X - 0.1 + i * 0.01, 0.53, Z - 0.086, 0.003, 0.08, 0.003, 0.8);
  }
  glowing(k, X - 0.17, 0.572, Z - 0.087, 0.05, 0.004, 0.002, 1);
}

/** Books to the ceiling, with things between them. */
export function bookShelves(k: Kit, r: Rng): void {
  const X = -5.2;
  const z0 = -3.4;
  const n = 4;
  const w = 1.06;
  const H = 4.3;
  const S: Surf[] = [
    'redEnamel',
    'plasterBlue',
    'plasterOchre',
    'greenSteel',
    'canvasCream',
    'tileTeal',
    'brickBrown',
    'greyGranite',
    'wool',
    'plasterRose',
  ];
  for (let i = 0; i <= n; i++) piece(k, 'walnut', X, 0, z0 + i * w, 0.34, H, 0.045);
  for (let j = 0; j <= 10; j++) {
    piece(k, 'walnut', X, j * 0.426 + 0.02, z0 + (n * w) / 2, 0.34, 0.035, n * w);
  }
  piece(k, 'walnut', X, H, z0 + (n * w) / 2, 0.42, 0.09, n * w + 0.16);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 10; j++) {
      const y = j * 0.426 + 0.055;
      const a = z0 + i * w + 0.04;
      const thing = r.next();
      let z = a;
      const end = a + (w - 0.08) * (thing < 0.42 ? r.range(0.4, 0.7) : 1);
      while (z < end - 0.05) {
        const t = r.range(0.018, 0.052);
        const h = r.range(0.2, 0.33);
        const d = r.range(0.17, 0.25);
        if (r.chance(0.94)) {
          const s = r.pick(S);
          piece(k, s, X - 0.02 + (0.25 - d) * 0.3, y, z + t / 2, d, h, t * 0.94, IN * 1.1, 'b');
          if (r.chance(0.5)) {
            piece(
              k,
              'brass',
              X - 0.02 + (0.25 - d) * 0.3 + d / 2,
              y + h * r.range(0.6, 0.8),
              z + t / 2,
              0.002,
              0.012,
              t * 0.8,
              IN * 1.3,
            );
          }
        }
        z += t;
      }
      if (thing < 0.42) {
        const Z = (end + a + w - 0.08) / 2;
        if (thing < 0.14) {
          k.lathe(
            'terracotta',
            X,
            Z,
            [
              [0.06, y],
              [0.08, y + 0.12],
              [0.072, y + 0.12],
            ],
            14,
            { ao: [IN, IN] },
          );
          bush(k, X + 0.03, y + 0.1, Z, 0.15, r, 7);
        } else if (thing < 0.26) {
          k.lathe(
            'brass',
            X,
            Z,
            [
              [0.07, y],
              [0.07, y + 0.012],
              [0.01, y + 0.03],
              [0.01, y + 0.08],
            ],
            14,
            { ao: [IN, IN] },
          );
          k.lathe(
            'tealEnamel',
            X,
            Z,
            Array.from(
              { length: 9 },
              (_, q) =>
                [
                  Math.sin((q / 8) * Math.PI) * 0.09 + 0.001,
                  y + 0.17 - Math.cos((q / 8) * Math.PI) * 0.09,
                ] as const,
            ),
            18,
            { ao: [IN, IN] },
          );
        } else if (thing < 0.34) {
          piece(k, 'walnut', X, y, Z, 0.2, 0.2, 0.24, IN * 1.2);
          piece(k, 'brass', X + 0.102, y + 0.04, Z, 0.004, 0.12, 0.12, 0.8);
        } else {
          k.lathe(
            'ceramic',
            X,
            Z,
            [
              [0.05, y],
              [0.09, y + 0.09],
              [0.06, y + 0.2],
              [0.035, y + 0.25],
              [0.045, y + 0.28],
            ],
            18,
            { ao: [IN, IN] },
          );
        }
      }
    }
  }
  for (let i = 0; i < 5; i++) bush(k, X + 0.1, H + 0.1, z0 + 0.4 + i * 0.95, 0.3, r, 7);
  tube(k, [-4.7, 0, -0.6], [-5.02, H + 0.05, -0.6], 0.025, 'walnut', 6);
  tube(k, [-4.7, 0, -1.0], [-5.02, H + 0.05, -1.0], 0.025, 'walnut', 6);
  for (let i = 1; i < 14; i++) {
    const t = i / 14;
    tube(
      k,
      [-4.7 - 0.32 * t, t * (H + 0.05), -0.6],
      [-4.7 - 0.32 * t, t * (H + 0.05), -1.0],
      0.016,
      'walnut',
      5,
    );
  }
}
