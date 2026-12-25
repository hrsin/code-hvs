import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
} from 'three/webgpu';
import { T, type N } from '../../engine/tsl';
import { airFade, lightOnly, U } from '../../engine/air';
const {
  Fn,
  attribute,
  varying,
  vec3,
  sin,
  cos,
  abs,
  dot,
  exp,
  normalize,
  smoothstep,
  positionGeometry,
  positionWorld,
  cameraPosition,
  length,
} = T;
export interface Beam {
  x: number;
  y: number;
  z: number;
  phase: number;
  long: number;
}
/** Searchlights on the tallest roofs, sweeping the clouds from dusk to dawn. By day they are off, and cost nothing. */
export class Beams {
  readonly mesh: Mesh;
  private bin: { dispose(): void }[];
  constructor(list: readonly Beam[]) {
    const c = new CylinderGeometry(1, 0.05, 1, 20, 1, true);
    c.translate(0, 0.5, 0);
    const g = new InstancedBufferGeometry();
    g.index = c.index;
    for (const [k, a] of Object.entries(c.attributes)) g.setAttribute(k, a);
    g.instanceCount = list.length;
    g.setAttribute(
      'aBeam',
      new InstancedBufferAttribute(
        new Float32Array(list.flatMap((b) => [b.x, b.y, b.z, b.phase])),
        4,
      ),
    );
    g.setAttribute(
      'aLong',
      new InstancedBufferAttribute(new Float32Array(list.map((b) => b.long)), 1),
    );
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    const b = attribute('aBeam', 'vec4');
    const long = attribute('aLong', 'float');
    lightOnly(m);
    const lean = sin(U.time.mul(0.11).add(b.w.mul(5)))
      .mul(0.22)
      .add(0.42);
    const round = U.time
      .mul(0.13)
      .mul(sin(b.w.mul(9)).sign())
      .add(b.w.mul(6.28))
      .add(sin(U.time.mul(0.21).add(b.w)).mul(0.5));
    /** Tips the upright beam over and turns it. */
    const aim = (p: N): N => {
      const cl = cos(lean);
      const sl = sin(lean);
      const q = vec3(p.x.mul(cl).add(p.y.mul(sl)), p.y.mul(cl).sub(p.x.mul(sl)), p.z);
      const cr = cos(round);
      const sr = sin(round);
      return vec3(q.x.mul(cr).add(q.z.mul(sr)), q.y, q.z.mul(cr).sub(q.x.mul(sr)));
    };
    m.positionNode = Fn(() =>
      aim(positionGeometry.mul(vec3(long.mul(0.021), long, long.mul(0.021)))).add(b.xyz),
    )();
    const n = varying(aim(attribute('normal', 'vec3')));
    const up = varying(positionGeometry.y);
    const v = normalize(cameraPosition.sub(positionWorld));
    m.colorNode = vec3(0.62, 0.7, 0.86)
      .mul(abs(dot(normalize(n), v)).pow(2.2))
      .mul(exp(up.mul(-3)))
      .mul(smoothstep(1, 0.5, up))
      .mul(0.17)
      .mul(U.lamps)
      .mul(airFade().pow(0.5))
      .mul(smoothstep(20, 160, length(positionWorld.sub(cameraPosition))));
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.bin = [c, g, m];
  }
  update(): void {
    this.mesh.visible = (U.lamps.value as number) > 0.02;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
  }
}
