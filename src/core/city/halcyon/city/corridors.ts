/**
 * Ground that the river and the metro run over: nothing generated may stand on it. Every builder of the city asks
 * here, so that what runs through the city and what stands in it cannot disagree. No three.js: the worker that plans the
 * skyline reads it too (skyline.worker.ts).
 */

import { METRO_LANE } from './metro-plan';

/** The river: a ring round the Herald's tower (city/marks/skyline.ts), and one straight canal from it to the city's edge. */
export const RIVER = {
  x: 0,
  z: -1500,
  /** Metres from the tower's middle to the water's inner and outer bank. The tower's own wall is at 64. */
  inner: 84,
  outer: 122,
  /** Width of the paved quay outside the water. */
  quay: 9,
  /** Half the canal's width. It leaves the ring westward along z = -1500 and runs on past the last tower, as far as the road sheet does (street.ts): to the great dam in the haze (backdrop-works.ts). */
  half: 17,
  end: -13500,
} as const;

/** A strip that something long runs along: its middle line on the map, and half the width it needs. */
export interface Lane {
  points: readonly (readonly [number, number])[];
  half: number;
}

/** The metro (city/metro-plan.ts has its course). */
export const LANES: readonly Lane[] = [METRO_LANE];

function toSegment(
  x: number,
  z: number,
  [ax, az]: readonly [number, number],
  [bx, bz]: readonly [number, number],
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Metres from a place to the water's nearest bank or the quay beside it; negative over them. */
export function toRiver(x: number, z: number): number {
  const { x: X, z: Z, outer, quay, half, end } = RIVER;
  const ring = Math.hypot(x - X, z - Z) - outer;
  const canal = toSegment(x, z, [X, Z], [end, Z]) - half;
  return Math.min(ring, canal) - quay;
}

/** Whether something that reaches `r` metres round its middle would stand in a corridor. */
export const inCorridor = (x: number, z: number, r: number): boolean =>
  toRiver(x, z) < r ||
  LANES.some(({ points, half }) =>
    points.some((p, i) => i > 0 && toSegment(x, z, points[i - 1]!, p) < half + r),
  );
