import type { Quality } from '../engine/quality';
import { Rng, SEED } from '../engine/rng';
import { type Bucket, Kit, type Packed } from './kit';
import { clearBeams } from './metro-clear';
import { type Cap, type Kind, layout, LOWS, plainer, type Spot, TOWERS } from './plan';
import { SKINS } from './skins';

/*
 * What the skyline is made of, worked out without three.js, so that a worker can do it (skyline.worker.ts, ADR-122).
 * Everything comes from the seed: made here or there, it is the same to the last byte.
 */

/** Metres past the near distance (Quality.near) at which a sector goes back to its silhouettes: a gap, so it cannot flicker. */
export const HOLD = 40;

/** Metres from the route past which nobody on it can see a walker, nor what they walk round. */
export const WALKERS = 420;

/** Size of a sector along the canyon and across it. */
const DEPTH = 212;
const WIDTH = 215;
export const sectorOf = (s: Spot): string =>
  `${Math.floor(s.x / WIDTH)} ${Math.floor(s.z / DEPTH)}`;

export type Lod = 1 | 2;
export type Tint = [number, number, number];
export type Detail = Pick<Quality, 'near' | 'route' | 'plain'>;
/** Metres on the map from a place to the camera's route. */
export type Away = (x: number, z: number) => number;

export interface CityPlan {
  towers: Spot[];
  lows: Spot[];
  /** Blocks left without a tower: parks and squares. */
  open: Spot[];
  /** One to a building: the towers, then the low ones. */
  tints: Tint[];
  /** Where the numbers stand after planning: every shape draws its own from here. */
  state: number;
}

/** Which building stands where, and how its stone has weathered. */
export function planCity(cap: Cap, plain: boolean): CityPlan {
  const rng = new Rng(SEED).fork(5);
  const plan = layout(rng.fork(1), cap);
  if (plain) {
    plan.towers = plainer(plan.towers, TOWERS);
    plan.lows = plainer(plan.lows, LOWS);
  }
  // stone weathers differently from tower to tower: lighter, darker, warmer, cooler
  const tints = [...plan.towers, ...plan.lows].map((): Tint => {
    const v = rng.range(0.74, 1.2);
    const w = rng.range(-0.08, 0.08);
    return [v * (1 + w), v, v * (1 - w)];
  });
  return clearBeams({ ...plan, tints, state: rng.state });
}

/** Whether the camera, on its route, ever comes near enough to these buildings to see their detail. */
export function reached(list: readonly Spot[], q: Detail, away: Away): boolean {
  const far = q.near + HOLD + 60; // a building reaches some way out from its middle
  return !q.route || list.some((s) => away(s.x, s.z) < far);
}

export interface Shape {
  parts: [Bucket, Packed][];
  triangles: number;
}
export const shapeKey = (id: number, lod: Lod): string => `${id} ${lod}`;
/** Towers are numbered from 0 and low buildings from here. */
export const LOW_ID = 100;

/** One design at one detail level. */
export function shapeOf(id: number, lod: Lod, state: number): Shape {
  const K: Kind = id >= LOW_ID ? LOWS[id - LOW_ID]! : TOWERS[id]!;
  const k = new Kit();
  K.f(k, {
    w: K.w,
    d: K.d,
    h: K.h,
    skin: SKINS[K.skin],
    crown: K.crown,
    steps: 4,
    mast: K.mast,
    rng: new Rng(state).fork(id * 2 + lod),
    lod,
  });
  const { triangles } = k;
  // leaves, and the few lamps on far low roofs, are smaller than a pixel out there
  k.bins.delete('leaf');
  if (lod === 2 && id >= LOW_ID) k.bins.delete('lamp');
  return { parts: [...k.pack()], triangles };
}

/** Every shape that building this plan asks for. */
export function shapesFor(plan: CityPlan, q: Detail, away: Away): [number, Lod][] {
  const all = [
    ...plan.towers.map((s) => ({ s, id: s.kind })),
    ...plan.lows.map((s) => ({ s, id: LOW_ID + s.kind })),
  ];
  const sectors = new Map<string, typeof all>();
  for (const b of all) {
    const key = sectorOf(b.s);
    const own = sectors.get(key);
    if (own) own.push(b);
    else sectors.set(key, [b]);
  }
  const near = new Set<number>();
  for (const own of sectors.values()) {
    const seen = reached(
      own.map(({ s }) => s),
      q,
      away,
    );
    // walkers go round a building's foot, which is measured on its near shape
    for (const { s, id } of own) if (seen || away(s.x, s.z) <= WALKERS) near.add(id);
  }
  const far = new Set(all.map(({ id }) => id));
  return [
    ...[...near].map((id): [number, Lod] => [id, 1]),
    ...[...far].map((id): [number, Lod] => [id, 2]),
  ];
}
