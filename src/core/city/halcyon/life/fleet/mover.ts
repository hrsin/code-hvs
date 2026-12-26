import {
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
  type Texture,
} from 'three/webgpu';
import type { GlowGrid } from '../../engine/glow';
import { T } from '../../engine/tsl';
import type { Livery } from './index';
import { dressed, Herd } from './coat';
import { byKind, finishes } from './finish';
import { merged } from './maker';
import type { Shape } from './parts';
const { attribute, varying, floor, normalLocal, normalWorld, positionGeometry } = T;
/** A few large things that move, such as trains and airships: one shape, a copy for each livery, placed by the processor every frame. */
export class Movers {
  readonly mesh: InstancedMesh | Mesh;
  private set: InstancedMesh | Herd;
  private m = new Matrix4();
  private q = new Quaternion();
  private e = new Euler(0, 0, 0, 'YXZ');
  private p = new Vector3();
  private one = new Vector3(1, 1, 1);
  private mat: MeshStandardNodeMaterial | null = null;
  constructor(
    shape: Shape,
    liveries: readonly Livery[],
    glow: GlowGrid,
    scans: Texture,
    coat: MeshStandardNodeMaterial | null = null,
  ) {
    if (coat) {
      const herd = dressed(new Herd(shape, coat, liveries.length), liveries);
      this.set = herd;
      this.mesh = herd.mesh;
      this.mesh.castShadow = true;
      return;
    }
    const g = merged(shape);
    const n = liveries.length;
    const of = (k: string, i: number) => {
      g.setAttribute(
        k,
        new InstancedBufferAttribute(new Float32Array(liveries.flatMap((l) => l[i]!)), 3),
      );
      return varying(attribute(k, 'vec3'));
    };
    const m = (this.mat = new MeshStandardNodeMaterial());
    const f = byKind(
      finishes({
        p: varying(positionGeometry),
        n: normalLocal,
        world: normalWorld,
        paint: of('aPaint', 0),
        second: of('aSecond', 1),
        neon: of('aNeon', 2),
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
    this.mesh = this.set = new InstancedMesh(g, m, n);
    this.set.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  put(i: number, x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0): void {
    this.set.setMatrixAt(
      i,
      this.m.compose(
        this.p.set(x, y, z),
        this.q.setFromEuler(this.e.set(pitch, yaw, roll)),
        this.one,
      ),
    );
    this.set.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.set.dispose();
    this.mat?.dispose();
    this.mesh.removeFromParent();
  }
}
