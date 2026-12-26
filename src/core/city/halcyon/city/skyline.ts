import {
  Box3,
  type BufferGeometry,
  BundleGroup,
  type Camera,
  Frustum,
  Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type Material,
  Matrix4,
  Mesh,
  Vector3,
} from 'three/webgpu';
import { type Cap, type Kind, layout, LOWS, plainer, type Spot, TOWERS } from './plan';
import { type Bucket, Kit } from './kit';
import type { Rng } from '../engine/rng';
import type { Quality } from '../engine/quality';
import type { Gaps } from './clearance';
import { FOLDED } from '../engine/placed';
import { SKINS } from './skins';
import type { Standing } from './walls';
import type { Sector, Band, Part, Tint, Foot } from './sectors';

/** Metres past the near distance (Quality.near) at which a sector goes back to its silhouettes: a gap, so it cannot flicker. */
const HOLD = 40;

/** Size of a sector along the canyon and across it. */
const DEPTH = 212;

const WIDTH = 215;

/** The tower at the left edge of the opening view, large in it: always in detail from there, whatever the near distance. */
const FRAME = { x: -91, z: 811 };
const FRAMING = 340;

/** Metres from the route past which nobody on it can see a walker, nor what they walk round. */
const WALKERS = 420;

/** Every building the plan asks for. Near ones come in sectors with full detail, the rest in bands of silhouettes; both are recorded once and replayed. */
export class Skyline {
  readonly group = new Group();
  readonly towers: Spot[];
  readonly lows: Spot[];
  /** Blocks left without a tower: parks and squares. */
  readonly open: Spot[];
  triangles = 0;
  private bin: { dispose(): void }[] = [];
  readonly sectors: Sector[] = [];
  readonly bands: Band[] = [];
  private home = new Map<Spot, number>();
  private shapes = new Map<string, { parts: Part[]; triangles: number }>();
  private view = new Matrix4();
  private frustum = new Frustum();

  private tints = new Map<Spot, Tint>();

  constructor(
    private mats: Record<Bucket, Material>,
    private rng: Rng,
    cap: Cap,
    private away: Gaps,
    private q: Pick<Quality, 'near' | 'route' | 'band' | 'plain'>,
  ) {
    const plan = layout(rng.fork(1), cap);
    if (q.plain) {
      plan.towers = plainer(plan.towers, TOWERS);
      plan.lows = plainer(plan.lows, LOWS);
    }
    this.towers = plan.towers;
    this.lows = plan.lows;
    this.open = plan.open;
    const grid = new Map<string, Sector>();
    const at = (s: Spot): Sector => {
      const key = `${Math.floor(s.x / WIDTH)} ${Math.floor(s.z / DEPTH)}`;
      let q = grid.get(key);
      if (!q) {
        grid.set(
          key,
          (q = {
            id: grid.size + 1,
            box: new Box3(),
            near: new BundleGroup(),
            built: false,
            framing: false,
            close: false,
            towers: [],
            lows: [],
          }),
        );
      }
      return q;
    };
    const bands = new Map<number, Band>();
    const of = (s: Spot): Band => {
      const k = this.q.band === Infinity ? 0 : Math.floor(s.z / this.q.band);
      let b = bands.get(k);
      if (!b) {
        bands.set(k, (b = { box: new Box3(), group: new BundleGroup(), towers: [], lows: [] }));
      }
      return b;
    };
    for (const s of plan.towers) {
      const q = at(s);
      q.towers.push(s);
      of(s).towers.push(s);
      this.home.set(s, q.id);
    }
    for (const s of plan.lows) {
      const q = at(s);
      q.lows.push(s);
      of(s).lows.push(s);
      this.home.set(s, q.id);
    }
    if (grid.size >= FOLDED.length) {
      throw new Error(`${grid.size} sectors, but switches for ${FOLDED.length - 1}`);
    }
    // stone weathers differently from tower to tower: lighter, darker, warmer, cooler
    for (const s of [...plan.towers, ...plan.lows]) {
      const v = this.rng.range(0.74, 1.2);
      const w = this.rng.range(-0.08, 0.08);
      this.tints.set(s, [v * (1 + w), v, v * (1 - w)]);
    }
    this.sectors.push(...grid.values());
    this.bands.push(...bands.values());
  }

