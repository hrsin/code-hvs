import { Kit, type P3 } from '../../kit';
import { Rng } from '../../../engine/rng';
import { H } from './plan';
import { tube } from '../../form-parts';
import type { Surf } from '../../surfaces';

export function wheelDisc(k: Kit, c: P3, dz: number, r0: number, r1: number, surf: Surf): void {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832;
    const b = ((i + 1) / n) * 6.2832;
    const s = Math.sign(dz);
    const p = (t: number, r: number): P3 => [
      c[0] + Math.cos(t) * r,
      c[1] + Math.sin(t) * r,
      c[2] + dz,
    ];
    if (s > 0) k.quad('solid', p(a, r0), p(a, r1), p(b, r1), p(b, r0), [0, 0, 1], { surf });
    else k.quad('solid', p(b, r0), p(b, r1), p(a, r1), p(a, r0), [0, 0, -1], { surf });
  }
}

export function oilDrum(k: Kit, c: P3, r: number, h: number, surf: Surf): void {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832;
    const b = ((i + 1) / n) * 6.2832;
    const p = (t: number, z: number): P3 => [
      c[0] + Math.cos(t) * r,
      c[1] + Math.sin(t) * r,
      c[2] + z,
    ];
    const m = (a + b) / 2;
    k.quad('solid', p(a, h), p(a, -h), p(b, -h), p(b, h), [Math.cos(m), Math.sin(m), 0], {
      surf,
    });
  }
}

