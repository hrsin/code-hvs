import { Kit, type P3 } from '../../kit';
import { H, ROOF, STRIP } from './plan';
import { tube } from '../../form-parts';
import { duct, plant } from '../../roof-things';

/** An upright steel section with flanges. `along` lays the web along x. */
function column(k: Kit, x: number, z: number, y0: number, y1: number, s: number): void {
  k.box('blackSteel', x, y0, z, s * 0.24, y1 - y0, s, { drip: 1 });
  for (const e of [-1, 1]) {
    k.box('blackSteel', x, y0, z + (e * s) / 2, s, y1 - y0, s * 0.16, { drip: 1 });
  }
  k.box('galvanised', x, y0, z, s * 1.9, 0.08, s * 1.9);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      k.lathe(
        'galvanised',
        x + a * s * 0.75,
        z + b * s * 0.75,
        [
          [0.06, y0 + 0.08],
          [0.06, y0 + 0.17],
          [0.01, y0 + 0.18],
        ],
        6,
      );
    }
  }
}

/** Rivet heads in a row. */
function rivets(k: Kit, a: P3, b: P3, step: number, out: P3): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.round(L / step);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    k.box(
      'blackSteel',
      p[0] + out[0] * 0.03,
      p[1] - 0.05,
      p[2] + out[2] * 0.03,
      out[0] ? 0.06 : 0.1,
      0.1,
      out[2] ? 0.06 : 0.1,
      {},
      'b',
    );
  }
}

/** Slab, riveted edge beams, brackets underneath, columns, railings. */
export function deckFrame(k: Kit): void {
  k.box('wetConcrete', 0, -0.5, 0, H * 2 - 0.8, 0.5, H * 2 - 0.8, {}, '');
  k.box('blackSteel', 0, -1.7, 0, H * 2 - 2, 0.3, H * 2 - 2, {}, '');
  for (const e of [-1, 1]) {
    k.box('blackSteel', 0, -1.7, e * (H - 0.2), H * 2, 1.72, 0.4, { drip: 0.2 }, '');
    k.box('blackSteel', e * (H - 0.2), -1.7, 0, 0.4, 1.72, H * 2, { drip: 0.2 }, '');
    for (const y of [-1.45, -0.28]) {
      rivets(k, [-H, y, e * H], [H, y, e * H], 0.62, [0, 0, e]);
      rivets(k, [e * H, y, -H], [e * H, y, H], 0.62, [e, 0, 0]);
    }
    k.flat('solid', -H + 0.5, e * (H - 0.75) - 0.12, H - 0.5, e * (H - 0.75) + 0.12, 0.012, {
      surf: 'hazard',
    });
    k.flat('solid', e * (H - 0.75) - 0.12, -H + 0.5, e * (H - 0.75) + 0.12, H - 0.5, 0.012, {
      surf: 'hazard',
    });
  }
  for (let i = -2; i <= 2; i++) {
    k.box('blackSteel', i * 5.6, -2.5, 0, 0.5, 0.85, H * 2 - 1, { drip: 0.5 }, '');
  }
  for (const x of [-9, 0, 9]) {
    for (const z of [-1, 1]) {
      tube(k, [x, -2.4, z * (H - 1)], [x, -11, z * 3 - 9], 0.42, 'blackSteel', 6);
    }
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 0, 1]) {
      column(k, x * (H - 0.8), z * (H - 0.8), 0, ROOF - 0.9, 0.62);
      if (z) {
        tube(
          k,
          [x * (H - 0.8), 5.9, z * (H - 0.8)],
          [x * (H - 0.8), ROOF - 0.9, z * (H - 3.4)],
          0.13,
          'blackSteel',
          5,
        );
        tube(
          k,
          [x * (H - 0.8), 5.9, z * (H - 0.8)],
          [x * (H - 3.4), ROOF - 0.9, z * (H - 0.8)],
          0.13,
          'blackSteel',
          5,
        );
      }
    }
  }
  // cable railings on the three open sides, with a gap for the lift at the west
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.round(L / 2.2);
    for (let i = 0; i <= n; i++) {
      k.box('galvanised', x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, 0.07, 1.12, 0.07);
    }
    for (const y of [0.3, 0.55, 0.8]) tube(k, [x0, y, z0], [x1, y, z1], 0.014, 'galvanised', 4);
    tube(k, [x0, 1.13, z0], [x1, 1.13, z1], 0.045, 'hazard', 6);
  };
  rail(-H + 0.4, H - 0.4, H - 0.4, H - 0.4);
  rail(H - 0.4, -H + 6, H - 0.4, H - 0.4);
  rail(-H + 0.4, 2.6, -H + 0.4, H - 0.4);
  rail(-H + 0.4, -H + 0.8, -H + 0.4, -1.4);
  // a drain across the floor and paint marking out the bays
  k.box('darkSteel', 0, -0.02, 5.6, 17, 0.03, 0.34, {});
  for (let i = 0; i < 68; i++) {
    k.box('galvanised', -8.4 + i * 0.25, 0.005, 5.6, 0.05, 0.012, 0.32, {});
  }
  k.lathe(
    'hazard',
    0,
    0,
    [
      [3.3, 0.008],
      [3.18, 0.008],
    ],
    72,
    {},
  );
  for (const x of [-9.6, -6.2]) {
    k.flat('solid', x - 0.05, 6.6, x + 0.05, 11.6, 0.012, { surf: 'marking' });
  }
}

