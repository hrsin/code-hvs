import type { Rng } from '../engine/rng';
import type { Kit, P3 } from './kit';
import { facade, type Lod } from './facade';
import type { Run, Skin } from './facade-parts';
import type { Surf } from './surfaces';
/** The four walls of a rectangle, each described as a run seen from outside. */
export function sides(w: number, d: number, y0: number, y1: number, x = 0, z = 0): Run[] {
  const X = w / 2;
  const Z = d / 2;
  return [
    { o: [x - X, 0, z + Z], r: [1, 0, 0], n: [0, 0, 1], w, y0, y1 },
    { o: [x + X, 0, z + Z], r: [0, 0, -1], n: [1, 0, 0], w: d, y0, y1 },
    { o: [x + X, 0, z - Z], r: [-1, 0, 0], n: [0, 0, -1], w, y0, y1 },
    { o: [x - X, 0, z - Z], r: [0, 0, 1], n: [-1, 0, 0], w: d, y0, y1 },
  ];
}
/** Moulding around a rectangle: steps of [height, projection], bottom to top. */
export function cornice(
  k: Kit,
  w: number,
  d: number,
  y: number,
  steps: readonly (readonly [number, number])[],
  surf: Surf,
  relief = 0,
  x = 0,
  z = 0,
): number {
  for (const [h, p] of steps) {
    for (const R of sides(w, d, y, y + h, x, z)) {
      const f = { surf, relief: p > 0.5 ? 0 : relief, drip: 0.05, u0: 0 };
      k.wall(
        'solid',
        [R.o[0] + R.n[0] * p - R.r[0] * p, y, R.o[2] + R.n[2] * p - R.r[2] * p],
        R.r,
        R.n,
        R.w + p * 2,
        h,
        f,
      );
    }
    const X = w / 2 + p;
    const Z = d / 2 + p;
    k.flat('solid', x - X, z - Z, x + X, z + Z, y + h, { surf });
    k.flat('solid', x - X, z - Z, x + X, z + Z, y, { surf, ao: [0.5, 0.5] }, false);
    y += h;
  }
  return y;
}
/** Small teeth under a cornice. */
export function dentils(
  k: Kit,
  w: number,
  d: number,
  y: number,
  h: number,
  p: number,
  step: number,
  surf: Surf,
): void {
  for (const R of sides(w, d, y, y + h)) {
    for (let u = step / 2; u < R.w; u += step) {
      const c: P3 = [
        R.o[0] + R.r[0] * u + R.n[0] * p * 0.5,
        y,
        R.o[2] + R.r[2] * u + R.n[2] * p * 0.5,
      ];
      const along = Math.abs(R.r[0]) > 0.5;
      k.box(
        surf,
        c[0],
        y,
        c[2],
        along ? step * 0.5 : p,
        h,
        along ? p : step * 0.5,
        { drip: 0.1 },
        't',
      );
    }
  }
}
/** The walkway left where a tower steps in: paving, parapet, lamps, planting and the odd door. */
export function terrace(
  k: Kit,
  w: number,
  d: number,
  iw: number,
  id: number,
  y: number,
  S: Skin,
  lod: Lod,
  rng: Rng,
  lampStep = 0,
): void {
  k.flat('solid', -w / 2, -d / 2, w / 2, d / 2, y, { surf: 'pavers', ao: [0.8, 0.8] });
  const T = 0.45;
  const H = 1.15;
  if (lod === 2) return;
  for (const R of sides(w, d, y, y + H)) {
    k.wall('solid', [R.o[0], y, R.o[2]], R.r, R.n, R.w, H, {
      surf: S.wall,
      relief: 0,
      drip: 0.1,
      u0: 0,
    });
    const o: P3 = [R.o[0] + R.r[0] * R.w - R.n[0] * T, y, R.o[2] + R.r[2] * R.w - R.n[2] * T];
    k.wall('solid', o, [-R.r[0], 0, -R.r[2]], [-R.n[0], 0, -R.n[2]], R.w, H, {
      surf: S.wall,
      drip: 0.1,
      base: 0,
    });
  }
  for (const [x, z, a, b] of [
    [0, d / 2 - T / 2, w + 0.3, T + 0.3],
    [0, -d / 2 + T / 2, w + 0.3, T + 0.3],
    [w / 2 - T / 2, 0, T + 0.3, d - T],
    [-w / 2 + T / 2, 0, T + 0.3, d - T],
  ] as const) {
    k.box(S.trim, x, y + H, z, a, 0.18, b, {}, '');
  }
  if (lampStep <= 0) return;
  const gap = Math.min((w - iw) / 2, (d - id) / 2);
  for (const R of sides(iw, id, y, y + 1)) {
    const c = Math.min(2.4, R.w * 0.08);
    const n = Math.max(1, Math.round((R.w - c * 2) / lampStep));
    const st = (R.w - c * 2) / n;
    for (let i = 0; i <= n; i++) {
      const u = c + i * st;
      const p = 1.35 + (S.pierD ?? 0);
      const x = R.o[0] + R.r[0] * u + R.n[0] * p;
      const z = R.o[2] + R.r[2] * u + R.n[2] * p;
      k.box(S.metal, x, y, z, 0.5, 0.28, 0.5, {});
      k.flat('lamp', x - 0.17, z - 0.17, x + 0.17, z + 0.17, y + 0.29, { relief: 1 });
    }
  }
  if (lod === 0 && gap > 3.2) {
    for (const R of sides(w, d, y, y + 1)) {
      for (let u = 4; u < R.w - 6; u += rng.range(7, 16)) {
        const l = rng.range(2.2, 5);
        const x = R.o[0] + R.r[0] * (u + l / 2) - R.n[0] * 1.15;
        const z = R.o[2] + R.r[2] * (u + l / 2) - R.n[2] * 1.15;
        const al = Math.abs(R.r[0]) > 0.5;
        planter(k, x, y, z, al ? l : 0.9, al ? 0.9 : l, rng);
      }
    }
  }
}
/** Stone box with a loose hedge or a few shrubs. */
export function planter(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  rng: Rng,
  h = 0.65,
): void {
  k.box('kerb', x, y, z, w, h, d, { base: 0 }, 'bt');
  k.flat('solid', x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h - 0.06, { surf: 'soil' });
  const n = Math.ceil(Math.max(w, d) / 0.55);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    bush(
      k,
      x + (w > d ? t * w : 0) + rng.range(-0.1, 0.1),
      y + h,
      z + (w > d ? 0 : t * d) + rng.range(-0.1, 0.1),
      rng.range(0.4, 0.75),
      rng,
    );
  }
}
/** Crossed leaf cards around a point; the shader cuts them into foliage. */
export function bush(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  rng: Rng,
  cards = 7,
): void {
  for (let i = 0; i < cards; i++) {
    const a = rng.range(0, 6.28);
    const e = rng.range(-0.2, 0.9);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const px = x + c * r * 0.35;
    const pz = z + s * r * 0.35;
    const py = y + r * (0.55 + e * 0.35);
    const tilt = rng.range(-0.5, 0.5);
    const R = r * rng.range(0.75, 1.1);
    const rx = -s * R;
    const rz = c * R;
    const ux = c * tilt * R;
    const uz = s * tilt * R;
    const uy = R * 0.9;
    k.quad(
      'leaf',
      [px - rx - ux, py - uy, pz - rz - uz],
      [px + rx - ux, py - uy, pz + rz - uz],
      [px + rx + ux, py + uy, pz + rz + uz],
      [px - rx + ux, py + uy, pz - rz + uz],
      [c * 0.6, 0.75, s * 0.6],
      { seedA: rng.int(0, 255), seedB: rng.int(0, 255), ao: [0.45, 1] },
    );
  }
}
export function tree(k: Kit, x: number, y: number, z: number, h: number, rng: Rng): void {
  k.lathe(
    'timber',
    x,
    z,
    [
      [0.16, y],
      [0.11, y + h * 0.55],
    ],
    6,
  );
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 * 1.6;
    const r = h * 0.2 * (i % 3 === 0 ? 0.3 : 1);
    bush(
      k,
      x + Math.cos(a) * r,
      y + h * (0.45 + 0.42 * (i / n)),
      z + Math.sin(a) * r,
      h * 0.19,
      rng,
      8,
    );
  }
}
/** A full storey block: walls on all four sides, then a moulding. Returns the height reached. */
export function block(
  k: Kit,
  w: number,
  d: number,
  y0: number,
  y1: number,
  S: Skin,
  lod: Lod,
  rng: Rng,
  lamps = false,
  x = 0,
  z = 0,
): number {
  for (const R of sides(w, d, y0, y1, x, z)) facade(k, { ...R, lamps }, S, lod, rng);
  return y1;
}
