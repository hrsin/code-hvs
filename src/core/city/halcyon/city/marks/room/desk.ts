import type { Kit, P3 } from '../../kit';
import { glowing, IN, piece } from './shell';
import { Rng } from '../../../engine/rng';
import { loft } from '../../forms';
import { face, tube } from '../../form-parts';
import { bush } from '../../parts';
import { keyboard, deskThings, benchEnd } from './desk-things';

/** Three monitors on bronze stems. */
function monitors(k: Kit, H: number): void {
  // three monitors: slim black cases on bronze stems
  for (const [x, z, w, h, turn, y] of [
    [2.7, -3.16, 1.24, 0.5, 0, 1.36],
    [1.62, -2.99, 0.62, 0.42, 0.42, 1.3],
    [3.78, -2.99, 0.62, 0.42, -0.42, 1.3],
  ] as const) {
    const u = k.at(x, 0, z, turn);
    piece(k, 'ironwork', 0, y - h / 2 - 0.022, -0.062, w + 0.036, h + 0.044, 0.05, 0.6);
    for (const e of [-1, 1]) {
      piece(
        k,
        'ironwork',
        (e * (w + 0.022)) / 2,
        y - h / 2 - 0.022,
        -0.028,
        0.014,
        h + 0.044,
        0.03,
        0.6,
      );
      piece(
        k,
        'ironwork',
        0,
        y + (e * (h + 0.026)) / 2 - 0.009,
        -0.028,
        w + 0.036,
        0.018,
        0.03,
        0.6,
      );
    }
    k.lathe(
      'bronze',
      0,
      -0.12,
      [
        [0.14, H],
        [0.14, H + 0.014],
        [0.022, H + 0.022],
        [0.02, y - 0.05],
      ],
      18,
      { ao: [IN, IN] },
    );
    piece(k, 'bronze', 0, y - 0.07, -0.09, 0.16, 0.14, 0.05);
    glowing(k, 0, y - h / 2 - 0.014, -0.002, 0.03, 0.006, 0.004, 5);
    u();
  }
}

/** The desk: a walnut kidney on bronze legs, and everything a long evening leaves on it. */
export function deskCorner(k: Kit, r: Rng): void {
  const X = 2.7;
  const Z = -2.95;
  const H = 0.75;
  const n = 22;
  const arc = (R: number, s: 1 | -1, a = 0.62): [number, number][] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = (s > 0 ? i / n : 1 - i / n) * 2 - 1;
      const q = t * a;
      return [X + Math.sin(q) * R, Z + 2.86 - Math.cos(q) * R];
    });
  const top = [...arc(2.36, 1), ...arc(3.3, -1)];
  const lip = [...arc(2.33, 1), ...arc(3.33, -1)];
  loft(
    k,
    [
      { y: H - 0.075, pts: lip },
      { y: H - 0.055, pts: lip },
    ],
    { surf: 'bronze', ao: [IN, IN] },
  );
  loft(
    k,
    [
      { y: H - 0.055, pts: top },
      { y: H, pts: top },
    ],
    { surf: 'walnut', ao: [IN, IN] },
  );
  for (let i = 0; i < n; i++) {
    const v = (q: readonly [number, number], y: number): P3 => [q[0], y, q[1]];
    const a = top[i]!;
    const b = top[i + 1]!;
    const c = top[2 * n - i]!;
    const d = top[2 * n + 1 - i]!;
    face(k, v(a, H), v(b, H), v(c, H), v(d, H), [0, 1, 0], {
      surf: 'walnut',
      ao: [IN * 1.5, IN * 1.5],
      u0: i * 0.16,
    });
    face(k, v(a, H - 0.075), v(b, H - 0.075), v(c, H - 0.075), v(d, H - 0.075), [0, -1, 0], {
      surf: 'walnut',
      ao: [0.2, 0.2],
    });
  }
  for (const a of [-0.54, 0.54]) {
    for (const R of [2.5, 3.16]) {
      const x = X + Math.sin(a) * R;
      const z = Z + 2.86 - Math.cos(a) * R;
      k.lathe(
        'bronze',
        x,
        z,
        [
          [0.018, 0],
          [0.036, H - 0.08],
        ],
        10,
        { ao: [IN, IN] },
      );
      k.lathe(
        'brass',
        x,
        z,
        [
          [0.022, 0],
          [0.024, 0.06],
        ],
        10,
        { ao: [IN, IN] },
      );
    }
  }
  monitors(k, H);
  keyboard(k, H);
  deskThings(k, H);
  benchEnd(k, r, H);
  // banker's lamp, pens in a cup, one small succulent
  k.lathe(
    'brass',
    1.36,
    -2.98,
    [
      [0.075, H],
      [0.075, H + 0.016],
      [0.012, H + 0.03],
      [0.01, H + 0.34],
    ],
    20,
    { ao: [0.7, 0.7] },
  );
  const lamp = k.at(1.36, H + 0.34, -2.93, 0.2);
  for (let i = 0; i < 9; i++) {
    const p = (j: number, x: number, q: number): P3 => {
      const t = (j / 9) * Math.PI;
      return [x, Math.sin(t) * q * 0.9, -Math.cos(t) * q];
    };
    const m = ((i + 0.5) / 9) * Math.PI;
    face(
      k,
      p(i, -0.15, 0.07),
      p(i, 0.15, 0.07),
      p(i + 1, 0.15, 0.07),
      p(i + 1, -0.15, 0.07),
      [0, Math.sin(m), -Math.cos(m)],
      { surf: 'greenSteel', ao: [0.9, 0.9] },
    );
  }
  glowing(k, 0, 0.004, 0, 0.25, 0.012, 0.03, 1);
  lamp();
  k.lathe(
    'ceramic',
    1.78,
    -2.7,
    [
      [0.032, H],
      [0.036, H + 0.09],
      [0.033, H + 0.09],
    ],
    16,
    { ao: [0.7, 0.7] },
  );
  for (let i = 0; i < 6; i++) {
    tube(
      k,
      [1.78, H + 0.02, -2.7],
      [1.78 + r.range(-0.05, 0.05), H + r.range(0.13, 0.17), -2.7 + r.range(-0.05, 0.05)],
      0.0036,
      r.pick(['hazard', 'redEnamel', 'darkSteel', 'plasterBlue'] as const),
      5,
    );
  }
  k.lathe(
    'terracotta',
    4.42,
    -2.2,
    [
      [0.045, H],
      [0.06, H + 0.09],
      [0.054, H + 0.09],
      [0.052, H + 0.08],
    ],
    18,
    { ao: [0.7, 0.7] },
  );
  bush(k, 4.42, H + 0.08, -2.2, 0.08, r, 8);
}
