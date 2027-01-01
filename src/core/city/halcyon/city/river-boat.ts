import type { Rng } from '../engine/rng';
import type { Kit } from './kit';
import { WATER_Y } from './river-plan';

/** A river barge at its moorings: a dark hull with a painted band, a long low cabin with lit windows, a striped awning. */
export function boat(k: Kit, x: number, z: number, r: Rng): void {
  const y = WATER_Y - 0.5;
  const top = WATER_Y + 1.05;
  const half = 9.5;
  const W = 2.1;
  // the outline of one side, from stern to bow, as [along, out]
  const side = [
    [-half, 1.5],
    [-half + 1.4, W],
    [half - 5, W],
    [half - 2, 1.45],
    [half, 0.12],
  ] as const;
  const paint = r.pick(['redEnamel', 'tealEnamel', 'ceramic'] as const);
  for (const e of [-1, 1]) {
    side.forEach(([a, w], i) => {
      const next = side[i + 1];
      if (!next) return;
      const [b, v] = next;
      const len = Math.hypot(b - a, v - w);
      const nx = (w - v) / len;
      const nz = (b - a) / len;
      const [p, q] =
        e > 0 ? [[a, w] as const, [b, v] as const] : [[b, v] as const, [a, w] as const];
      for (const [y0, y1, surf, out] of [
        [y, top - 0.45, 'darkSteel', 0],
        [top - 0.45, top, paint, 0.07],
      ] as const) {
        const at = (s: readonly [number, number], h: number) =>
          [x + s[0], h, z + e * (s[1] + out)] as const;
        k.quad('solid', at(p, y0), at(q, y0), at(q, y1), at(p, y1), [nx, 0, e * nz], { surf });
      }
    });
  }
  k.flat('solid', x - half + 0.2, z - 1.5, x + half - 2, z + 1.5, top - 0.18, { surf: 'timber' });
  k.box('timber', x - 1.6, top - 0.18, z, 10.6, 1.75, 2.9, { drip: 0.2 });
  k.box('ceramic', x - 1.6, top + 1.57, z, 11.2, 0.18, 3.4, {}, '');
  for (const e of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      k.box(
        'darkSteel',
        x - 5.8 + i * 2.1,
        top + 0.45,
        z + e * 1.44,
        1.3,
        0.75,
        0.1,
        { relief: 4 },
        'b',
        'lamp',
      );
    }
  }
  k.box('canvasRed', x + 5.3, top + 1.75, z, 2.7, 0.08, 3.2, {}, '');
  k.box('bronze', x - 6, top + 1.75, z + 0.7, 0.34, 1.4, 0.34);
}
