import { Box3, BundleGroup, Mesh, type Object3D, Vector3 } from 'three/webgpu';
import type { Mats } from './block';
import { RIVER } from './corridors';
import { Kit } from './kit';
import { geometries } from './kit-geometry';
import type { Shown } from './later';
import { riverArch } from './metro-arch';
import { HALL, STATIONS } from './metro-plan';
import { island, terminus } from './metro-station';
import { beam, lengths, pair, pylons, single } from './metro-way';
import { hall } from './marks/hall';
import { Wide } from './wide';

/** Lengths the network's beams are drawn in, and metres of a patch of stations and pylons. */
const LENGTHS = 14;
const PATCH = 900;
/** Metres from which the hall's inside is drawn: through its portals it is seen from far down the avenue. */
const INSIDE = 1000;

const HALL_BOX = new Box3(new Vector3(-52, 0, HALL.z - 52), new Vector3(52, 116, HALL.z + 52));

/** What of the STARLINE stands still: beams, pylons, stations, the arches over the river and the hall in the Herald's tower. */
export class Metro extends Wide {
  /** Built in place, and solid as it is drawn (city/walls.ts). */
  readonly ways: Object3D[] = [];
  constructor(near: Mats, far: Mats, shown?: Shown, plain = false) {
    super();
    for (const way of lengths(LENGTHS)) this.whole((k) => beam(k, way), near, 30);
    for (const s of [0, Math.PI]) {
      this.whole(
        (k) => {
          k.at(RIVER.x, 0, RIVER.z, s);
          riverArch(k);
        },
        near,
        45,
      );
    }
    const inside = (): void => this.whole(hall, near, 116, INSIDE);
    if (!plain && (shown?.(HALL_BOX, INSIDE) ?? true)) inside();
    else if (!plain) this.later.push(inside);
    const [two, one, stop, last] = [new Kit(), new Kit(), new Kit(), new Kit()];
    pair(two);
    single(one);
    island(stop);
    terminus(last);
    const { pairs, singles } = pylons();
    const at = [
      ...pairs.map((c) => ({ ...c, kind: 0 })),
      ...singles.map((c) => ({ ...c, kind: 1 })),
      ...STATIONS.map(({ x, z, turn }) => ({ x, z, turn, kind: 2 })),
      ...STATIONS.filter((s) => s.last).map(({ x, z, turn }) => ({ x, z, turn, kind: 3 })),
    ];
    const built = this.spread([two, one, stop, last], at, far, PATCH, 50).map((parts) =>
      parts.flatMap(([b, g]) => (b === 'lamp' ? [] : [g])),
    );
    for (const c of at) {
      const shape = built[c.kind]!;
      this.standing.push({ ...c, shape, sx: 1, sy: 1, reach: [9, 3, 34, 34][c.kind]!, top: 56 });
    }
  }
  /** One piece that stands once, with its shadow. */
  private whole(draw: (k: Kit) => void, m: Mats, tall: number, reach = Infinity): void {
    const k = new Kit();
    draw(k);
    this.triangles += k.triangles;
    const group = new BundleGroup();
    const box = new Box3();
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, m[b]);
      q.frustumCulled = false;
      q.castShadow = q.receiveShadow = b !== 'lamp';
      group.add(q);
      box.union(g.boundingBox!);
      this.bin.push(g);
    }
    box.max.y = Math.max(box.max.y, tall);
    this.patch(box, group, reach);
    this.ways.push(group);
  }
}
