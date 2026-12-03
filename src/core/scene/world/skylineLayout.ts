/**
 * Pure skyline generator (no three.js): depth layers of box buildings on jittered grids, kept
 * clear of the prop footprints, with a low "vista corridor" in front of the deck so the hero
 * view looks down the street towards the singularity. Deterministic per seed (unit-tested).
 */
import { createRng, range, type Rng } from '@core/utils/random';
import { overlapsReserved, STREET_Y, type Footprint } from './layout';

export interface Building {
  x: number;
  z: number;
  /** Full width (x), depth (z) and height; the base sits on the street. */
  w: number;
  d: number;
  h: number;
  /** Per-building random 0–1 (window pattern) and lit-window ratio. */
  seed: number;
  lit: number;
  /** Near buildings with a neon roof/edge trim. */
  trim: boolean;
}

export interface LayerSpec {
  name: string;
  z: [number, number];
  x: [number, number];
  /** Grid cell size; a building fills 55–90 % of its cell. */
  cell: number;
  fill: number;
  /** Roof height range (world y). */
  top: [number, number];
  /** Buildings within `halfWidth` of x = 0 stay below `maxTop`. */
  corridor?: { halfWidth: number; maxTop: number };
  lit: [number, number];
  trimChance: number;
}

export const SKYLINE_LAYERS: readonly LayerSpec[] = [
  {
    name: 'near',
    z: [-118, -16],
    x: [-140, 140],
    cell: 22,
    fill: 0.8,
    top: [-55, 55],
    corridor: { halfWidth: 36, maxTop: -14 },
    lit: [0.18, 0.45],
    trimChance: 0.55,
  },
  {
    name: 'mid',
    z: [-280, -122],
    x: [-300, 300],
    cell: 32,
    fill: 0.85,
    top: [-15, 85],
    corridor: { halfWidth: 60, maxTop: 30 },
    lit: [0.12, 0.38],
    trimChance: 0,
  },
  {
    name: 'far',
    z: [-540, -288],
    x: [-560, 560],
    cell: 44,
    fill: 0.85,
    top: [10, 150],
    lit: [0.08, 0.3],
    trimChance: 0,
  },
];

function layerBuildings(spec: LayerSpec, rng: Rng, reserved?: readonly Footprint[]): Building[] {
  const out: Building[] = [];
  for (let z = spec.z[1] - spec.cell / 2; z > spec.z[0]; z -= spec.cell) {
    for (let x = spec.x[0] + spec.cell / 2; x < spec.x[1]; x += spec.cell) {
      if (rng() > spec.fill) continue;
      const w = spec.cell * range(rng, 0.55, 0.9);
      const d = spec.cell * range(rng, 0.55, 0.9);
      const slackX = (spec.cell - w) / 2;
      const slackZ = (spec.cell - d) / 2;
      const bx = x + range(rng, -slackX, slackX);
      const bz = z + range(rng, -slackZ, slackZ);
      // Draw the rest first so the stream stays aligned whether or not the cell is kept.
      const tallBias = rng();
      const seed = rng();
      const lit = range(rng, spec.lit[0], spec.lit[1]);
      const trim = rng() < spec.trimChance;
      if (overlapsReserved(bx, bz, w / 2, d / 2, reserved)) continue;
      // Mostly mid-height with a few tall towers (squared bias).
      let top = spec.top[0] + (spec.top[1] - spec.top[0]) * tallBias * tallBias;
      if (spec.corridor && Math.abs(bx) - w / 2 < spec.corridor.halfWidth)
        top = Math.min(top, spec.corridor.maxTop);
      out.push({ x: bx, z: bz, w, d, h: top - STREET_Y, seed, lit, trim });
    }
  }
  return out;
}

/** All box layers, nearest first. */
export function generateSkyline(seed = 0x5eed, reserved?: readonly Footprint[]): Building[][] {
  const rng = createRng(seed);
  return SKYLINE_LAYERS.map((spec) => layerBuildings(spec, rng, reserved));
}
