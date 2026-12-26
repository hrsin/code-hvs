import {
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  type Texture,
} from 'three/webgpu';
import type { GlowGrid } from '../../engine/glow';
import { type N, T } from '../../engine/tsl';
import { byKind, finishes, type Source } from './finish';
import { merged } from './maker';
import type { Shape } from './parts';
const {
  attribute,
  varying,
  vec3,
  vec4,
  dot,
  Fn,
  floor,
  normalize,
  normalLocal,
  normalWorld,
  positionGeometry,
  positionPrevious,
} = T;

/** Numbers to a copy: three rows of its matrix now, and the three of the picture before, which the upscaler asks for. */
const ROWS = 24;

/** What tells one model from another in the paint: six panel seams, the wear, and whether its lights flash. */
export function marks(shape: Shape): number[] {
  const seams = [...shape.seams, ...Array<number>(6).fill(99)].slice(0, 6);
  return [...seams, shape.wear, shape.flash ? 1 : 0];
}

/** Gives a geometry its model's marks, the same for each of its copies. */
export function mark(g: BufferGeometry, shape: Shape, copies: number): void {
  const one = marks(shape);
  const all = new InstancedInterleavedBuffer(
    new Float32Array(Array.from({ length: copies }, () => one).flat()),
    8,
  );
  g.setAttribute('aSeams', new InterleavedBufferAttribute(all, 4, 0));
  g.setAttribute('aMore', new InterleavedBufferAttribute(all, 4, 4));
}

/** The marks as the paint reads them. */
export function marked(): Required<Pick<Source, 'seams' | 'wear' | 'flash'>> {
  const a = varying(attribute('aSeams', 'vec4'));
  const b = varying(attribute('aMore', 'vec4'));
  return { seams: [a.x, a.y, a.z, a.w, b.x, b.y], wear: b.z, flash: b.w };
}

/** Copies of one model under the shared coat. Used like three.js's InstancedMesh, which describes its shader afresh for every mesh. */
export class Herd {
  readonly mesh: Mesh;
  private rows: InstancedInterleavedBuffer;
  private g = new InstancedBufferGeometry();
  readonly instanceMatrix: { needsUpdate: boolean };
  constructor(shape: Shape, coat: MeshStandardNodeMaterial, copies: number) {
    const src = merged(shape);
    for (const [k, a] of Object.entries(src.attributes)) this.g.setAttribute(k, a);
    this.g.setIndex(src.index);
    this.g.instanceCount = 0;
    this.rows = new InstancedInterleavedBuffer(new Float32Array(copies * ROWS), ROWS);
    this.rows.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 6; i++) {
      this.g.setAttribute(`aRow${i}`, new InterleavedBufferAttribute(this.rows, 4, i * 4));
    }
    mark(this.g, shape, copies);
    this.mesh = new Mesh(this.g, coat);
    this.mesh.frustumCulled = false;
    const { rows } = this;
    this.instanceMatrix = {
      set needsUpdate(v: boolean) {
        rows.needsUpdate = v;
      },
    };
  }
  paint(name: 'aPaint' | 'aSecond' | 'aNeon', a: InstancedBufferAttribute): void {
    this.g.setAttribute(name, a);
  }
  get count(): number {
    return this.g.instanceCount;
  }
  set count(n: number) {
    this.g.instanceCount = n;
  }
  setMatrixAt(i: number, m: Matrix4): void {
    const a = this.rows.array;
    const o = i * ROWS;
    const e = m.elements;
    const first = a[o + 15] === 0 && a[o] === 0 && a[o + 1] === 0 && a[o + 2] === 0;
    if (!first) a.copyWithin(o + 12, o, o + 12);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) a[o + r * 4 + c] = e[c * 4 + r]!;
    if (first) a.copyWithin(o + 12, o, o + 12); // it has stood here for ever
  }
  dispose(): void {
    this.g.dispose();
    this.mesh.removeFromParent();
  }
}

/**
 * One paint for everything that flies or rolls (ADR-111): a phone writes and compiles it once, where a computer has one
 * for each model, distance, train and airship. What differs from model to model comes with the copies.
 */
export function coatMaterial(glow: GlowGrid, scans: Texture): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const row = (i: number): N => attribute(`aRow${i}`, 'vec4');
  const by = (from: number, p: N): N =>
    vec3(dot(row(from), p), dot(row(from + 1), p), dot(row(from + 2), p));
  m.positionNode = Fn(() => {
    const p = vec4(positionGeometry, 1);
    normalLocal.assign(normalize(by(0, vec4(normalLocal, 0))));
    positionPrevious.assign(by(3, p));
    return by(0, p);
  })();
  const of = (k: string): N => varying(attribute(k, 'vec3'));
  const f = byKind(
    finishes({
      p: varying(positionGeometry),
      n: normalLocal,
      world: normalWorld,
      paint: of('aPaint'),
      second: of('aSecond'),
      neon: of('aNeon'),
      ...marked(),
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
  return m;
}

/** The liveries of a herd that never changes them. */
export function dressed(herd: Herd, liveries: readonly (readonly (readonly number[])[])[]): Herd {
  (['aPaint', 'aSecond', 'aNeon'] as const).forEach((k, i) =>
    herd.paint(
      k,
      new InstancedBufferAttribute(new Float32Array(liveries.flatMap((l) => [...l[i]!])), 3),
    ),
  );
  herd.count = liveries.length;
  return herd;
}
