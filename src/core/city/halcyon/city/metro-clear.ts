import { toBeams } from './metro-plan';
import { type Kind, LOWS, PLOT, type Spot, TOWERS } from './plan';
import type { CityPlan, Tint } from './skyline-plan';

/** Least metres between a beam and a wall. Low buildings have canopies and signs that reach farther out. */
const TOWER = 4;
const LOW = 6;
/** Room a pillar or a fountain needs in the middle of a square. */
const SQUARE = 14;

/**
 * Takes out of the finished plan whatever the metro runs through. Done last, so that every building that stays is the one it would
 * have been without the metro: in the same place, of the same design and weathered alike.
 */
export function clearBeams(plan: CityPlan): CityPlan {
  const n = plan.towers.length;
  const free = (s: Spot, K: Kind, least: number): boolean =>
    toBeams(s.x, s.z, s.turn, K.w * s.sx, K.d * s.sx) > least;
  const tints: Tint[] = [];
  const keep = (list: readonly Spot[], kinds: readonly Kind[], least: number, from: number) =>
    list.filter((s, i) => {
      const ok = free(s, kinds[s.kind]!, least);
      if (ok) tints.push(plan.tints[from + i]!);
      return ok;
    });
  const towers = keep(plan.towers, TOWERS, TOWER, 0);
  const lows = keep(plan.lows, LOWS, LOW, n);
  const gone = plan.towers.filter((s) => !towers.includes(s));
  return {
    ...plan,
    towers,
    lows,
    tints,
    open: [...plan.open, ...gone].filter(
      (s) => toBeams(s.x, s.z, s.turn, PLOT, PLOT) > -SQUARE / 2,
    ),
  };
}
