import type { Kit, P3 } from '../../kit';
import { Rng } from '../../../engine/rng';
import { glowing, IN, piece } from './shell';
import { tube } from '../../form-parts';
import type { Surf } from '../../surfaces';

/** Keyboard and mouse. */
export function keyboard(k: Kit, H: number): void {
  // keyboard: sixty-one keys in rows, one of them orange
  const kb = k.at(2.62, H, -2.56, 0.03);
  piece(k, 'ironwork', 0, 0, 0, 0.36, 0.018, 0.128, 0.7);
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 14; i++) {
      if (row === 4 && i > 3 && i < 9) continue;
      piece(
        k,
        row === 0 && i === 0 ? 'hazard' : i === 13 || i === 0 ? 'greyGranite' : 'canvasCream',
        -0.166 + i * 0.0255,
        0.018,
        -0.05 + row * 0.025,
        0.021,
        0.009,
        0.021,
        0.85,
        'b',
      );
    }
  }
  piece(k, 'canvasCream', -0.026, 0.018, 0.05, 0.12, 0.009, 0.021, 0.85, 'b');
  kb();
  piece(k, 'rubber', 3.03, H, -2.55, 0.26, 0.004, 0.22, 0.8);
  k.lathe(
    'ironwork',
    3.02,
    -2.55,
    [
      [0.03, H + 0.004],
      [0.032, H + 0.02],
      [0.022, H + 0.036],
      [0.004, H + 0.04],
    ],
    16,
    { ao: [0.7, 0.7] },
  );
  tube(k, [3.02, H + 0.01, -2.59], [3.1, H + 0.006, -2.95], 0.003, 'rubber', 4);
  const mug = (x: number, z: number, s: Surf, a: number) => {
    k.lathe(
      s,
      x,
      z,
      [
        [0.034, H],
        [0.041, H + 0.012],
        [0.042, H + 0.094],
        [0.038, H + 0.094],
        [0.036, H + 0.06],
      ],
      22,
      { ao: [IN * 1.4, IN * 1.4] },
    );
    k.lathe(
      'timber',
      x,
      z,
      [
        [0.037, H + 0.074],
        [0.001, H + 0.074],
      ],
      18,
      { ao: [0.6, 0.6] },
    );
    for (let i = 0; i < 6; i++) {
      const t0 = -1.3 + (i / 6) * 2.6;
      const t1 = -1.3 + ((i + 1) / 6) * 2.6;
      const p = (t: number): P3 => [
        x + Math.cos(a) * (0.04 + Math.cos(t) * 0.026),
        H + 0.05 + Math.sin(t) * 0.026,
        z + Math.sin(a) * (0.04 + Math.cos(t) * 0.026),
      ];
      tube(k, p(t0), p(t1), 0.0055, s, 6);
    }
  };
  mug(2.16, -2.62, 'tileTeal', 2.6);
  mug(3.42, -2.72, 'ceramic', 0.5);
  k.lathe(
    'timber',
    3.42,
    -2.72,
    [
      [0.052, H],
      [0.052, H + 0.004],
      [0.001, H + 0.004],
    ],
    18,
  );
}

