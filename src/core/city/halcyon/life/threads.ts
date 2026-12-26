import { FLEET, type Type } from './fleet';
import {
  AdditiveBlending,
  type BufferAttribute,
  type BufferGeometry,
  DataTexture,
  FloatType,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  NearestFilter,
  RGBAFormat,
  Sprite,
  SpriteNodeMaterial,
  type Texture,
} from 'three/webgpu';
import type { Rng } from '../engine/rng';
import type { GlowGrid } from '../engine/glow';
import { drawType } from './swarm';
import { type N, T } from '../engine/tsl';
import { merged } from './fleet/maker';
import { airFade, lightOnly, U } from '../engine/air';
import { mark, marked } from './fleet/coat';
import { byKind, finishes } from './fleet/finish';
import { type Thread, POINTS } from './thread-plan';

const {
  fract,
  floor,
  int,
  textureLoad,
  ivec2,
  normalize,
  select,
  float,
  mix,
  cross,
  vec3,
  attribute,
  varying,
  positionGeometry,
  Fn,
  positionPrevious,
  instancedBufferAttribute,
  cameraPosition,
  length,
  dot,
  max,
  vec2,
  uv,
  exp,
  smoothstep,
} = T;

/** The kinds that make up distant traffic; the bike and the old finned car are too small or too costly to matter out there. */
const KINDS: Type[] = FLEET.filter((t) => t.name !== 'hornet' && t.name !== 'monarch');

/** Thousands of vehicles moved entirely on the graphics card. Each has a real body, and a lamp that never shrinks below a pixel. */
export class Threads {
  readonly mesh = new Group();
  readonly lamps: Sprite;
  readonly count: number;
  private map: DataTexture;
  private bin: { dispose(): void }[] = [];

  constructor(
    list: readonly Thread[],
    rng: Rng,
    glow: GlowGrid,
    scans: Texture,
    models = Infinity,
    private shared = false,
  ) {
    const kinds = KINDS.slice(0, models);
    const data = new Float32Array(POINTS * list.length * 4);
    list.forEach((l, j) => l.points.forEach((p, i) => data.set([...p, 0], (j * POINTS + i) * 4)));
    this.map = new DataTexture(data, POINTS, list.length, RGBAFormat, FloatType);
    this.map.minFilter = this.map.magFilter = NearestFilter;
    this.map.needsUpdate = true;
    this.bin.push(this.map);
    const runs: number[][] = kinds.map(() => []);
    const lights: number[] = [];
    // convoys nose to tail, then ordinary traffic, then a gap with perhaps one straggler in it
    let convoy = 0;
    const spacing = (): number => {
      if (convoy > 0) {
        convoy--;
        return rng.range(0.42, 0.62);
      }
      const x = rng.next();
      if (x < 0.05) {
        convoy = rng.int(4, 11);
        return rng.range(1, 2.5);
      }
      return x < 0.12 ? rng.range(4, 13) : rng.range(0.65, 1.7);
    };
    list.forEach((l, j) => {
      let s = 0;
      const at: [number, number][] = [];
      if (l.far) {
        for (let i = 0; i < l.cars; i++) {
          s += spacing();
          lights.push(j, s, l.back ? -l.speed : l.speed, rng.range(-2.2, 2.2));
        }
        for (let i = 1; i <= l.cars; i++) lights[lights.length - i * 4 + 1]! /= s + 1;
        return;
      }
      for (let i = 0; i < l.cars; i++) {
        // buses and freight take up more of the lane, so they get room in front and behind
        const type = drawType(rng, kinds);
        const room = kinds[type]!.parks ? 0 : 0.5;
        s += spacing() + room;
        at.push([s, type]);
        s += room;
      }
      for (const [a, type] of at) {
        runs[type]!.push(j, a / (s + 1), l.back ? -l.speed : l.speed, rng.range(-2.2, 2.2));
      }
    });
    // rows in random order, so that drawing fewer thins every lane alike; a car and its lamp share a rank and go together
    const mixed = runs.map((run) => {
      const rows = Array.from({ length: run.length / 4 }, (_, i) => run.slice(i * 4, i * 4 + 4));
      for (let i = rows.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [rows[i], rows[j]] = [rows[j]!, rows[i]!];
      }
      return rows.flat();
    });
    kinds.forEach((t, i) => this.kind(t, mixed[i]!, rng, glow, scans));
    const all = new Float32Array([...mixed.flat(), ...lights]);
    this.count = all.length / 4;
    const rank = new Float32Array([
      ...mixed.flatMap((r) => Array.from({ length: r.length / 4 }, (_, i) => i / (r.length / 4))),
      ...Array.from({ length: lights.length / 4 }, (_, i) => (i * 0.618034) % 1),
    ]);
    this.lamps = this.sparks(
      new InstancedBufferAttribute(all, 4),
      new InstancedBufferAttribute(rank, 1),
    );
  }

  /** Position on the lane at a moment, and heading. Reads two neighbours and blends, because float textures may not filter. */
  private place(r: N, time: N): { p: N; d: N } {
    const f = fract(r.y.add(r.z.mul(time))).mul(POINTS - 1);
    const i = floor(f).min(POINTS - 2);
    const row = int(r.x.add(0.5));
    const a = textureLoad(this.map, ivec2(int(i), row)).xyz;
    const b = textureLoad(this.map, ivec2(int(i).add(1), row)).xyz;
    const d = normalize(b.sub(a))
      .mul(select(r.z.lessThan(0), float(-1), float(1)))
      .toVar();
    return {
      p: mix(a, b, f.sub(i))
        .add(normalize(cross(d, vec3(0, 1, 0))).mul(r.w))
        .add(vec3(0, r.w.mul(0.6), 0)),
      d,
    };
  }

