import {
  AdditiveBlending,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Sprite,
  SpriteNodeMaterial,
  Vector3,
  type CatmullRomCurve3,
  type Texture,
} from 'three/webgpu';
import { Rng } from '../engine/rng';
import { T } from '../engine/tsl';
import { airFade, lightOnly, U } from '../engine/air';
import type { GlowGrid } from '../engine/glow';
import { FLEET, type Type } from './fleet';
import { Herd } from './fleet/coat';
import { byKind, finishes } from './fleet/finish';
import { merged } from './fleet/maker';
import type { Detail } from './fleet/parts';
const {
  attribute,
  varying,
  vec3,
  floor,
  uniform,
  instancedBufferAttribute,
  uv,
  length,
  exp,
  smoothstep,
  normalWorld,
  positionGeometry,
  normalLocal,
} = T;

interface Car {
  lane: number;
  s: number;
  v: number;
  dx: number;
  dy: number;
  type: number;
  livery: [number[], number[], number[]];
  near: boolean;
  slot: number;
  at: Matrix4;
}
export interface Lane {
  curve: CatmullRomCurve3;
  count: number;
  speed: number;
  spread: number;
}

/** Draws a vehicle type by how common it is. Parked rows take only what would park at a kerb. */
export function drawType(r: Rng, from: readonly Type[], parked = false): number {
  const total = from.reduce((n, t) => n + (parked && !t.parks ? 0 : t.share), 0);
  let x = r.next() * total;
  for (let i = 0; i < from.length; i++) {
    const t = from[i]!;
    if (parked && !t.parks) continue;
    x -= t.share;
    if (x <= 0) return i;
  }
  return 0;
}

/** Metres at which a vehicle changes between its close and its light version, with a gap so none flickers on the line. */
const NEAR = 240;
const HOLD = 20;
/** Points in the table made of each lane. */
const STEPS = 512;
interface Batch {
  mesh: InstancedMesh | Herd;
  who: Car[];
  paints: InstancedBufferAttribute[];
}

/** Traffic the camera passes close to: ten kinds of vehicle, each drawn as one instanced mesh with its own paints. */
export class Swarm {
  readonly mesh = new Group();
  readonly heads: Sprite;
  readonly tails: Sprite;
  private cars: Car[] = [];
  private near: Batch[] = [];
  private light: Batch[] = [];
  private len: number[];
  private tables: Float32Array[];
  private reach: number[] = [];
  private bin: { dispose(): void }[] = [];
  private q = new Quaternion();
  private p = new Vector3();
  private d = new Vector3();
  private one = new Vector3(1, 1, 1);
  private up = new Vector3(0, 1, 0);
  private zero = new Vector3();
  private look = new Matrix4();
  private H: InstancedBufferAttribute;
  private B: InstancedBufferAttribute;

  constructor(
    lanes: readonly Lane[],
    glow: GlowGrid,
    scans: Texture,
    seed: number,
    private fleet: readonly Type[] = FLEET,
    private coat: MeshStandardNodeMaterial | null = null,
  ) {
    const r = new Rng(seed);
    this.len = lanes.map((l) => l.curve.getLength());
    this.tables = lanes.map(({ curve }) => {
      const o = new Float32Array(STEPS * 6);
      for (let i = 0; i < STEPS; i++) {
        const u = i / (STEPS - 1);
        curve.getPointAt(u, this.p);
        curve.getTangentAt(u, this.d);
        o.set([this.p.x, this.p.y, this.p.z, this.d.x, this.d.y, this.d.z], i * 6);
      }
      return o;
    });
    lanes.forEach((L, lane) => {
      let s = 0;
      let last = -1;
      const from = this.cars.length;
      for (let i = 0; i < L.count; i++) {
        s += r.chance(0.16) ? r.range(3, 7) : r.range(0.7, 1.7);
        // never the same vehicle twice running
        let type = drawType(r, fleet, L.speed === 0);
        for (let k = 0; type === last && k < 6; k++) type = drawType(r, fleet, L.speed === 0);
        last = type;
        this.cars.push({
          lane,
          s,
          v: L.speed * r.range(0.97, 1.03),
          dx: r.range(-1, 1) * L.spread,
          dy: r.range(-0.5, 0.5) * L.spread,
          type,
          livery: this.paint(r, type),
          near: false,
          slot: -1,
          at: new Matrix4(),
        });
      }
      for (const c of this.cars.slice(from)) c.s /= s + 1;
    });
    fleet.forEach((type, i) => {
      const most = this.cars.filter((c) => c.type === i).length;
      this.near.push(this.batch(type, most, 1, glow, scans));
      this.light.push(this.batch(type, most, 2, glow, scans));
    });
    for (const c of this.cars) this.join(this.light[c.type]!, c);
    const n = this.cars.length;
    const buf = () =>
      new InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(
        DynamicDrawUsage,
      ) as InstancedBufferAttribute;
    this.H = buf();
    this.B = buf();
    this.heads = this.lamps(this.H, [1.5, 1.05, 0.62], 3.2);
    this.tails = this.lamps(this.B, [1.5, 0.11, 0.04], 2.4);
  }

  private paint(r: Rng, type: number): Car['livery'] {
    const [a, b, c] = r.pick(this.fleet[type]!.liveries);
    const v = r.range(0.82, 1.15);
    return [a.map((x) => x * v), b, c];
  }

