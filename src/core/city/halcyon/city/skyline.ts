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
import { LOWS, type Spot, TOWERS } from './plan';
import type { Bucket } from './kit';
import { geometry } from './kit-geometry';
import {
  type CityPlan,
  HOLD,
  type Lod,
  LOW_ID,
  reached,
  sectorOf,
  type Shape,
  shapeKey,
  shapeOf,
  WALKERS,
} from './skyline-plan';
import type { Quality } from '../engine/quality';
import { pieces } from '../engine/ahead';
import type { Recorded } from '../engine/prepare';
import type { Gaps } from './clearance';
import { FOLDED } from '../engine/placed';
import type { Standing } from './walls';
import { type Job, nowOrLater, type Shown } from './later';
import type { Sector, Band, Part, Stock, Tint, Foot } from './sectors';

/** The tower at the left edge of the opening view, large in it: always in detail from there, whatever the near distance. */
const FRAME = { x: -91, z: 811 };
const FRAMING = 340;

/** Metres within which detail is shown even behind the camera: its shadow may still fall into view. */
const ROUND = 260;

const pieceOf = (g: Group): BundleGroup[] => g.children as BundleGroup[];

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
    private plan: CityPlan,
    private away: Gaps,
    private q: Pick<Quality, 'near' | 'route' | 'band' | 'plain' | 'piece'>,
    /** Shapes a worker has built already. What is missing is built when it is asked for. */
    private ready: ReadonlyMap<string, Shape> = new Map(),
    private shown: Shown = () => true,
  ) {
    this.towers = plan.towers;
    this.lows = plan.lows;
    this.open = plan.open;
    const grid = new Map<string, Sector>();
    const at = (s: Spot): Sector => {
      const key = sectorOf(s);
      let q = grid.get(key);
      if (!q) {
        grid.set(
          key,
          (q = {
            id: grid.size + 1,
            box: new Box3(),
            near: new Group(),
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
        bands.set(k, (b = { box: new Box3(), group: new Group(), towers: [], lows: [] }));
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
    [...plan.towers, ...plan.lows].forEach((s, i) => this.tints.set(s, plan.tints[i]!));
    this.sectors.push(...grid.values());
    this.bands.push(...bands.values());
  }

  /** Detail that the page's route never comes near enough to show. */
  readonly later: Job[] = [];
  /** Builds what was planned, stopping after each design so that the page can answer. */
  *raise(): Generator<void> {
    for (const q of this.sectors) {
      q.near.visible = false;
      if (!reached([...q.towers, ...q.lows], this.q, (x, z) => this.away.flat(x, z))) continue;
      q.framing = q.towers.some((s) => Math.hypot(s.x - FRAME.x, s.z - FRAME.z) < 34);
      this.group.add(q.near);
      this.measure(q);
      const now = this.shown(q.box, this.reach(q));
      yield* nowOrLater(now, () => this.detail(q), this.later);
    }
    for (const b of this.bands) {
      this.group.add(b.group);
      this.measure(b);
      yield* this.fill(b, b.group, 2);
      this.cut(b.group);
    }
  }

  /** Metres from which a sector's detail is shown, at most. */
  private reach(q: Sector): number {
    return (q.framing ? FRAMING : this.q.near) + HOLD;
  }
  private *detail(q: Sector): Generator<void> {
    const made = new Group();
    yield* this.fill(q, made, 1);
    this.cut(made);
    q.near.add(...made.children);
    q.built = true;
  }

  /** Puts meshes into recorded groups small enough to be recorded in one frame, in the order they had. */
  private cut(whole: Group): void {
    const all = [...whole.children];
    whole.clear();
    for (const own of pieces(all, this.q.piece)) {
      if (own.length) whole.add(new BundleGroup().add(...own));
    }
  }
  /** Everything here that is recorded, and from where it is shown. */
  *recorded(): Generator<Recorded> {
    for (const s of this.sectors) {
      if (!s.built) continue;
      const reach = this.reach(s);
      yield { host: s.near, groups: pieceOf(s.near), box: s.box, reach, round: ROUND };
    }
    for (const { group, box } of this.bands) {
      yield { host: group, groups: pieceOf(group), box, reach: Infinity, round: 0 };
    }
  }

  private measure(q: Stock): void {
    const p = new Vector3();
    for (const [list, kinds] of [
      [q.towers, TOWERS],
      [q.lows, LOWS],
    ] as const) {
      for (const s of list) {
        const K = kinds[s.kind]!;
        q.box.expandByPoint(p.set(s.x - K.w * 0.8, 0, s.z - K.w * 0.8));
        q.box.expandByPoint(p.set(s.x + K.w * 0.8, K.h * s.sy * 1.25, s.z + K.w * 0.8));
      }
    }
  }
  private *fill(q: Stock, into: Group, lod: Lod): Generator<void> {
    for (const [list, kinds, id0] of [
      [q.towers, TOWERS, 0],
      [q.lows, LOWS, LOW_ID],
    ] as const) {
      for (const i of kinds.keys()) {
        const own = list.filter((s) => s.kind === i);
        if (!own.length) continue;
        this.place(this.shape(id0 + i, lod), own, into, lod);
        yield;
      }
    }
  }

  /** Geometry of one design at one detail level, built once and shared by every sector. */
  private shape(id: number, lod: Lod): { parts: Part[]; triangles: number } {
    const key = shapeKey(id, lod);
    const had = this.shapes.get(key);
    if (had) return had;
    const { parts, triangles } = this.ready.get(key) ?? shapeOf(id, lod, this.plan.state);
    const made = {
      parts: parts.map(([b, p]): Part => {
        const g = geometry(p);
        this.bin.push(g);
        return [b, g];
      }),
      triangles,
    };
    this.shapes.set(key, made);
    return made;
  }

  private place(
    { parts, triangles }: { parts: Part[]; triangles: number },
    list: Spot[],
    into: Group,
    lod: Lod,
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
        [this.towers, 0],
        [this.lows, LOW_ID],
      ] as const
    ).flatMap(([list, id0]) =>
      list.flatMap((s) => {
        if (this.q.route && this.away.flat(s.x, s.z) > WALKERS) return [];
        let f = cache.get(id0 + s.kind);
        if (!f) {
          let w = 0;
          let d = 0;
          for (const [, g] of this.shape(id0 + s.kind, 1).parts) {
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
    for (const [list, id0] of [
      [this.towers, 0],
      [this.lows, LOW_ID],
    ] as const) {
      for (const s of list) {
        const id = id0 + s.kind;
        let c = cache.get(id);
        if (!c) {
          const shape = this.shape(id, 1).parts.flatMap(([b, g]) =>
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
        (s.close && (d < ROUND || this.frustum.intersectsBox(s.box))) ||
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