  private kind(type: Type, run: number[], rng: Rng, glow: GlowGrid, scans: Texture): void {
    const n = run.length / 4;
    if (!n) return;
    const shape = type.build(2);
    const src = merged(shape);
    const g = new InstancedBufferGeometry();
    for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a as BufferAttribute);
    g.setIndex(src.index);
    g.instanceCount = n;
    const cols = [0, 1, 2].map(() => new Float32Array(n * 3));
    for (let i = 0; i < n; i++) {
      const l = rng.pick(type.liveries);
      cols.forEach((c, k) => c.set(l[k]!, i * 3));
    }
    g.setAttribute('aRun', new InstancedBufferAttribute(new Float32Array(run), 4));
    ['aPaint', 'aSecond', 'aNeon'].forEach((k, i) =>
      g.setAttribute(k, new InstancedBufferAttribute(cols[i]!, 3)),
    );
    if (this.shared) {
      mark(g, shape, n);
      if (this.coat) {
        this.hang(type, g, src, this.coat);
        return;
      }
    }
    const m = new MeshStandardNodeMaterial();
    this.coat = m;
    this.bin.push(m);
    const r = attribute('aRun', 'vec4');
    const of = (k: string) => varying(attribute(k, 'vec3'));
    const put = (time: N): N => {
      const { p, d } = this.place(r, time);
      const q = positionGeometry;
      const x = normalize(cross(d, vec3(0, 1, 0)));
      const y = cross(x, d);
      return p.add(x.mul(q.x)).add(y.mul(q.y)).sub(d.mul(q.z));
    };
    m.positionNode = Fn(() => {
      positionPrevious.assign(put(U.before));
      return put(U.time);
    })();
    const n0 = attribute('normal', 'vec3');
    const turn = Fn(() => {
      const { d } = this.place(r, U.time);
      const x = normalize(cross(d, vec3(0, 1, 0)));
      const y = cross(x, d);
      return normalize(x.mul(n0.x).add(y.mul(n0.y)).sub(d.mul(n0.z)));
    });
    const nw = normalize(varying(turn()));
    const f = byKind(
      finishes({
        p: varying(positionGeometry),
        n: n0,
        world: nw,
        paint: of('aPaint'),
        second: of('aSecond'),
        neon: of('aNeon'),
        ...(this.shared ? marked() : { shape }),
        scans,
        glow,
      }),
      floor(varying(attribute('aKind', 'float')).add(0.5)),
    );
    m.normalNode = T.cameraViewMatrix!.transformDirection(nw);
    m.colorNode = f.colour;
    m.roughnessNode = f.rough;
    m.metalnessNode = f.metal;
    m.emissiveNode = f.light;
    m.aoNode = f.shade;
    this.hang(type, g, src, m);
  }
  private coat: MeshStandardNodeMaterial | null = null;
  private hang(
    type: Type,
    g: BufferGeometry,
    src: BufferGeometry,
    m: MeshStandardNodeMaterial,
  ): void {
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.name = type.name;
    this.mesh.add(mesh);
    this.bin.push(g, src);
  }

  private share = T.uniform!(1);
  private most: number[] = [];
  /** Draws only a share of the traffic, for slower machines. */
  thin(share: number): void {
    this.share.value = share;
    this.mesh.children.forEach((m, i) => {
      ((m as Mesh).geometry as InstancedBufferGeometry).instanceCount = Math.ceil(
        (this.most[i] ??= ((m as Mesh).geometry as InstancedBufferGeometry).instanceCount) * share,
      );
    });
  }
  private sparks(runs: InstancedBufferAttribute, rank: InstancedBufferAttribute): Sprite {
    const s = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    lightOnly(s as never);
    const ir = instancedBufferAttribute(runs);
    const here = Fn(() => this.place(ir, U.time).p)();
    const dir = Fn(() => this.place(ir, U.time).d)();
    const toEye = cameraPosition.sub(here);
    const dist = length(toEye);
    const facing = varying(dot(normalize(toEye), dir));
    const size = max(float(2.6), dist.mul(0.0034));
    s.positionNode = here
      .add(vec3(0, 0.5, 0))
      .add(dir.mul(3.2).mul(select(dot(toEye, dir).greaterThan(0), float(1), float(-1))));
    const shown = select(instancedBufferAttribute(rank).lessThan(this.share), float(1), float(0));
    s.scaleNode = vec2(size, size).mul(shown);
    const q = length(uv().sub(0.5)).mul(2);
    const glow = exp(q.mul(-5))
      .add(exp(q.mul(-20)).mul(2.4))
      .mul(smoothstep(1, 0.6, q));
    s.colorNode = mix(vec3(1.7, 0.12, 0.05), vec3(1.9, 1.45, 0.95), smoothstep(-0.12, 0.12, facing))
      .mul(glow)
      .mul(U.lamps)
      .mul(airFade().pow(0.55))
      .mul(smoothstep(25, 90, varying(dist)));
    const o = new Sprite(s);
    o.count = this.count;
    o.frustumCulled = false;
    this.bin.push(s);
    return o;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
    this.lamps.removeFromParent();
  }
}
