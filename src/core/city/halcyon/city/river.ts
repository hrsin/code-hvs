import { BufferAttribute, BufferGeometry, BundleGroup, Mesh, type Material } from 'three/webgpu';
import type { Rng } from '../engine/rng';
import type { Sky } from '../engine/sky';
import { waterMaterial } from '../engine/water';
import type { Mats } from './block';
import { RIVER } from './corridors';
import { Kit } from './kit';
import { geometries } from './kit-geometry';
import type { Shown } from './later';
import type { Copy } from './repeat';
import { roadBridge } from './river-bridge';
import {
  CANAL_BRIDGES,
  BRIDGE,
  ISLAND,
  LENGTH,
  LENGTHS,
  MOUTH,
  RING_BRIDGES,
  WATER_Y,
} from './river-plan';
import { bank, furniture } from './river-quay';
import { ring } from './river-ring';
import { Wide } from './wide';

type Put = Copy & { kind: number };

/** Metres from which the quays' railings, trees and boats show, like the street trees of the blocks (city/plots.ts). */
const CLOSE = 430;
/** The ring's middle line. */
const MID = (RIVER.inner + RIVER.outer) / 2;

/** The river round the Herald's tower and its canal to the west: water, quays and bridges (ground in city/corridors.ts). */
export class River extends Wide {
  private water: Mesh | null = null;
  constructor(
    near: Mats,
    far: Mats,
    rng: Rng,
    shown?: Shown,
    /** A phone's: it sees the river from far above and only for a moment. */
    private plain = false,
  ) {
    super();
    const k = new Kit();
    ring(k, rng.fork(1), plain);
    const round = new BundleGroup();
    this.triangles += k.triangles;
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, near[b]);
      q.frustumCulled = false;
      q.castShadow = q.receiveShadow = b !== 'lamp';
      round.add(q);
      this.bin.push(g);
    }
    this.group.add(round);

    const wall = new Kit();
    bank(wall);
    const dressed = ([0, 1, 2] as const).map((i) => {
      const f = new Kit();
      furniture(f, rng.fork(2 + i), i);
      return f;
    });
    const at: Put[] = [];
    const last = Math.ceil((MOUTH - RIVER.end) / LENGTH);
    for (let i = 0; i < last; i++) {
      for (const s of [-1, 1]) {
        at.push({
          x: MOUTH - LENGTH * (i + 0.5),
          z: RIVER.z + s * RIVER.half,
          turn: s > 0 ? 0 : Math.PI,
          kind: 0,
        });
      }
    }
    this.spread([wall], at, far, 2200, 8);
    const close = at.slice(0, LENGTHS * 2).map((c, i) => ({ ...c, kind: [0, 2, 1, 0, 2][i % 5]! }));
    if (!plain) this.spread(dressed, close, far, 400, 12, CLOSE, shown);

    const [long, short] = [new Kit(), new Kit()];
    roadBridge(long, { back: BRIDGE.foot, front: BRIDGE.foot, backY: -0.12, half: RIVER.half });
    // the ring's reach up to the plaza's topmost step on the island, and end in the road outside
    roadBridge(short, { back: MID - 75.4, front: 38, backY: 1.62, half: MID - ISLAND });
    const over: Put[] = [
      ...CANAL_BRIDGES.map((x) => ({ x, z: RIVER.z, turn: 0, kind: 0 })),
      ...RING_BRIDGES.map((a) => ({
        x: RIVER.x + Math.sin(a) * MID,
        z: RIVER.z + Math.cos(a) * MID,
        turn: a,
        kind: 1,
      })),
    ];
    const built = this.spread([long, short], over, far, 2200, 12).map((parts) =>
      parts.flatMap(([b, g]) => (b === 'lamp' ? [] : [g])),
    );
    for (const c of over) {
      this.standing.push({
        ...c,
        shape: built[c.kind]!,
        sx: 1,
        sy: 1,
        reach: BRIDGE.foot + 10,
        top: 12,
      });
    }
  }
  /** Lets the water in. It mirrors the painted sky, so that has to be there first. */
  fill(sky: Sky): void {
    const m: Material = waterMaterial(sky, this.plain);
    const g = surface();
    this.water = new Mesh(g, m);
    this.water.receiveShadow = true;
    this.water.name = 'river';
    this.bin.push(m, g);
    this.group.add(this.water);
  }
}

/** The ring and the canal as one sheet without a seam: the canal's end follows the ring's bank. */
function surface(): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const { x: X, z: Z, outer, inner, half, end } = RIVER;
  const SIDES = 160;
  const IN = inner - 0.5;
  const OUT = outer + 0.5;
  for (let i = 0; i <= SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2;
    for (const r of [IN, OUT]) pos.push(X + Math.sin(a) * r, WATER_Y, Z + Math.cos(a) * r);
    const j = i * 2;
    if (i < SIDES) idx.push(j, j + 1, j + 3, j, j + 3, j + 2);
  }
  const ROWS = 12;
  const from = pos.length / 3;
  const W = half + 0.5;
  for (let i = 0; i <= ROWS; i++) {
    const d = -W + (2 * W * i) / ROWS;
    // a little inside the ring's own many-sided edge, and lower by less than shows, so that neither a gap nor a flicker is left
    const x = X - Math.sqrt(OUT * OUT - d * d);
    pos.push(end, WATER_Y, Z + d, x + 0.4, WATER_Y - 0.004, Z + d);
    const j = from + i * 2;
    if (i < ROWS) idx.push(j, j + 2, j + 3, j, j + 3, j + 1);
  }
  const g = new BufferGeometry();
  const n = pos.length / 3;
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(Array.from({ length: n }, () => [0, 1, 0]).flat()), 3),
  );
  g.setIndex(idx);
  return g;
}
