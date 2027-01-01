import type { P3 } from './kit';
import { RIVER, toRiver } from './corridors';

/**
 * Measures of the river (city/corridors.ts has its course): heights, bridges, lamps, and what ground stands free of it.
 * Anything that crosses the water asks here. No three.js: the worker that plans the skyline reads it too.
 */

/** The water's level, and the top of the quays. The city's road sheet lies at -0.2. */
export const WATER_Y = -2.6;
export const QUAY_Y = 0.22;
/** Lowest the middle of anything that flies may come over the water: it skims, and never dives. */
export const SKIM_Y = WATER_Y + 1.4;
/** The island's own edge, and the free road outside the ring's quay where the avenue's lanes part. */
export const ISLAND = RIVER.inner;
export const RING_ROAD = 15;

/** The canal's quays are laid in lengths, the first of which begins here. */
export const LENGTH = 44;
export const MOUTH = -126;
/** Lengths with trees, lamps and railings: as far as free flight sees. The rest are bare walls in the haze. */
export const LENGTHS = 62;
const joint = (k: number): number => MOUTH - LENGTH * k;

/**
 * Road bridges: across the canal where the streets come down to it, and across the ring on the diagonals, which leaves the
 * tower's north, east and south faces free. `RING_BRIDGES` are angles about the tower, 0 towards +z and a quarter turn towards +x.
 */
export const CANAL_BRIDGES: readonly number[] = [3, 8, 14, 18, 26, 33, 38, 55].map(joint);
export const RING_BRIDGES: readonly number[] = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
export const BRIDGE = {
  /** Half the width over the parapets. */
  half: 8,
  /** Metres from the canal's middle to where a bridge meets the street. */
  foot: 44,
  /** The road's height at the crown; the lamps reach about 6 m above it. */
  crown: 5.7,
} as const;

/** Half the canal's width with its quays. */
export const BANKS = RIVER.half + RIVER.quay;

/** Place of the lamps beside the water (engine/water.ts draws their reflections from the same numbers). */
export const LAMPS = {
  /** Height of the glass. */
  y: 6.5,
  /** Along the canal: metres between two, and from the bank to them. The first pair of a length stands a quarter in. */
  gap: LENGTH / 2,
  back: 1.6,
  /** On the ring's outer quay, and round the island (city/avenue-parts.ts). */
  outer: { r: RIVER.outer + 2.6, n: 40 },
  inner: { r: 80.6, n: 24 },
} as const;
export const FIRST_LAMP = MOUTH - LAMPS.gap / 2;

/** Half the angle the canal's mouth takes out of the ring's outer bank. */
export const MOUTH_ANGLE = Math.asin(RIVER.half / RIVER.outer);
/** Whether an angle about the tower lies in the canal's mouth, widened by `m` metres to each side. */
export const atMouth = (a: number, m = 0): boolean =>
  Math.sin(a) < 0 && Math.abs(Math.cos(a)) * RIVER.outer < RIVER.half + m;

/** Every lamp on the quays whose glow is worth a halo: round the ring, and along the canal as far as it is furnished. */
export function quayLamps(lengths = LENGTHS): P3[] {
  const out: P3[] = [];
  const { r, n } = LAMPS.outer;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    if (!atMouth(a, 2)) {
      out.push([RIVER.x + Math.sin(a) * r, LAMPS.y, RIVER.z + Math.cos(a) * r]);
    }
  }
  for (let i = 0; i < lengths * 2; i++) {
    for (const s of [-1, 1]) {
      out.push([FIRST_LAMP - i * LAMPS.gap, LAMPS.y, RIVER.z + s * (RIVER.half + LAMPS.back)]);
    }
  }
  return out;
}

/** Metres from a place to what nothing may be built on beside the water: the ring's road, the quays, the feet of the bridges. */
function toShore(x: number, z: number): number {
  const ring = Math.hypot(x - RIVER.x, z - RIVER.z) - RIVER.outer - RIVER.quay - RING_ROAD;
  const dz = Math.max(0, Math.abs(z - RIVER.z) - BRIDGE.foot);
  let bridge = Infinity;
  for (const b of CANAL_BRIDGES) bridge = Math.min(bridge, Math.hypot(x - b, dz) - BRIDGE.half - 1);
  return Math.min(toRiver(x, z), ring, bridge);
}

/** Whether a square block (`half` its side, turned) would reach over the quays. Its corners and the middles of its sides are enough: the shore is never sharper. */
export function onShore(x: number, z: number, half: number, turn: number, depth = half): boolean {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const u = i * half;
      const v = j * depth;
      if (toShore(x + u * c + v * s, z - u * s + v * c) < 0) return true;
    }
  }
  return false;
}

/** How low a flying thing may come at a place: `low` over streets, and down to the water between the banks, sloping from one to the other. */
export function floorAt(x: number, z: number, low: number): number {
  const q = Math.hypot(x - RIVER.x, z - RIVER.z);
  const ring = Math.min(RIVER.outer - q, q - RIVER.inner);
  const canal = x < RIVER.x - RIVER.inner ? RIVER.half - Math.abs(z - RIVER.z) : -1;
  const in2 = Math.min(1, Math.max(0, (Math.max(ring, canal) - 0.5) / 5.5));
  return low + (SKIM_Y - low) * in2 * in2 * (3 - 2 * in2);
}