/** Headphones, notebooks and books. */
export function deskThings(k: Kit, H: number): void {
  // headphones laid over a stand, notebooks and a pen, a stack of books
  k.lathe(
    'walnut',
    4.14,
    -2.62,
    [
      [0.07, H],
      [0.07, H + 0.016],
      [0.014, H + 0.024],
      [0.013, H + 0.24],
    ],
    18,
    { ao: [IN, IN] },
  );
  for (let i = 0; i < 14; i++) {
    const p = (j: number): P3 => {
      const t = Math.PI * (j / 14);
      return [4.14 + Math.cos(t) * 0.082, H + 0.2 + Math.sin(t) * 0.092, -2.62];
    };
    tube(k, p(i), p(i + 1), 0.009, 'darkSteel', 6);
  }
  for (const e of [-1, 1]) {
    const u = k.at(4.14 + e * 0.082, H + 0.15, -2.62, (e * Math.PI) / 2);
    piece(k, 'ironwork', 0, 0, 0.004, 0.066, 0.086, 0.024, 0.7);
    piece(k, 'wool', 0, 0.004, -0.018, 0.06, 0.078, 0.02, 0.6);
    u();
  }
  const nb = k.at(2.28, H, -2.38, 0.22);
  piece(k, 'redEnamel', 0, 0, 0, 0.21, 0.016, 0.29, 0.8);
  piece(k, 'canvasCream', 0.004, 0.003, 0, 0.206, 0.011, 0.284, 0.8);
  piece(k, 'canvasCream', 0.24, 0, 0.05, 0.2, 0.006, 0.28, 0.9);
  for (let i = 0; i < 9; i++) {
    piece(
      k,
      'greyGranite',
      0.22 + (i % 3) * 0.008,
      0.0062,
      -0.05 + i * 0.022,
      0.12 - (i % 4) * 0.018,
      0.0005,
      0.002,
      0.8,
    );
  }
  tube(k, [0.2, 0.012, 0.16], [0.31, 0.012, 0.1], 0.0045, 'brass', 6);
  nb();
  for (let i = 0; i < 4; i++) {
    const u = k.at(1.22, H + i * 0.034, -2.72, 0.3 + i * 0.13);
    piece(
      k,
      (['plasterBlue', 'plasterOchre', 'redEnamel', 'greenSteel'] as const)[i]!,
      0,
      0,
      0,
      0.17,
      0.032,
      0.24,
      0.8,
    );
    piece(k, 'canvasCream', 0.005, 0.004, 0, 0.168, 0.024, 0.232, 0.8);
    u();
  }
}

/** The end for electronics: a board under a magnifier, an iron and solder. */
export function benchEnd(k: Kit, r: Rng, H: number): void {
  // the bench end: a bare board under a magnifier, an iron in its spring, a coil of solder
  const pcb = k.at(3.66, H, -2.42, -0.34);
  piece(k, 'greenSteel', 0, 0.006, 0, 0.16, 0.0022, 0.11, 1);
  piece(k, 'ironwork', -0.012, 0.0082, 0.004, 0.028, 0.0034, 0.028, 1);
  for (let i = 0; i < 12; i++) {
    for (const e of [-1, 1]) {
      piece(
        k,
        'galvanised',
        -0.025 + i * 0.0024,
        0.0084,
        0.004 + e * 0.0165,
        0.0012,
        0.0012,
        0.005,
        1,
      );
    }
  }
  for (let i = 0; i < 26; i++) {
    piece(
      k,
      r.pick(['gold', 'galvanised', 'darkSteel', 'canvasCream'] as const),
      r.range(-0.07, 0.07),
      0.0082,
      r.range(-0.045, 0.045),
      r.range(0.003, 0.011),
      r.range(0.002, 0.007),
      r.range(0.003, 0.009),
      1,
    );
  }
  for (const x of [-0.05, 0.03]) piece(k, 'ironwork', x, 0.0082, 0.048, 0.034, 0.011, 0.01, 1);
  glowing(k, 0.06, 0.0084, -0.04, 0.003, 0.002, 0.002, 5);
  pcb();
  k.lathe(
    'ironwork',
    4.0,
    -2.36,
    [
      [0.05, H],
      [0.05, H + 0.02],
      [0.012, H + 0.024],
    ],
    14,
    { ao: [0.7, 0.7] },
  );
  for (let i = 0; i < 30; i++) {
    const p = (j: number): P3 => {
      const t = j * 0.9;
      return [
        4.0 + Math.cos(t) * 0.017 - j * 0.0011,
        H + 0.03 + j * 0.0036,
        -2.36 + Math.sin(t) * 0.017,
      ];
    };
    tube(k, p(i), p(i + 1), 0.0014, 'galvanised', 3);
  }
  tube(k, [4.0, H + 0.03, -2.36], [3.93, H + 0.22, -2.36], 0.009, 'plasterBlue', 8);
  k.lathe(
    'galvanised',
    3.52,
    -2.3,
    [
      [0.03, H],
      [0.03, H + 0.004],
      [0.014, H + 0.004],
      [0.014, H + 0.036],
      [0.03, H + 0.036],
      [0.03, H + 0.04],
      [0.004, H + 0.04],
    ],
    16,
    { ao: [0.7, 0.7] },
  );
}