/** Trusses, ribbed sheets with open slots between them, a gantry crane and four lamps. */
export function deckRoof(k: Kit): void {
  for (let i = -2; i <= 2; i++) {
    const z = i * (H - 0.8) * 0.5;
    k.box('blackSteel', 0, ROOF - 0.9, z, H * 2 - 1, 0.24, 0.3, {}, '');
    k.box('blackSteel', 0, ROOF + 0.5, z, H * 2 + 1, 0.24, 0.3, {}, '');
    for (let j = 0; j < 12; j++) {
      const x = -H + 1 + j * 2.1;
      tube(
        k,
        [x, j % 2 ? ROOF - 0.8 : ROOF + 0.6, z],
        [x + 2.1, j % 2 ? ROOF + 0.6 : ROOF - 0.8, z],
        0.075,
        'blackSteel',
        4,
      );
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -9.9 + i * 6.6;
    k.box('ribbed', x, ROOF + 0.74, 0, 5.4, 0.12, H * 2 + 2.4, { drip: 0.3 }, '');
    for (const e of [-1, 1]) {
      k.box('galvanised', x + e * 2.7, ROOF + 0.72, 0, 0.12, 0.3, H * 2 + 2.4, {}, '');
    }
  }
  for (const x of [-13.7, 13.7]) {
    k.box('galvanised', x, ROOF + 0.5, 0, 0.3, 0.42, H * 2 + 2.6, {}, '');
  }
  plant(k, -7, ROOF + 0.9, -6, 4.6, 2.6, 1.8, 2);
  plant(k, 6, ROOF + 0.9, 7, 3.4, 2.2, 1.5, 1);
  duct(k, -4.6, -6, 6, -6, ROOF + 0.95, 0.4);
  duct(k, 6, -6, 6, 5.6, ROOF + 0.95, 0.4);
  for (const [x, z] of [
    [-10, 8],
    [2, -10],
    [9.6, 0.5],
  ] as const) {
    k.lathe(
      'galvanised',
      x,
      z,
      [
        [0.4, ROOF + 0.85],
        [0.4, ROOF + 1.9],
        [0.8, ROOF + 1.95],
        [0.8, ROOF + 2.4],
        [0.1, ROOF + 2.9],
      ],
      12,
    );
  }
  // the crane: two rails, a beam on wheels between them, and a chain hoist
  for (const e of [-1, 1]) {
    k.box('hazard', 0, ROOF - 1.5, e * 10.2, H * 2 - 2.4, 0.42, 0.26, { drip: 0.3 }, '');
  }
  k.box('hazard', 5.4, ROOF - 1.35, 0, 0.44, 0.56, 20.9, { drip: 0.4 }, '');
  k.box('hazard', 6.0, ROOF - 1.35, 0, 0.2, 0.56, 20.9, { drip: 0.4 }, '');
  for (const e of [-1, 1]) k.box('darkSteel', 5.7, ROOF - 1.1, e * 10.2, 1.8, 0.34, 0.5, {}, '');
  k.box('redEnamel', 5.7, ROOF - 2.0, -4.6, 1.0, 0.62, 1.1, {}, '');
  k.box('darkSteel', 5.7, ROOF - 2.2, -4.0, 0.5, 0.4, 0.3, {}, '');
  for (const e of [-0.1, 0.1]) {
    tube(k, [5.7 + e, ROOF - 2, -4.6], [5.7 + e * 0.6, 4.7, -4.6], 0.022, 'galvanised', 4);
  }
  k.box('hazard', 5.7, 4.3, -4.6, 0.34, 0.42, 0.24, {}, '');
  k.lathe(
    'darkSteel',
    5.7,
    -4.6,
    [
      [0.06, 3.9],
      [0.06, 4.3],
    ],
    8,
  );
  tube(k, [5.7, 3.9, -4.6], [5.86, 3.74, -4.6], 0.04, 'darkSteel', 6);
  tube(k, [5.86, 3.74, -4.6], [5.7, 3.6, -4.6], 0.04, 'darkSteel', 6);
  for (const e of [-1, 1]) {
    const x = e * STRIP.x;
    k.box('ironwork', x, STRIP.y, 0, 0.5, 0.16, STRIP.half * 2 + 0.2, {}, '');
    k.box(
      'darkSteel',
      x,
      STRIP.y - 0.03,
      0,
      STRIP.wide * 2,
      0.03,
      STRIP.half * 2,
      { relief: 1 },
      '',
      'lamp',
    );
    for (const z of [-STRIP.half + 0.4, STRIP.half - 0.4]) {
      tube(k, [x, STRIP.y, z], [x, ROOF - 0.9, z], 0.02, 'darkSteel', 4);
    }
  }
  for (const [x, z] of [
    [-5, -4],
    [5, -4],
    [-5, 5],
    [5, 5],
  ] as const) {
    tube(k, [x, 7.2, z], [x, ROOF - 0.9, z], 0.02, 'darkSteel', 4);
    k.lathe(
      'greenSteel',
      x,
      z,
      [
        [1.0, 6.5],
        [0.97, 6.54],
        [0.5, 6.92],
        [0.24, 7.12],
        [0.12, 7.4],
      ],
      28,
      {},
    );
    k.lathe(
      'darkSteel',
      x,
      z,
      [
        [0.01, 6.42],
        [0.2, 6.46],
        [0.3, 6.56],
        [0.3, 6.72],
      ],
      16,
      { relief: 1 },
      true,
      'lamp',
    );
  }
}
