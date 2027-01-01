import type { Kit, P3 } from '../kit';
import { cornice } from '../parts';
import { barrel } from '../designs3';
import { face, port, tube } from '../form-parts';

export const CATHEDRAL = { x: 612, z: 130 } as const;

/** The cathedral's four flues and the leaks along its roof: constant steam. */
export const CATHEDRAL_VENTS: readonly { p: P3; r: number; rise: number }[] = [
  ...[-1, 1].flatMap((a) =>
    [-1, 1].map((b) => ({
      p: [CATHEDRAL.x + a * 34, 196, CATHEDRAL.z + b * 47] as P3,
      r: 5.2,
      rise: 96,
    })),
  ),
  ...[-24, 4, 30].map((x) => ({
    p: [CATHEDRAL.x + x, 104, CATHEDRAL.z + 6] as P3,
    r: 1.6,
    rise: 34,
  })),
];

/** The Boiler Cathedral: a vaulted power hall that closes the view down Foundry Avenue, with a furnace behind its great window and four lit stacks. */
export function boilerCathedral(k: Kit): void {
  const back = k.at(CATHEDRAL.x, 0, CATHEDRAL.z, -Math.PI / 2);
  const W = 62;
  const L = 86;
  const S = 64;
  const R = W / 2 - 3;
  const Z = L / 2;
  k.box('darkBronze', 0, 0, 0, W + 8, 9, L + 8, { base: 0 });
  k.box('darkBronze', 0, 9, 0, W, S - 9, L, { drip: 0.5, base: 0 });
  cornice(
    k,
    W,
    L,
    S,
    [
      [1, 0.8],
      [1.4, 1.8],
      [0.6, 1.1],
    ],
    'brushedSteel',
  );
  barrel(k, 0, 0, W - 6, L - 2, S + 3, 'copper', 16, false);
  for (let i = 0; i < 7; i++) {
    const z = (i / 6 - 0.5) * (L - 10);
    k.box('blackSteel', 0, S + 3 + R - 0.6, z, 3.4, 3.8, 5.6, {}, 'b');
    k.lathe(
      'galvanised',
      0,
      z,
      [
        [1.5, S + 6 + R],
        [1.5, S + 10 + R],
        [2.4, S + 10.2 + R],
        [2.4, S + 11.6 + R],
        [0.2, S + 13 + R],
      ],
      12,
    );
  }
  // side aisles between bronze buttresses, each bay with a tall lit window
  for (const e of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = (i / 6 - 0.5) * (L - 8);
      k.box('darkBronze', e * (W / 2 + 4), 0, z, 8, 44, 4.4, { drip: 0.4, base: 0 });
      face(
        k,
        [e * (W / 2 + 8), 44, z - 2.2],
        [e * (W / 2 + 8), 44, z + 2.2],
        [e * (W / 2), 58, z + 2.2],
        [e * (W / 2), 58, z - 2.2],
        [e, 1, 0],
        { surf: 'brushedSteel' },
      );
      k.lathe(
        'brushedSteel',
        e * (W / 2 + 5.4),
        z,
        [
          [2, 44],
          [2, 52],
          [2.6, 53],
          [0.2, 61],
        ],
        8,
        {},
        false,
      );
      if (i < 6) {
        const q = z + (L - 8) / 12;
        k.wall('strip', [e * (W / 2 + 0.12), 16, q + 3.6 * e], [0, 0, -e], [e, 0, 0], 7.2, 38, {
          surf: 'blackSteel',
          relief: 90,
          seedA: 255,
          seedB: 38,
          lamps: 9,
          base: 50,
        });
      }
    }
  }
  // the front: a deep arch, a fan window with the glow of the fires behind it, and tall doors
  const n = 24;
  const y0 = 26;
  for (const [r0, r1, z, surf] of [
    [25, 29, Z + 3.4, 'brushedSteel'],
    [22.5, 25, Z + 2.4, 'copper'],
    [20.6, 22.5, Z + 1.5, 'copper'],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI;
      const b = ((i + 1) / n) * Math.PI;
      const p = (t: number, r: number, q: number): P3 => [
        Math.cos(t) * r,
        y0 + 14 + Math.sin(t) * r,
        q,
      ];
      const m = (a + b) / 2;
      face(k, p(a, r0, z), p(a, r1, z), p(b, r1, z), p(b, r0, z), [0, 0, 1], { surf });
      face(k, p(a, r1, z), p(b, r1, z), p(b, r1, Z), p(a, r1, Z), [Math.cos(m), Math.sin(m), 0], {
        surf,
      });
      face(k, p(a, r0, z), p(b, r0, z), p(b, r0, Z), p(a, r0, Z), [-Math.cos(m), -Math.sin(m), 0], {
        surf,
      });
    }
    for (const e of [-1, 1]) {
      k.box(surf, e * ((r0 + r1) / 2), 9, (z + Z) / 2, r1 - r0, y0 + 5, z - Z, {});
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    const b = ((i + 1) / n) * Math.PI;
    const p = (t: number, r: number): P3 => [Math.cos(t) * r, y0 + 14 + Math.sin(t) * r, Z + 0.4];
    face(k, p(a, 7), p(a, 20.6), p(b, 20.6), p(b, 7), [0, 0, 1], { relief: 12 }, 'lamp');
    if (i % 2 === 0) {
      tube(
        k,
        [Math.cos(a) * 6.4, y0 + 14 + Math.sin(a) * 6.4, Z + 0.9],
        [Math.cos(a) * 20.8, y0 + 14 + Math.sin(a) * 20.8, Z + 0.9],
        0.34,
        'blackSteel',
        5,
      );
    }
  }
  for (const r of [6.8, 11.5, 16.2]) {
    port(k, 0, y0 + 14, Z + 1, 0.4, r - 0.28, r + 0.28, 40, 'blackSteel');
  }
  port(k, 0, y0 + 14, Z + 0.7, 0, 0, 6.6, 28, 'blackSteel', 'lamp', 12);
  k.wall('lamp', [-20.4, 24, Z + 0.3], [1, 0, 0], [0, 0, 1], 40.8, 16, { relief: 12 });
  for (let i = -6; i <= 6; i++) k.box('blackSteel', i * 3.2, 24, Z + 0.7, 0.5, 16, 0.5, {});
  for (const y of [23, 31.6, 39.6]) k.box('blackSteel', 0, y, Z + 0.8, 41, 0.7, 0.8, {}, '');
  for (const x of [-11, 0, 11]) {
    k.box('greenSteel', x, 9, Z + 0.6, 8, 13, 0.8, {});
    k.box('darkSteel', x, 22.4, Z + 1.4, 3, 0.4, 1.2, { relief: 3 }, '', 'lamp');
  }
  for (let i = 0; i < 6; i++) {
    k.box('brushedSteel', 0, 0, Z + 5 + (5 - i) * 1.4, 44, 1.5 * (i + 1), 1.4, { base: 0 });
  }
  for (const e of [-1, 1]) {
    k.box('darkBronze', e * 32, 0, Z + 1.5, 9, 78, 9, { drip: 0.4, base: 0 });
    cornice(
      k,
      9,
      9,
      78,
      [
        [1, 0.8],
        [1, 1.5],
      ],
      'brushedSteel',
      0,
      e * 32,
      Z + 1.5,
    );
    k.lathe(
      'copper',
      e * 32,
      Z + 1.5,
      [
        [5, 80],
        [4.4, 84],
        [2.4, 91],
        [0.3, 101],
      ],
      8,
      { drip: 1 },
      false,
    );
  }
  // four stacks at the corners, banded in light
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const x = a * 47;
      const z = b * 34;
      k.box('darkBronze', x, 0, z, 21, 20, 21, { base: 0 });
      k.lathe(
        'darkBronze',
        x,
        z,
        [
          [9, 20],
          [7.4, 110],
          [6.4, 186],
        ],
        28,
        { drip: 1, base: 1 },
      );
      k.lathe(
        'brushedSteel',
        x,
        z,
        [
          [6.4, 184],
          [7.9, 187],
          [7.9, 191],
          [6.6, 192],
          [6.6, 196],
          [5.4, 196],
          [5.4, 190],
        ],
        28,
        { drip: 0.4 },
      );
      for (const y of [62, 106, 150]) {
        const r = 9 - ((y - 20) / 166) * 2.6 + 0.35;
        k.lathe(
          'brushedSteel',
          x,
          z,
          [
            [r, y - 2],
            [r + 0.7, y - 1.4],
            [r + 0.7, y + 1.4],
            [r, y + 2],
          ],
          28,
        );
        k.lathe(
          'darkSteel',
          x,
          z,
          [
            [r + 0.74, y - 0.5],
            [r + 0.74, y + 0.5],
          ],
          28,
          { relief: 1 },
          true,
          'lamp',
        );
      }
      k.box('darkSteel', x + 7, 191, z, 1.4, 1.4, 1.4, { relief: 2 }, '', 'lamp');
      tube(k, [x - a * 9, 40, z], [a * (W / 2), 34, z], 3.4, 'heatTitanium', 10);
      tube(k, [x - a * 8, 84, z], [a * (R - 4), S + 20, z * 0.8], 2.6, 'heatTitanium', 10);
    }
  }
  back();
}