  /** Builds what was planned, stopping after each design so that the page can answer. */
  *raise(): Generator<void> {
    for (const q of this.sectors) {
      q.near.visible = false;
      if (!this.reached(q)) continue;
      q.built = true;
      q.framing = q.towers.some((s) => Math.hypot(s.x - FRAME.x, s.z - FRAME.z) < 34);
      this.group.add(q.near);
      yield* this.fill(q, q.near, 1);
    }
    for (const b of this.bands) {
      this.group.add(b.group);
      yield* this.fill(b, b.group, 2);
    }
  }

  /** Whether the camera, on its route, ever comes near enough to a sector to see its detail. */
  private reached(q: Sector): boolean {
    const far = this.q.near + HOLD + 60; // a building reaches some way out from its middle
    return !this.q.route || [...q.towers, ...q.lows].some((s) => this.away.flat(s.x, s.z) < far);
  }

  private *fill(
    q: { box: Box3; towers: Spot[]; lows: Spot[] },
    into: BundleGroup,
    lod: 1 | 2,
  ): Generator<void> {
    const p = new Vector3();
    for (const [list, kinds, id0] of [
      [q.towers, TOWERS, 0],
      [q.lows, LOWS, 100],
    ] as const) {
      for (const s of list) {
        const K = kinds[s.kind]!;
        q.box.expandByPoint(p.set(s.x - K.w * 0.8, 0, s.z - K.w * 0.8));
        q.box.expandByPoint(p.set(s.x + K.w * 0.8, K.h * s.sy * 1.25, s.z + K.w * 0.8));
      }
      for (const [i, K] of kinds.entries()) {
        const own = list.filter((s) => s.kind === i);
        if (!own.length) continue;
        this.place(this.shape(K, id0 + i, lod), own, into, lod);
        yield;
      }
    }
  }

  /** Geometry of one design at one detail level, built once and shared by every sector. */
  private shape(K: Kind, id: number, lod: 1 | 2): { parts: Part[]; triangles: number } {
    const key = `${id} ${lod}`;
    const had = this.shapes.get(key);
    if (had) return had;
    const k = new Kit();
    K.f(k, {
      w: K.w,
      d: K.d,
      h: K.h,
      skin: SKINS[K.skin],
      crown: K.crown,
      steps: 4,
      mast: K.mast,
      rng: this.rng.fork(id * 2 + lod),
      lod,
    });
    const parts = [...k.build()].filter(([b, g]) => {
      // leaves, and the few lamps on far low roofs, are smaller than a pixel out there
      const keep = b !== 'leaf' && !(b === 'lamp' && lod === 2 && id >= 100);
      if (!keep) g.dispose();
      else this.bin.push(g);
      return keep;
    });
    const made = { parts, triangles: k.triangles };
    this.shapes.set(key, made);
    return made;
  }

  private place(
    { parts, triangles }: { parts: Part[]; triangles: number },
    list: Spot[],
    into: BundleGroup,
    lod: 1 | 2,
  ): void {
    // tint, place, size and home sector of each building side by side in one buffer: a mesh may only read from eight
    const each = new InstancedInterleavedBuffer(
      new Float32Array(
        list.flatMap((s) => [
          ...this.tints.get(s)!,
          s.x,
          s.z,
          Math.cos(s.turn),
          Math.sin(s.turn),
          s.sx,
          s.sy,
          lod === 2 ? this.home.get(s)! : 0,
        ]),
      ),
      10,
    );
    this.triangles += triangles * list.length;
    for (const [bucket, g] of parts) {
      const own = new InstancedBufferGeometry();
      for (const [k, a] of Object.entries(g.attributes)) own.setAttribute(k, a);
      own.setIndex(g.index);
      own.instanceCount = list.length;
      own.setAttribute('aTint', new InterleavedBufferAttribute(each, 3, 0));
      own.setAttribute('aPlace', new InterleavedBufferAttribute(each, 4, 3));
      own.setAttribute('aSize', new InterleavedBufferAttribute(each, 3, 7));
      const mesh = new Mesh(own, this.mats[bucket]);
      // a recorded bundle replays whatever was visible when it was made, so nothing inside may be culled on its own
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false; // it never moves, and there are thousands
      // silhouettes leave shadows to the sun map
      mesh.castShadow = lod === 1 && bucket !== 'lamp';
      mesh.receiveShadow = bucket !== 'lamp';
      into.add(mesh);
      this.bin.push(own);
    }
  }

