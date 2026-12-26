import {
  BufferAttribute,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import type { Rng } from '../../engine/rng';
import { T, type N } from '../../engine/tsl';
import { U } from '../../engine/air';
const {
  Fn,
  attribute,
  varying,
  vec3,
  float,
  sin,
  cos,
  abs,
  mix,
  smoothstep,
  step,
  normalize,
  positionGeometry,
  positionPrevious,
  transformNormalToView,
  faceDirection,
} = T;
/** A flock wheeling about a place: middle, radius of its round, how many. */
export interface Flock {
  x: number;
  y: number;
  z: number;
  r: number;
  count: number;
  speed: number;
}
/** One flock where each stop will see it, and one high about the Herald. */
export const FLOCKS: readonly Flock[] = [
  { x: -14, y: 344, z: 1078, r: 34, count: 26, speed: 10 },
  { x: -20, y: 292, z: 604, r: 46, count: 30, speed: 11 },
  { x: 420, y: 150, z: 128, r: 52, count: 26, speed: 10 },
  { x: 96, y: 372, z: -800, r: 60, count: 34, speed: 11 },
  { x: -236, y: 338, z: -372, r: 38, count: 26, speed: 10 },
  { x: 0, y: 905, z: -1500, r: 235, count: 46, speed: 15 },
  { x: -20, y: 128, z: 40, r: 26, count: 22, speed: 9 },
];
/** Gulls: a slim body and two wings that beat in bursts and then glide. Flight and wingbeat are worked out on the graphics card. */
export class Birds {
  readonly mesh: Mesh;
  private bin: { dispose(): void }[];
  constructor(rng: Rng) {
    // nose to -z; the third number of each corner of a wing also says how far it is from the shoulder
    const P: number[] = [];
    const tri = (...v: number[]) => P.push(...v);
    const g = new InstancedBufferGeometry();
    for (const s of [-1, 1]) {
      tri(0, 0.02, -0.16, s * 0.34, 0.02, -0.2, 0, 0.02, 0.1);
      tri(s * 0.34, 0.02, -0.2, s * 0.3, 0.02, 0.06, 0, 0.02, 0.1);
      tri(s * 0.34, 0.02, -0.2, s * 0.8, 0.02, 0.02, s * 0.3, 0.02, 0.06);
      tri(0, 0, -0.42, s * 0.07, 0, -0.1, 0, 0.07, 0.02);
      tri(s * 0.07, 0, -0.1, 0, -0.01, 0.42, 0, 0.07, 0.02);
      tri(0, 0, 0.26, s * 0.09, 0, 0.46, 0, 0.01, 0.44);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
    const a: number[] = [];
    const b: number[] = [];
    const c: number[] = [];
    for (const f of FLOCKS) {
      for (let i = 0; i < f.count; i++) {
        a.push(f.x, f.y, f.z, f.r * rng.range(0.82, 1.2));
        b.push(
          rng.range(0, 1.5) + rng.range(0, 0.6),
          f.speed / f.r,
          rng.range(-0.12, 0.12) * f.r,
          rng.next(),
        );
        c.push(rng.range(0.85, 1.2));
      }
    }
    g.instanceCount = c.length;
    g.setAttribute('aRound', new InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute('aOwn', new InstancedBufferAttribute(new Float32Array(b), 4));
    g.setAttribute('aBig', new InstancedBufferAttribute(new Float32Array(c), 1));
    const m = new MeshStandardNodeMaterial({ side: DoubleSide });
    const R = attribute('aRound', 'vec4');
    const O = attribute('aOwn', 'vec4');
    const big = attribute('aBig', 'float');
    const fly = (time: N): N => {
      const t = time.mul(O.y);
      const a0 = t.add(O.x);
      const wob = sin(a0.mul(3).add(O.w.mul(20)));
      const r = R.w.add(wob.mul(R.w).mul(0.13));
      const here = vec3(
        cos(a0).mul(r),
        sin(a0.mul(2).add(O.w.mul(6)))
          .mul(R.w)
          .mul(0.13)
          .add(O.z),
        sin(a0).mul(r),
      );
      const f = vec3(sin(a0).negate(), cos(a0.mul(2).add(O.w.mul(6))).mul(0.2), cos(a0));
      const right = normalize(vec3(f.z.negate(), 0.34, f.x));
      const up = T.cross!(right, normalize(f));
      const burst = smoothstep(-0.3, 0.5, sin(time.mul(0.9).add(O.w.mul(40))));
      const beat = sin(time.mul(15).add(O.w.mul(60)))
        .mul(burst)
        .mul(0.62)
        .add(0.16);
      const reach = abs(positionGeometry.x);
      const p = positionGeometry.mul(big.mul(1.35));
      return R.xyz
        .add(here)
        .add(right.mul(p.x))
        .add(up.mul(p.y.add(reach.mul(reach).add(reach.mul(0.4)).mul(beat).mul(big))))
        .sub(normalize(f).mul(p.z));
    };
    m.positionNode = Fn(() => {
      positionPrevious.assign(fly(U.before));
      return fly(U.time);
    })();
    m.normalNode = transformNormalToView(vec3(0, 1, 0)).mul(faceDirection);
    m.colorNode = mix(
      vec3(0.62, 0.62, 0.6),
      vec3(0.09, 0.09, 0.1),
      step(0.55, varying(abs(positionGeometry.x))),
    );
    m.roughnessNode = float(0.8);
    m.emissiveNode = vec3(0.05, 0.05, 0.06).mul(U.lamps);
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.bin = [g, m];
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
  }
}
