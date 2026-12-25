import type { Rng } from '../../engine/rng';
import { norm, type Kit, type P3 } from '../kit';
import type { Surf } from '../surfaces';
/** Soft things built from a height field: linen with real folds, pillows, a knitted throw. */

/** Smooth noise on a lattice, the same every time. */
export function noise(seed: number): (x: number, y: number) => number {
  const h = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = s(x - i);
    const v = s(y - j);
    return (
      (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) +
      (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v -
      0.5
    );
  };
}
/** A sheet over a rectangle: `at` gives each point for u and v from 0 to 1. Normals are taken from the surface, so folds catch the light. */
export function sheet(
  k: Kit,
  nu: number,
  nv: number,
  at: (u: number, v: number) => P3,
  surf: Surf,
  ao: number,
): void {
  const P = (i: number, j: number) => at(i / nu, j / nv);
  const N = (i: number, j: number): P3 => {
    const a = P(i - 0.5, j);
    const b = P(i + 0.5, j);
    const c = P(i, j - 0.5);
    const d = P(i, j + 0.5);
    const x: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const y: P3 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    return norm(y[1] * x[2] - y[2] * x[1], y[2] * x[0] - y[0] * x[2], y[0] * x[1] - y[1] * x[0]);
  };
  const p = Array.from({ length: nu + 1 }, (_, i) =>
    Array.from({ length: nv + 1 }, (_, j) => [P(i, j), N(i, j)] as const),
  );
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = p[i]![j + 1]!;
      const b = p[i + 1]![j + 1]!;
      const c = p[i + 1]![j]!;
      const d = p[i]![j]!;
      k.quad(
        'solid',
        a[0],
        b[0],
        c[0],
        d[0],
        a[1],
        { surf, u0: d[0][0], v0: d[0][2], ao: [ao, ao] },
        b[1],
        d[1],
        c[1],
      );
    }
  }
}
/** Duvet: pushed back at one corner, with long folds running down and small creases across them, hanging over three sides. */
export function duvet(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  l: number,
  surf: Surf,
  ao: number,
): void {
  const n = noise(3);
  const m = noise(11);
  const over = 0.34;
  sheet(
    k,
    56,
    64,
    (u, v) => {
      const X = (u - 0.5) * (w + over * 2);
      const Z = (v - 0.5) * (l + over);
      const ex = Math.max(0, Math.abs(X) - w / 2);
      const ez = Math.max(0, Z - l / 2 + over / 2);
      const bend = 1 - Math.min(1, v * 3.2);
      const fold =
        Math.abs(n(X * 1.7 + Z * 0.7, Z * 0.55)) * 0.16 +
        Math.abs(m(X * 4.1 - Z * 1.6, Z * 2.3 + X)) * 0.055 +
        bend * bend * 0.1 * (0.6 + n(X * 3, 4));
      const drop = Math.min(0.42, ex * 1.35 + ez * 1.35);
      return [
        x + Math.sign(X) * Math.min(Math.abs(X), w / 2 + 0.05 + ex * 0.16),
        y + 0.05 + fold * (ex || ez ? 0.35 : 1) - drop,
        z + Math.min(Z, l / 2 - over / 2 + 0.05 + ez * 0.12),
      ];
    },
    surf,
    ao,
  );
}
/** Pillow: plump, with a dent where a head lay and pinched corners. */
export function pillow(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  turn: number,
  surf: Surf,
  ao: number,
): void {
  const back = k.at(x, y, z, turn);
  const n = noise(w * 31);
  const f = (u: number, v: number) => {
    const a = 1 - Math.abs(u * 2 - 1) ** 3.2;
    const b = 1 - Math.abs(v * 2 - 1) ** 3.2;
    return Math.max(0, a * b) ** 0.38;
  };
  for (const e of [1, -1]) {
    sheet(
      k,
      14,
      12,
      (u0, v) => {
        const u = e > 0 ? u0 : 1 - u0;
        const t = f(u, v);
        const dent =
          e > 0 ? Math.exp(-(((u - 0.45) / 0.2) ** 2) - ((v - 0.5) / 0.28) ** 2) * 0.3 : 0;
        return [
          (u - 0.5) * w * (0.93 + 0.07 * t),
          h * 0.5 + e * h * 0.5 * t * (1 - dent) + n(u * 5, v * 4) * 0.018 * t,
          (v - 0.5) * d * (0.93 + 0.07 * t),
        ];
      },
      surf,
      ao,
    );
  }
  back();
}
/** A knitted throw: thick ribs, edges that wander, a fringe. */
export function throwOver(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  surf: Surf,
  ao: number,
  r: Rng,
): void {
  const n = noise(23);
  sheet(
    k,
    60,
    20,
    (u, v) => {
      const X = (u - 0.5) * (w + 0.7);
      const ex = Math.max(0, Math.abs(X) - w / 2);
      return [
        x + Math.sign(X) * Math.min(Math.abs(X), w / 2 + 0.09),
        y +
          0.15 +
          Math.abs(n(X * 1.9, v * 2)) * 0.12 +
          Math.sin(u * 190) * 0.007 -
          Math.min(0.4, ex * 1.4),
        z + (v - 0.5) * d + n(X * 1.4, 7) * 0.16,
      ];
    },
    surf,
    ao,
  );
  for (let i = 0; i < 30; i++) {
    for (const e of [-1, 1]) {
      k.box(
        surf,
        x + (i / 29 - 0.5) * w * 0.98,
        y + 0.09,
        z + e * (d / 2 + 0.07) + r.range(-0.05, 0.05),
        0.014,
        0.05,
        0.13,
        { ao: [ao, ao] },
      );
    }
  }
}