  /** The ground every building covers up to the height of a head, steps and porches included, for whoever walks round it. */
  feet(): Foot[] {
    const cache = new Map<number, readonly [number, number]>();
    return (
      [
        [this.towers, TOWERS, 0],
        [this.lows, LOWS, 100],
      ] as const
    ).flatMap(([list, kinds, id0]) =>
      list.flatMap((s) => {
        if (this.q.route && this.away.flat(s.x, s.z) > WALKERS) return [];
        let f = cache.get(id0 + s.kind);
        if (!f) {
          let w = 0;
          let d = 0;
          for (const [, g] of this.shape(kinds[s.kind]!, id0 + s.kind, 1).parts) {
            const p = g.attributes.position!;
            for (let i = 0; i < p.count; i++) {
              if (p.getY(i) < 2.4) {
                w = Math.max(w, Math.abs(p.getX(i)));
                d = Math.max(d, Math.abs(p.getZ(i)));
              }
            }
          }
          cache.set(id0 + s.kind, (f = [w, d]));
        }
        return { x: s.x, z: s.z, turn: s.turn, w: f[0] * s.sx, d: f[1] * s.sx };
      }),
    );
  }
  /** Every building with its near shape, for whatever must not fly into it. */
  *standing(): Generator<Standing> {
    const cache = new Map<number, { shape: BufferGeometry[]; reach: number; top: number }>();
    for (const [list, kinds, id0] of [
      [this.towers, TOWERS, 0],
      [this.lows, LOWS, 100],
    ] as const) {
      for (const s of list) {
        const id = id0 + s.kind;
        let c = cache.get(id);
        if (!c) {
          const shape = this.shape(kinds[s.kind]!, id, 1).parts.flatMap(([b, g]) =>
            b === 'lamp' || b === 'leaf' ? [] : [g],
          );
          const all = new Box3();
          for (const g of shape) all.union(g.boundingBox!);
          cache.set(
            id,
            (c = {
              shape,
              reach: Math.hypot(Math.max(-all.min.x, all.max.x), Math.max(-all.min.z, all.max.z)),
              top: all.max.y,
            }),
          );
        }
        yield {
          shape: c.shape,
          x: s.x,
          z: s.z,
          turn: s.turn,
          sx: s.sx,
          sy: s.sy,
          reach: c.reach * s.sx,
          top: c.top * s.sy,
        };
      }
    }
  }
  /** While set, the detailed versions about this place are drawn wherever the camera is, so their shaders are built during loading and not in mid-flight. */
  warm: Vector3 | null = null;
  /** Chooses detail by distance and hides what is behind the camera. Near sectors stay on, because their shadows may still fall into view. */
  update(cam: Camera): void {
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, cam.coordinateSystem, cam.reversedDepth);
    const { near } = this.q;
    for (const s of this.sectors) {
      if (!s.built) continue; // its silhouettes are all there is
      const d = s.box.distanceToPoint(cam.position);
      const from = s.framing ? FRAMING : near;
      s.close = d < (s.close ? from + HOLD : from);
      s.near.visible =
        (s.close && (d < 260 || this.frustum.intersectsBox(s.box))) ||
        (this.warm !== null && s.box.distanceToPoint(this.warm) < near);
      FOLDED[s.id] = s.close ? 1 : 0;
    }
    for (const b of this.bands) b.group.visible = this.frustum.intersectsBox(b.box);
  }
  /** For the sun map, which photographs the whole city from above. */
  showAll(): void {
    for (const s of this.sectors) {
      s.near.visible = false;
      FOLDED[s.id] = 0;
    }
    for (const b of this.bands) b.group.visible = true;
  }

  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