  private batch(type: Type, most: number, lod: Detail, glow: GlowGrid, scans: Texture): Batch {
    const shape = type.build(lod);
    const n = Math.max(1, most);
    const herd = this.coat && new Herd(shape, this.coat, n);
    const g = herd ? herd.mesh.geometry : merged(shape);
    const paints = ['aPaint', 'aSecond', 'aNeon'].map((k) => {
      const a = new InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(
        DynamicDrawUsage,
      ) as InstancedBufferAttribute;
      g.setAttribute(k, a);
      return a;
    });
    if (herd) {
      herd.mesh.castShadow = lod === 1;
      herd.mesh.name = type.name;
      this.mesh.add(herd.mesh);
      if (lod === 1) this.reach.push(shape.length / 2);
      this.bin.push(herd);
      return { mesh: herd, who: [], paints };
    }
    const of = (k: string) => varying(attribute(k, 'vec3'));
    const m = new MeshStandardNodeMaterial();
    const f = byKind(
      finishes({
        p: varying(positionGeometry),
        n: normalLocal,
        world: normalWorld,
        paint: of('aPaint'),
        second: of('aSecond'),
        neon: of('aNeon'),
        shape,
        scans,
        glow,
      }),
      floor(varying(attribute('aKind', 'float')).add(0.5)),
    );
    m.colorNode = f.colour;
    m.roughnessNode = f.rough;
    m.metalnessNode = f.metal;
    m.emissiveNode = f.light;
    m.aoNode = f.shade;
    const mesh = new InstancedMesh(g, m, n);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = lod === 1;
    mesh.name = type.name;
    this.mesh.add(mesh);
    if (lod === 1) this.reach.push(shape.length / 2);
    this.bin.push(g, m, mesh);
    return { mesh, who: [], paints };
  }

  /** Draws one of every close-up vehicle, shrunk to nothing, so that their shaders are built during loading. */
  warm(on: boolean): void {
    for (const b of this.near) b.mesh.count = on ? Math.max(1, b.who.length) : b.who.length;
  }
  private join(b: Batch, c: Car): void {
    c.slot = b.who.length;
    b.who.push(c);
    this.dress(b, c);
    b.mesh.count = b.who.length;
  }
  /** The last one takes the leaver's place, so everybody else keeps their own slot and their motion history. */
  private leave(b: Batch, c: Car): void {
    const last = b.who.pop()!;
    if (last !== c) {
      b.who[c.slot] = last;
      last.slot = c.slot;
      this.dress(b, last);
    }
    b.mesh.count = b.who.length;
  }
  private dress(b: Batch, c: Car): void {
    b.paints.forEach((a, k) => {
      const [x, y, z] = c.livery[k]!;
      a.setXYZ(c.slot, x!, y!, z!);
      a.needsUpdate = true;
    });
  }

  private lamps(a: InstancedBufferAttribute, c: [number, number, number], size: number): Sprite {
    const s = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const q = length(uv().sub(0.5)).mul(2);
    lightOnly(s as never);
    s.positionNode = instancedBufferAttribute(a);
    s.scaleNode = uniform(size);
    s.colorNode = vec3(...c)
      .mul(exp(q.mul(-5.5)).add(exp(q.mul(-22)).mul(2.5)))
      .mul(smoothstep(1, 0.6, q))
      .mul(U.lamps)
      .mul(airFade());
    const o = new Sprite(s);
    o.count = this.cars.length;
    o.frustumCulled = false;
    this.bin.push(s);
    return o;
  }

  /** Place and direction at a share `u` of a lane, read from its table: following the curve itself for 700 vehicles took a millisecond a frame. */
  private along(lane: number, u: number, p: Vector3, d: Vector3): void {
    const T6 = this.tables[lane]!;
    const f = u * (STEPS - 1);
    const i = Math.min(STEPS - 2, Math.floor(f));
    const k = f - i;
    const a = i * 6;
    const b = a + 6;
    const m = (j: number) => T6[a + j]! + (T6[b + j]! - T6[a + j]!) * k;
    p.set(m(0), m(1), m(2));
    d.set(m(3), m(4), m(5)).normalize();
  }
  update(t: number, eye: Vector3): void {
    const { q, p, d } = this;
    this.cars.forEach((c, i) => {
      const u = (((c.s + (c.v * t) / this.len[c.lane]!) % 1) + 1) % 1;
      const half = this.reach[c.type]!;
      const moving = c.v !== 0;
      this.along(c.lane, u, p, d);
      p.x += -d.z * c.dx;
      p.z += d.x * c.dx;
      p.y += c.dy + (moving ? Math.sin(t * 0.7 + i) * 0.12 : 0);
      this.look.lookAt(this.zero, d, this.up);
      q.setFromRotationMatrix(this.look);
      c.at.compose(p, q, this.one);
      const near = p.distanceToSquared(eye) < (c.near ? NEAR + HOLD : NEAR) ** 2;
      if (near !== c.near) {
        this.leave((c.near ? this.near : this.light)[c.type]!, c);
        c.near = near;
        this.join((near ? this.near : this.light)[c.type]!, c);
      }
      // parked vehicles have their lamps off: move the halos out of sight
      const h = moving ? 0.55 : -500;
      this.H.setXYZ(i, p.x + d.x * half, p.y + h, p.z + d.z * half);
      this.B.setXYZ(i, p.x - d.x * half, p.y + h, p.z - d.z * half);
    });
    // slots may have changed hands above, so matrices are written once everyone has settled
    for (const c of this.cars) {
      (c.near ? this.near : this.light)[c.type]!.mesh.setMatrixAt(c.slot, c.at);
    }
    for (const b of [...this.near, ...this.light]) b.mesh.instanceMatrix.needsUpdate = true;
    this.H.needsUpdate = this.B.needsUpdate = true;
  }
  dispose(): void {
    this.bin.forEach((x) => x.dispose());
    for (const o of [this.mesh, this.heads, this.tails]) o.removeFromParent();
  }
}
