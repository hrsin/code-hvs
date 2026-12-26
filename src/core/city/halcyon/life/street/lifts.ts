import {
  BoxGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import { T, type N } from '../../engine/tsl';
import { skyOpen, U } from '../../engine/air';
const {
  Fn,
  attribute,
  varying,
  vec3,
  float,
  sin,
  cos,
  abs,
  fract,
  mix,
  step,
  smoothstep,
  uv,
  positionGeometry,
  positionPrevious,
  positionWorld,
  normalWorld,
  normalLocal,
} = T;
export interface Lift {
  x: number;
  z: number;
  turn: number;
  low: number;
  high: number;
  phase: number;
}
/** Glass lift cars that climb the outside of the towers, wait at the top, and come down again. Their rails are part of the street dressing. */
export class Lifts {
  readonly mesh: Mesh;
  private bin: { dispose(): void }[];
  constructor(list: readonly Lift[]) {
    const b = new BoxGeometry(2.5, 3.1, 1.7);
    const g = new InstancedBufferGeometry();
    g.index = b.index;
    for (const [k, a] of Object.entries(b.attributes)) g.setAttribute(k, a);
    g.instanceCount = list.length;
    g.setAttribute(
      'aLift',
      new InstancedBufferAttribute(
        new Float32Array(list.flatMap((l) => [l.x, l.z, l.turn, l.phase])),
        4,
      ),
    );
    g.setAttribute(
      'aSpan',
      new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.low, l.high])), 2),
    );
    const m = new MeshStandardNodeMaterial();
    const at = attribute('aLift', 'vec4');
    const span = attribute('aSpan', 'vec2');
    const c = cos(at.z);
    const s = sin(at.z);
    const ride = (time: N): N => {
      const k = abs(
        fract(time.mul(5).div(span.y.sub(span.x).mul(2.6)).add(at.w))
          .mul(2)
          .sub(1),
      );
      const p = positionGeometry;
      return vec3(
        p.x.mul(c).add(p.z.mul(s)).add(at.x),
        p.y.add(mix(span.x, span.y, smoothstep(0.12, 0.88, k))),
        p.z.mul(c).sub(p.x.mul(s)).add(at.y),
      );
    };
    m.positionNode = Fn(() => {
      const n = normalLocal.toVar();
      normalLocal.assign(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s))));
      positionPrevious.assign(ride(U.before));
      return ride(U.time);
    })();
    const q = uv();
    const side = step(abs(varying(attribute('normal', 'vec3').y)), 0.5);
    const pane = step(abs(q.x.sub(0.5)), 0.44)
      .mul(step(0.16, q.y))
      .mul(step(q.y, 0.9))
      .mul(step(0.06, abs(q.x.sub(0.5))))
      .mul(side);
    m.colorNode = mix(vec3(0.2, 0.11, 0.04), vec3(0.03, 0.035, 0.04), pane);
    m.metalnessNode = pane.oneMinus().mul(0.8);
    m.roughnessNode = mix(0.4, 0.08, pane);
    m.aoNode = skyOpen(positionWorld, normalWorld);
    m.emissiveNode = vec3(1.7, 1.02, 0.48)
      .mul(pane)
      .mul(q.y.mul(0.6).add(0.45))
      .mul(U.lamps.mul(0.92).add(0.08));
    void float;
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.bin = [b, g, m];
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
  }
}
