import type { Skin } from './facade-parts';
import { SURFACES, type Surf } from './surfaces';

/** The coatings a real window may wear: none, a light one that suits any metal wall, then one for each kind of glass wall. */
const KINDS = [
  'smokeGlass',
  'tealGlass',
  'bronzeGlass',
  'clearGlass',
  'blackGlass',
  'mattBlackGlass',
] as const satisfies readonly Surf[];

/** Tint and strength of each coating, for the window shader. A window lets you look in, so it mirrors less than the wall. */
export const GLAZES: readonly (readonly [number, number, number, number])[] = [
  [0.02, 0.026, 0.028, 0],
  [0.26, 0.31, 0.34, 0.5],
  ...KINDS.map((n): readonly [number, number, number, number] => [...SURFACES[n].a, 0.82]),
];

/** Which coating goes with a wall: that of its glass, wherever it has some. */
export function glazeOf(S: Skin): number {
  const i = KINDS.findIndex((n) => n === S.spandrel || n === S.wall);
  return i < 0 ? 1 : i + 2;
}
