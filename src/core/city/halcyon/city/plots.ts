import { Wide } from './wide';
import type { Mats } from './block';
import type { Rng } from '../engine/rng';
import { PLOT, type Spot } from './plan';
import type { Gaps } from './clearance';
import type { Shown } from './later';
import { Kit } from './kit';
import { bush } from './parts';

/** Half the width of a city block. */
export const H = PLOT;

/** Metres at which a phone's trees, kerbs and paint begin. */
const CLOSE = 260;

/** A paved block round the foot of every tower, with street trees and corner lamps; parks and squares where there is none. What is left between them reads as streets. */
export class Plots extends Wide {
  constructor(
    m: Mats,
    rng: Rng,
    towers: readonly Spot[],
    open: readonly Spot[],
    route: Gaps | null,
    shown?: Shown,
  ) {
    super();
    const plain: Kit[] = [];
    const shapes = [0, 1, 2].map((i) => {
      const k = new Kit();
      const p = new Kit();
      const r = rng.fork(i);
      this.base(k, p, r);
      if (i > 0) this.park(k, p, r, i === 2);
      plain.push(p);
      return k;
    });
    // neighbouring blocks may overlap where the boulevards bend, so no two lie at quite the same height
    const at = (t: Spot, i: number, kind: number) => ({
      x: t.x,
      z: t.z,
      turn: t.turn,
      kind,
      sy: 0.62 + ((i * 7) % 11) * 0.034,
      tint: rng.range(0.8, 1.05),
    });
    // paving, lawns and lamps show for miles; trees, kerbs and paint only from close by
    const all = [
      ...towers.map((t, i) => at(t, i, 0)),
      ...open.map((t, i) => at(t, i + 5, 1 + (i % 2))),
    ];
    this.spread(plain, all, m, 1500, 12);
    // on the phone only where the route comes near enough to see them
    const seen = route ? all.filter((c) => route.flat(c.x, c.z) < CLOSE) : all;
    this.spread(shapes, seen, m, 400, 34, route ? CLOSE : 430, shown);
  }
  private base(k: Kit, p: Kit, r: Rng): void {
    p.box('pavers', 0, -0.3, 0, H * 2, 0.42, H * 2, {}, 'bnsew');
    for (const s of [-1, 1]) {
      k.box('kerb', s * H, -0.3, 0, 0.5, 0.46, H * 2 + 0.5, {});
      k.box('kerb', 0, -0.3, s * H, H * 2, 0.46, 0.5, {});
    }
    for (let e = 0; e < 4; e++) {
      const back = k.at(0, 0, 0, (e * Math.PI) / 2);
      const back2 = p.at(0, 0, 0, (e * Math.PI) / 2);
      for (const x of [-27, 9]) this.lamp(k, p, x, H - 1.4);
      back2();
      for (let x = -36; x < 40; x += 12) {
        if (r.chance(0.55)) this.tree(k, x + 3, H - 3, r.range(6, 9), r);
      }
      back();
    }
    // centre line and crossings of the streets on two sides
    for (let x = -50; x < 50; x += 10) {
      k.flat('solid', x, 52.9, x + 4.6, 53.1, -0.24, { surf: 'marking' });
      k.flat('solid', 52.9, x, 53.1, x + 4.6, -0.24, { surf: 'marking' });
    }
    for (const x of [-46, 40]) {
      for (let i = 0; i < 6; i++) {
        k.flat('solid', x + i * 1.2, 45, x + i * 1.2 + 0.6, 49, -0.24, { surf: 'marking' });
      }
    }
  }
  private lamp(k: Kit, p: Kit, x: number, z: number): void {
    k.box('greenSteel', x, 0.1, z, 0.28, 6.2, 0.28, {});
    p.box('darkSteel', x, 6.3, z, 1.5, 0.7, 1.5, { relief: 3 }, 'b', 'lamp');
  }
  private tree(k: Kit, x: number, z: number, h: number, r: Rng): void {
    k.box('timber', x, 0.1, z, 0.3, h * 0.5, 0.3);
    bush(k, x, h * 0.66, z, h * 0.38, r, 5);
  }
  /** Four lawns with a fountain where the paths meet, or a paved square with trees in rows round a gilded column. */
  private park(k: Kit, p: Kit, r: Rng, square: boolean): void {
    if (square) {
      for (let x = -30; x <= 30; x += 10) {
        for (let z = -30; z <= 30; z += 10) {
          if (Math.abs(x) > 12 && r.chance(0.86)) this.tree(k, x, z, r.range(7, 9), r);
        }
      }
      for (const [w, y] of [
        [13, 0.1],
        [11, 0.7],
        [9, 1.3],
      ] as const) {
        k.box('kerb', 0, y, 0, w, 0.6, w, {});
      }
      k.box('champagneAluminium', 0, 1.9, 0, 4, 3, 4, { lamps: 2 });
      k.lathe(
        'champagneAluminium',
        0,
        0,
        [
          [1.5, 4.9],
          [1.2, 24],
          [1.9, 25],
        ],
        12,
      );
      k.lathe(
        'brass',
        0,
        0,
        [
          [0.6, 25],
          [1.5, 27],
          [1.4, 28.6],
          [0.1, 32],
        ],
        8,
      );
      return;
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * 20.5;
        const z = sz * 20.5;
        p.box('grass', x, 0.1, z, 32, 0.2, 32, {}, 'bnsew');
        k.box('kerb', x, 0.1, z - sz * 16, 32.4, 0.32, 0.4, {});
        k.box('kerb', x - sx * 16, 0.1, z, 0.4, 0.32, 32.4, {});
        for (let i = 0; i < 9; i++) {
          this.tree(k, x + r.range(-14, 14), z + r.range(-14, 14), r.range(7, 12), r);
        }
        this.lamp(k, p, sx * 3.2, sz * 14);
        this.lamp(k, p, sx * 14, sz * 3.2);
      }
    }
    k.lathe(
      'kerb',
      0,
      0,
      [
        [8, 0.1],
        [8, 0.8],
        [7.3, 0.8],
        [7.3, 0.4],
      ],
      24,
      {},
      false,
    );
    k.lathe(
      'tealEnamel',
      0,
      0,
      [
        [7.3, 0.55],
        [0.01, 0.55],
      ],
      24,
    );
    k.lathe(
      'bronze',
      0,
      0,
      [
        [0.9, 0.5],
        [0.6, 3],
        [3.2, 3.8],
        [3.2, 4.1],
        [0.4, 4.1],
        [0.3, 6],
      ],
      12,
    );
  }
}