/** Everything a team leaves lying about: tool wall, benches, racks, bottles, a jack, crates. */
export function workshop(k: Kit, r: Rng): void {
  // tool wall along the north side: ribbed sheet, two pegboards, and the tools on them
  const z = -H + 1.3;
  k.box('ribbed', -0.6, 0, z - 0.22, 21, 3.5, 0.08, { base: 0 });
  for (let i = 0; i < 8; i++) k.box('blackSteel', -10.6 + i * 2.86, 0, z - 0.32, 0.12, 3.6, 0.12);
  k.box('blackSteel', -0.6, 3.5, z - 0.26, 21.2, 0.12, 0.24, {}, '');
  for (const x of [-6.6, -0.6]) {
    k.box('walnut', x, 1.35, z - 0.1, 5.4, 1.75, 0.05, {}, '');
    for (let i = 0; i < 30; i++) {
      const u = x - 2.5 + (i % 10) * 0.55;
      const v = 2.85 - Math.floor(i / 10) * 0.52;
      const l = 0.24 + ((i * 7) % 5) * 0.045;
      const kind = (i * 5) % 4;
      k.box(
        kind === 3 ? 'redEnamel' : kind === 2 ? 'hazard' : 'galvanised',
        u,
        v - l,
        z - 0.05,
        kind === 1 ? 0.07 : 0.045,
        l,
        0.03,
        {},
        '',
      );
      if (kind < 2) {
        k.lathe(
          'galvanised',
          u,
          z - 0.05,
          [
            [0.055, v - l - 0.05],
            [0.055, v - l + 0.03],
          ],
          6,
        );
      } else k.box('darkSteel', u, v - l * 0.4, z - 0.045, 0.1, l * 0.36, 0.045, {}, '');
    }
    k.box('galvanised', x, 3.18, z + 0.12, 5, 0.05, 0.16, {}, '');
    k.box('darkSteel', x, 3.14, z + 0.12, 4.8, 0.03, 0.1, { relief: 1 }, '', 'lamp');
  }
  // workbench with a vice, a wing on trestles, boxes and a glowing scope
  k.box('walnut', -3.6, 0.86, z + 0.42, 11.6, 0.09, 0.95, {}, '');
  for (let i = 0; i < 6; i++) k.box('blackSteel', -9.2 + i * 2.24, 0, z + 0.42, 0.09, 0.86, 0.8);
  k.box('galvanised', -3.6, 0.28, z + 0.42, 11.4, 0.04, 0.8, {}, '');
  for (let i = 0; i < 15; i++) {
    k.box(
      r.pick(['redEnamel', 'tealEnamel', 'galvanised', 'timber', 'hazard', 'darkSteel'] as const),
      -9 + i * 0.76 + r.range(-0.1, 0.1),
      i % 3 ? 0.32 : 0.95,
      z + 0.4 + r.range(-0.16, 0.16),
      r.range(0.24, 0.6),
      r.range(0.16, 0.42),
      r.range(0.25, 0.5),
    );
  }
  k.box('tealEnamel', 1.2, 0.95, z + 0.5, 0.26, 0.24, 0.4);
  k.box('galvanised', 1.2, 1.12, z + 0.5, 0.18, 0.1, 0.52);
  tube(k, [1.2, 1.05, z + 0.7], [1.2, 1.05, z + 0.98], 0.02, 'galvanised', 5);
  k.box('darkSteel', -1.2, 0.95, z + 0.34, 0.5, 0.36, 0.3);
  k.box('darkSteel', -1.2, 1.0, z + 0.5, 0.4, 0.26, 0.02, { relief: 10 }, '', 'lamp');
  for (const x of [4.6, 5.9]) {
    k.box('redEnamel', x, 0.12, z + 0.45, 1.15, 1.2, 0.72, { drip: 0.1 });
    for (let i = 0; i < 6; i++) {
      k.box('redEnamel', x, 0.2 + i * 0.18, z + 0.83, 1.05, 0.15, 0.03, {}, '');
      k.box('galvanised', x, 0.29 + i * 0.18, z + 0.86, 0.7, 0.025, 0.03, {}, '');
    }
    k.box('rubber', x, 1.32, z + 0.45, 1.1, 0.03, 0.68);
    for (const a of [-0.45, 0.45]) {
      k.lathe(
        'rubber',
        x + a,
        z + 0.7,
        [
          [0.06, 0],
          [0.06, 0.12],
        ],
        8,
      );
    }
  }
  // tyres on a rack, spare bodywork, gas bottles, a hose reel
  for (const [y, n] of [
    [0.32, 5],
    [1.12, 5],
    [1.92, 4],
  ] as const) {
    for (const e of [-0.2, 0.2]) {
      k.box('blackSteel', H - 1.6 + e, y - 0.28, -6.4, 0.06, 0.06, 4.4, {}, '');
    }
    for (let i = 0; i < n; i++) {
      const c: P3 = [H - 1.6, y, -8.1 + i * 0.52 + (y > 1.5 ? 0.3 : 0)];
      for (const [a, b, s] of [
        [0.235, 0.15, 'rubber'],
        [0.152, 0.02, 'darkSteel'],
      ] as const) {
        for (const e of [-1, 1]) wheelDisc(k, c, e * 0.1, b, a, s);
      }
      oilDrum(k, c, 0.235, 0.1, 'rubber');
    }
  }
  for (const a of [-8.6, -4.2]) {
    for (const e of [-0.26, 0.26]) k.box('blackSteel', H - 1.6 + e, 0, a, 0.07, 2.3, 0.07);
  }
  for (let i = 0; i < 3; i++) {
    k.lathe(
      (['tealEnamel', 'redEnamel', 'galvanised'] as const)[i]!,
      H - 1.3,
      -2.4 + i * 0.34,
      [
        [0.13, 0],
        [0.13, 1.25],
        [0.06, 1.42],
        [0.05, 1.55],
        [0.01, 1.56],
      ],
      12,
      { drip: 0.2 },
    );
  }
  k.lathe(
    'hazard',
    -H + 1.2,
    -4.2,
    [
      [0.3, 0],
      [0.3, 0.88],
      [0.28, 0.9],
      [0.01, 0.9],
    ],
    18,
    { drip: 0.1 },
  );
  k.lathe(
    'tealEnamel',
    -H + 1.3,
    -5.0,
    [
      [0.3, 0],
      [0.3, 0.88],
      [0.28, 0.9],
      [0.01, 0.9],
    ],
    18,
    { drip: 0.1 },
  );
  // trolley jack, stool, a cart with a lit screen, crates by the lift
  k.box('redEnamel', -3.5, 0.08, -2.4, 0.34, 0.12, 0.8, {}, '');
  tube(k, [-3.5, 0.2, -2.0], [-3.7, 1.05, -1.4], 0.025, 'galvanised', 6);
  for (const [x, q] of [
    [-3.64, -2.7],
    [-3.36, -2.7],
    [-3.64, -2.1],
    [-3.36, -2.1],
  ] as const) {
    k.lathe(
      'darkSteel',
      x,
      q,
      [
        [0.05, 0],
        [0.05, 0.09],
      ],
      8,
    );
  }
  k.lathe(
    'redEnamel',
    -2.6,
    3.9,
    [
      [0.19, 0.5],
      [0.2, 0.56],
      [0.17, 0.6],
      [0.01, 0.6],
    ],
    18,
  );
  k.lathe(
    'galvanised',
    -2.6,
    3.9,
    [
      [0.24, 0],
      [0.03, 0.06],
      [0.03, 0.5],
    ],
    10,
  );
  k.box('blackSteel', 3.4, 0.9, 5.0, 0.86, 0.04, 0.56, {}, '');
  for (const a of [-0.38, 0.38]) {
    for (const b of [-0.24, 0.24]) k.box('blackSteel', 3.4 + a, 0, 5.0 + b, 0.04, 0.9, 0.04);
  }
  k.box('blackSteel', 3.4, 0.36, 5.0, 0.8, 0.03, 0.5, {}, '');
  k.box('hazard', 3.4, 0.39, 5.0, 0.4, 0.24, 0.3);
  k.box('darkSteel', 3.4, 0.94, 5.02, 0.36, 0.02, 0.25);
  k.box('darkSteel', 3.4, 0.95, 5.14, 0.36, 0.24, 0.02, { relief: 10 }, '', 'lamp');
  tube(k, [3.2, 0.5, 4.8], [1.9, 0.02, 3.4], 0.014, 'hazard', 5);
  tube(k, [1.9, 0.02, 3.4], [0.4, 0.13, 1.6], 0.014, 'hazard', 5);
  for (const [x, q, s, t] of [
    [-10.8, 9.4, 1.1, 'timber'],
    [-10.9, 8.1, 0.9, 'timber'],
    [-9.6, 9.6, 0.8, 'ribbedRed'],
    [10.6, 10.4, 1.2, 'timber'],
    [11, 9, 0.7, 'tealEnamel'],
  ] as const) {
    k.box(t, x, 0, q, s * 1.2, s, s, { base: 0 });
    for (const e of [-1, 1]) {
      k.box('darkSteel', x + e * s * 0.45, 0, q, 0.05, s + 0.01, s + 0.02, {});
    }
  }
  k.box('timber', -10.8, 1.1, 9.4, 0.9, 0.6, 0.7);
}
