import { Wide } from './wide';
import type { Mats } from './block';
import type { Rng } from '../engine/rng';
import type { Cap, Spot } from './plan';
import { SKINS } from './skins';
import { Kit } from './kit';
import { block } from './parts';
import type { Copy } from './repeat';
import { blockOf, inStrip } from './limit';
import { Box3 } from 'three/webgpu';
import { H } from './plots';
import { inCorridor, toRiver } from './corridors';

/** Half the side of a paved block. Lamps stand 1.4 m in from its kerb and trees 3 m. */
export const BLOCK_HALF = H;

/** The city beyond the city: plain stepped towers out to where the haze closes, so no view finds an edge. */
export class Outskirts extends Wide {
  /** Blocks of the strip along the limit that carry a tower, so that its streets run round them. */
  readonly taken = new Set<string>();
  constructor(m: Mats, rng: Rng, inner: readonly Spot[], cap: Cap) {
    super();
    const skins = [SKINS.lime, SKINS.stream, SKINS.brick, SKINS.granite, SKINS.dark, SKINS.pink];
    const shapes = skins.map((S, i) => {
      const k = new Kit();
      const r = rng.fork(i);
      const TALL = 300;
      const w = 56 + (i % 3) * 8;
      let y = 0;
      const steps = 2 + (i % 3);
      for (let s = 0; s < steps; s++) {
        const f = 1 - s * (0.17 + (i % 2) * 0.05);
        const y1 = s === steps - 1 ? TALL : TALL * (0.42 + (0.58 * (s + 1)) / (steps + 0.6));
        block(k, w * f, w * f * 0.94, y, y1, S, 2, r);
        k.box('limestoneTrim', 0, y1, 0, w * f + 1.4, 2.4, w * f * 0.94 + 1.4);
        y = y1;
      }
      const top = w * (1 - (steps - 1) * 0.2);
      if (i % 4 === 0) {
        k.lathe(
          'copper',
          0,
          0,
          [
            [top * 0.42, y],
            [top * 0.4, y + 10],
            [top * 0.24, y + 22],
            [0.4, y + 27],
          ],
          12,
        );
      } else if (i % 4 === 1) {
        k.lathe(
          'galvanised',
          0,
          0,
          [
            [top * 0.34, y],
            [top * 0.26, y + 16],
            [1.6, y + 48],
            [0.5, y + 74],
          ],
          8,
        );
      } else if (i % 4 === 2) {
        k.box('brass', 0, y, 0, top * 0.5, 14, top * 0.5);
        k.box('bronze', 0, y + 14, 0, top * 0.26, 14, top * 0.26);
      } else k.box('verdigris', 0, y, 0, top * 0.6, 8, top * 0.6);
      return k;
    });
    const near = new Set<string>();
    const key = (x: number, z: number) => `${Math.round(x / 130)} ${Math.round(z / 130)}`;
    for (const t of inner) {
      for (const dx of [-1, 0, 1]) {
        for (const dz of [-1, 0, 1]) near.add(key(t.x + dx * 110, t.z + dz * 110));
      }
    }
    const at: (Copy & { kind: number })[] = [];
    const MID = -900;
    const REACH = 6600;
    for (let gx = -REACH; gx <= REACH; gx += 150) {
      for (let gz = -REACH; gz <= REACH; gz += 150) {
        let x = gx + rng.range(-52, 52);
        let z = MID + gz + rng.range(-52, 52);
        const strip = inStrip(x, z);
        if (strip) {
          x = blockOf(x);
          z = blockOf(z);
        }
        const d = Math.hypot(x, z - MID);
        if (
          d > REACH ||
          Math.abs(x) < 80 ||
          inCorridor(x, z, 44) ||
          toRiver(x, z) < 58 ||
          near.has(key(x, z)) ||
          rng.chance(0.18 + 0.5 * (d / REACH) ** 2)
        ) {
          continue;
        }
        // clusters of height with low ground between them, sinking towards the edge of the map
        const wave =
          0.62 + 0.42 * Math.sin(x / 720 + 0.6) * Math.sin(z / 830 + 1.1) + rng.range(-0.22, 0.24);
        const sy = Math.min(
          Math.max(0.16, wave * (rng.chance(0.05) ? 1.6 : 1)),
          cap(x, z, 44) / 380,
        );
        if (strip) {
          if (this.taken.has(`${x} ${z}`)) continue;
          this.taken.add(`${x} ${z}`);
        }
        if (sy > 0.12) {
          at.push({
            x,
            z,
            turn:
              rng.int(0, 3) * (Math.PI / 2) + (strip ? 0 : 0.35 * Math.sin(x / 1900 + z / 2300)),
            kind: rng.int(0, shapes.length - 1),
            sx: rng.range(0.78, 1.25),
            sy,
            tint: rng.range(0.75, 1.15),
          });
        }
      }
    }
    const built = this.spread(shapes, at, m, 4400, 620).map((parts) => {
      const shape = parts.flatMap(([b, g]) => (b === 'lamp' ? [] : [g]));
      const all = new Box3();
      for (const g of shape) all.union(g.boundingBox!);
      return { shape, reach: Math.hypot(all.max.x, all.max.z), top: all.max.y };
    });
    for (const c of at) {
      const b = built[c.kind]!;
      this.standing.push({
        shape: b.shape,
        x: c.x,
        z: c.z,
        turn: c.turn,
        sx: c.sx ?? 1,
        sy: c.sy ?? 1,
        reach: b.reach * (c.sx ?? 1),
        top: b.top * (c.sy ?? 1),
      });
    }
  }
}
