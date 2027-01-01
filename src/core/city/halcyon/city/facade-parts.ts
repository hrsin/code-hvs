import type { Kit, P3 } from './kit';
import type { Rng } from '../engine/rng';
import { glazeOf } from './glaze';
import type { Surf } from './surfaces';

/** The character of a tower's walls. Real depth everywhere: piers stand proud, windows sit back. */
export interface Skin {
  wall: Surf;
  pier: Surf;
  trim: Surf;
  spandrel: Surf;
  metal: Surf;
  relief: number;
  pierRelief: number;
  bay: number;
  pierW: number;
  pierD: number;
  major: number; // every how many bays a deeper pier stands, 0 for none
  floor: number;
  winH: number;
  style: number;
  lit: number;
  recess: number;
  plant: number; // plant floor every n storeys
  bands: boolean; // horizontal ledges at each floor instead of vertical piers
}

export interface Run {
  o: P3;
  r: P3;
  n: P3;
  w: number;
  y0: number;
  y1: number;
  lamps?: boolean;
  ledge?: number;
  corner?: number;
}

/** Window brightness bias as a byte: 100 is the city's average. */
export const lean = (S: Skin) => Math.min(255, Math.round(S.lit * 100));

export const at = (R: Run, u: number, y: number, d: number): P3 => [
  R.o[0] + R.r[0] * u + R.n[0] * d,
  y,
  R.o[2] + R.r[2] * u + R.n[2] * d,
];

/** An upright bar on a wall: front and both cheeks. */
export function pier(
  k: Kit,
  R: Run,
  u: number,
  w: number,
  d: number,
  back: number,
  y0: number,
  y1: number,
  surf: Surf,
  relief: number,
  lamps: number,
  drip: number,
): void {
  const f = {
    surf,
    relief,
    drip,
    base: y0 - R.y0 + (lamps ? 0 : 0.2),
    u0: u - w / 2,
    v0: y0,
    lamps,
  };
  const L = at(R, u - w / 2, y0, d);
  const h = y1 - y0;
  const neg: P3 = [-R.r[0], 0, -R.r[2]];
  const inn: P3 = [-R.n[0], 0, -R.n[2]];
  k.wall('solid', L, R.r, R.n, w, h, f);
  const side = {
    surf,
    drip,
    base: f.base,
    v0: y0,
    lamps,
    u0: u,
    ao: [0.8, 0.8] as [number, number],
  };
  k.wall('solid', at(R, u - w / 2, y0, back), R.n, neg, d - back, h, side);
  k.wall('solid', at(R, u + w / 2, y0, d), inn, R.r, d - back, h, side);
}

/** A ledge running along a wall. */
export function ledge(
  k: Kit,
  R: Run,
  u0: number,
  u1: number,
  y: number,
  h: number,
  d: number,
  surf: Surf,
  relief = 0,
  ends = true,
): void {
  const w = u1 - u0;
  const neg: P3 = [-R.r[0], 0, -R.r[2]];
  const inn: P3 = [-R.n[0], 0, -R.n[2]];
  k.wall('solid', at(R, u0, y, d), R.r, R.n, w, h, { surf, relief, drip: 0.05, u0, v0: y });
  k.quad(
    'solid',
    at(R, u0, y + h, d),
    at(R, u1, y + h, d),
    at(R, u1, y + h, 0),
    at(R, u0, y + h, 0),
    [0, 1, 0],
    { surf, u0, v0: 0 },
  );
  k.quad('solid', at(R, u0, y, 0), at(R, u1, y, 0), at(R, u1, y, d), at(R, u0, y, d), [0, -1, 0], {
    surf,
    u0,
    v0: 0,
    ao: [0.35, 0.7],
  });
  if (ends) {
    k.wall('solid', at(R, u0, y, 0), R.n, neg, d, h, { surf });
    k.wall('solid', at(R, u1, y, d), inn, R.r, d, h, { surf });
  }
}

/** One window with sill, cheeks and head, the pane set back by `z`. */
export function opening(
  k: Kit,
  R: Run,
  u: number,
  w: number,
  y: number,
  h: number,
  z: number,
  S: Skin,
  seed: Rng,
  floorSeed: number,
  base: number,
): void {
  const neg: P3 = [-R.r[0], 0, -R.r[2]];
  const s = { surf: S.trim, ao: [0.72, 0.6] as [number, number], drip: 0.4 };
  k.quad(
    'glass',
    at(R, u, y, -z),
    at(R, u + w, y, -z),
    at(R, u + w, y + h, -z),
    at(R, u, y + h, -z),
    R.n,
    {
      seedA: seed.int(0, 255),
      seedB: seed.int(0, 255),
      relief: S.style + glazeOf(S) * 2,
      lamps: floorSeed,
      base,
      ao: [0.95, 0.6],
    },
  );
  const q = k.bins.get('glass')!;
  for (let i = 1; i <= 4; i++) q.aux[q.aux.length - i * 4] = lean(S);
  k.wall('solid', at(R, u, y, 0), [-R.n[0], 0, -R.n[2]], R.r, z, h, s);
  k.wall('solid', at(R, u + w, y, -z), R.n, neg, z, h, s);
  k.quad(
    'solid',
    at(R, u, y + h, -z),
    at(R, u + w, y + h, -z),
    at(R, u + w, y + h, 0),
    at(R, u, y + h, 0),
    [0, -1, 0],
    { ...s, ao: [0.5, 0.75] },
  );
  ledge(k, R, u - 0.08, u + w + 0.08, y - 0.16, 0.16, 0.16, S.trim);
  k.quad(
    'solid',
    at(R, u, y, 0),
    at(R, u + w, y, 0),
    at(R, u + w, y, -z),
    at(R, u, y, -z),
    [0, 1, 0],
    { surf: S.trim, ao: [0.9, 0.6] },
  );
}
