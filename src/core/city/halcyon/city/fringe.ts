import { Box3 } from 'three/webgpu';
import type { Rng } from '../engine/rng';
import type { Mats } from './block';
import { Kit } from './kit';
import { blockOf, inStrip, STRIP, WORLD } from './limit';
import { Wide } from './wide';
import { block } from './parts';
import type { Spot } from './plan';
import type { Copy } from './repeat';
import { SKINS } from './skins';
import { inCorridor } from './corridors';

/**
 * The first streets beyond the limit of the flying area: paving, lamps and plain low houses round the feet of the backdrop's towers.
 * A visitor sees them across the glowing wall but never reaches them, so a handful of shapes and flat walls are enough; without them the city would stand on bare ground.
 */
export class Fringe extends Wide {
  constructor(m: Mats, rng: Rng, inner: readonly Spot[], towers: ReadonlySet<string>) {
    super();
    const shapes = [0, 1, 2, 3].map((i) => this.shape(rng.fork(i), i));
    const at: (Copy & { kind: number })[] = [];
    const near = new Set<string>();
    const key = (x: number, z: number) => `${Math.round(x / 60)} ${Math.round(z / 60)}`;
    for (const t of inner) {
      for (const a of [-1, 0, 1]) {
        for (const b of [-1, 0, 1]) near.add(key(t.x + a * 60, t.z + b * 60));
      }
    }
    const n = (h: number): number => Math.ceil((h + STRIP.outside) / STRIP.block) * STRIP.block;
    for (let x = blockOf(WORLD.x - n(WORLD.hx)); x <= WORLD.x + n(WORLD.hx); x += STRIP.block) {
      for (let z = blockOf(WORLD.z - n(WORLD.hz)); z <= WORLD.z + n(WORLD.hz); z += STRIP.block) {
        if (!inStrip(x, z) || near.has(key(x, z)) || inCorridor(x, z, 50)) continue;
        const tower = towers.has(`${x} ${z}`);
        at.push({
          x,
          z,
          turn: rng.int(0, 3) * (Math.PI / 2),
          kind: tower ? 0 : rng.int(1, 3),
          sy: rng.range(0.8, 1.35),
          tint: rng.range(0.75, 1.1),
        });
      }
    }
    const built = this.spread(shapes, at, m, 2200, 70, 2600).map((parts) => {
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
        sx: 1,
        sy: c.sy ?? 1,
        reach: b.reach,
        top: b.top * (c.sy ?? 1),
      });
    }
  }
  /** One block: 0 leaves its middle free for a tower, the rest are houses round a yard, a terrace of long ones, and a small park. */
  private shape(r: Rng, i: number): Kit {
    const k = new Kit();
    const H = 50;
    const skins = [
      SKINS.umber,
      SKINS.gilt,
      SKINS.chrome,
      SKINS.titanium,
      SKINS.champagne,
      SKINS.graphite,
    ];
    const house = (x: number, z: number, w: number, d: number): void => {
      const h = r.range(14, 40);
      block(k, w, d, 0, h, r.pick(skins), 2, r, false, x, z);
      k.box(
        r.pick(['bitumen', 'brushedSteel', 'satinAluminium', 'copper'] as const),
        x,
        h,
        z,
        w + 1,
        1.5,
        d + 1,
        {},
      );
      if (r.chance(0.5)) k.box('gunmetal', x + w * 0.2, h + 1.5, z - d * 0.15, 5, 4, 5, {});
    };
    k.box('pavers', 0, -0.3, 0, H * 2, 0.36, H * 2, {}, 'bnsew');
    for (const e of [-1, 1]) {
      for (const q of [-30, 0, 30]) {
        k.box('darkSteel', e * (H - 1.5), 6, q, 1.4, 0.7, 1.4, { relief: 3 }, 'b', 'lamp');
        k.box('greenSteel', e * (H - 1.5), 0, q, 0.3, 6, 0.3);
      }
    }
    for (let x = -54; x < 56; x += 12) {
      k.flat('solid', x, 61.8, x + 5, 62.2, -0.17, { surf: 'marking' });
      k.flat('solid', 61.8, x, 62.2, x + 5, -0.17, { surf: 'marking' });
    }
    if (i === 0) {
      house(-39, 0, 18, 72);
      house(40, -14, 17, 60);
    } else if (i === 1) {
      house(-28, -30, 38, 34);
      house(24, -32, 46, 30);
      house(-32, 26, 32, 42);
      house(26, 28, 42, 36);
    } else if (i === 2) for (const z of [-36, -12, 12, 36]) house(r.range(-4, 4), z, 82, 17);
    else {
      k.box('grass', 0, 0.06, 0, 70, 0.3, 70, {}, 'bnsew');
      house(-38, -36, 20, 24);
      house(38, 34, 20, 28);
      for (let q = 0; q < 14; q++) {
        const x = r.range(-30, 30);
        const z = r.range(-30, 30);
        k.box('timber', x, 0.3, z, 0.6, 4, 0.6);
        k.lathe(
          'grass',
          x,
          z,
          [
            [0.4, 3.4],
            [3.4, 5.4],
            [3.6, 7],
            [2, 9.4],
            [0.1, 10.4],
          ],
          7,
          {},
        );
      }
    }
    return k;
  }
}
