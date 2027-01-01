import type { Rng } from '../engine/rng';
import { RIVER } from './corridors';
import type { Cap, Kind, Spot } from './plan';
import { BANKS, BRIDGE, CANAL_BRIDGES } from './river-plan';

/** Metres of street between the quay and the houses. */
const STREET = 7;
const EAST = -168;
const WEST = -1900;

/**
 * Houses in rows along both banks, wherever the city's blocks leave the ground by the water free, so that the canal has fronts
 * to run between. `choose` picks a design for a place.
 */
export function quayside(
  rng: Rng,
  cap: Cap,
  kinds: readonly Kind[],
  towers: readonly Spot[],
  lows: Spot[],
  tallest: number,
  choose: (x: number, z: number) => number,
): void {
  for (const side of [-1, 1]) {
    for (let x = EAST; x > WEST;) {
      const kind = choose(x, RIVER.z + side * 50);
      const K = kinds[kind]!;
      const sx = rng.range(0.84, 1.02);
      const w = (K.w * sx) / 2;
      const d = (K.d * sx) / 2;
      const mid = x - w;
      const z = RIVER.z + side * (BANKS + STREET + d);
      const free =
        CANAL_BRIDGES.every((b) => Math.abs(b - mid) > BRIDGE.half + w + 2) &&
        towers.every((t) => Math.max(Math.abs(t.x - mid) - w, Math.abs(t.z - z) - d) > 33) &&
        lows.every((l) => {
          const o = kinds[l.kind]!;
          const r = (Math.max(o.w, o.d) * l.sx) / 2 + 2;
          return Math.max(Math.abs(l.x - mid) - w, Math.abs(l.z - z) - d) > r;
        });
      const sy = Math.min(
        rng.range(0.75, 1.5),
        tallest / K.h,
        cap(mid, z, K.w * sx * 0.62) / (K.h * 1.15),
      );
      if (!free || sy < 0.4) {
        x -= 7;
        continue;
      }
      lows.push({ x: mid, z, turn: side < 0 ? 0 : Math.PI, sx, sy, kind });
      x = mid - w - rng.range(1.5, 7);
    }
  }
}
