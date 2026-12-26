import {
  AdditiveBlending,
  BufferAttribute,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  Sprite,
  SpriteNodeMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type PerspectiveCamera,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { airFade, lightOnly, streetLight, U } from '../engine/air';
import { T } from '../engine/tsl';
const {
  attribute,
  varying,
  vec3,
  vec4,
  float,
  sin,
  mix,
  step,
  uv,
  length,
  exp,
  smoothstep,
  instancedBufferAttribute,
  positionGeometry,
  positionWorld,
  normalWorld,
  uniformArray,
  int,
  Fn,
  positionPrevious,
} = T;
/** Where the five are: three can be found from the page, two only from the air. */
export const SPOTS: readonly (readonly [number, number, number])[] = [
  [38, 305, 990],
  [270.6, 97.1, 113.6],
  [-299.4, 464.6, -254.6],
  [0, 88, -298],
  [74, 968, -1468],
];
/** Survey buoys: a brass cage round a blue light, hanging still. A found one glows gold. */
export class Sensors {
  readonly mesh: Mesh;
  readonly halo: Sprite;
  private found = SPOTS.map(() => 0);
  private bin: { dispose(): void }[] = [];
  private v = new Vector3();
  private d = new Vector3();
  constructor() {
    const parts: BufferGeometry[] = [];
    const add = (g: BufferGeometry, core: number) => {
      const q = g.index ? g.toNonIndexed() : g;
      const a = new Float32Array(q.attributes.position!.count).fill(core);
      q.deleteAttribute('uv');
      q.setAttribute('aCore', new BufferAttribute(a, 1));
      parts.push(q);
    };
    add(new IcosahedronGeometry(0.34, 3), 1);
    for (let i = 0; i < 3; i++) {
      const t = new TorusGeometry(0.62, 0.045, 8, 40);
      t.rotateY((i * Math.PI) / 3);
      add(t, 0);
    }
    const belt = new TorusGeometry(0.62, 0.07, 8, 40);
    belt.rotateX(Math.PI / 2);
    add(belt, 0);
    for (const s of [-1, 1]) {
      const b = new SphereGeometry(0.13, 12, 8);
      b.translate(0, s * 0.68, 0);
      add(b, 0);
    }
    const src = mergeGeometries(parts)!;
    const g = new InstancedBufferGeometry();
    for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
    g.instanceCount = SPOTS.length;
    const at = new InstancedBufferAttribute(
      new Float32Array(SPOTS.flatMap((p, i) => [...p, i])),
      4,
    );
    g.setAttribute('aSpot', at);
    const lit = uniformArray(this.found, 'float').setGroup(T.renderGroup);
    const m = new MeshStandardNodeMaterial();
    const spot = attribute('aSpot', 'vec4');
    const core = varying(attribute('aCore', 'float'));
    const done = varying(lit.element(int(spot.w.add(0.5))));
    const beat = sin(U.time.mul(2.4).add(varying(spot.w).mul(1.7)))
      .mul(0.5)
      .add(0.5);
    const glow = mix(
      vec3(0.08, 0.75, 1.1).mul(beat.pow(3).mul(2.4).add(0.35)),
      vec3(1.7, 0.95, 0.25),
      done,
    );
    const put = (t: typeof U.time) =>
      positionGeometry.add(spot.xyz).add(vec3(0, sin(t.mul(0.8).add(spot.w)).mul(0.12), 0));
    m.positionNode = Fn(() => {
      positionPrevious.assign(put(U.before));
      return put(U.time);
    })();
    m.colorNode = mix(vec3(0.62, 0.42, 0.16), vec3(0.02), core);
    m.metalnessNode = core.oneMinus();
    m.roughnessNode = float(0.3);
    m.emissiveNode = mix(
      vec3(0.62, 0.42, 0.16).mul(streetLight(positionWorld, normalWorld)),
      glow,
      core,
    );
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    const s = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const i = instancedBufferAttribute(at);
    const r = length(uv().sub(0.5)).mul(2);
    const b2 = sin(U.time.mul(2.4).add(varying(i.w).mul(1.7)))
      .mul(0.5)
      .add(0.5);
    const d2 = varying(lit.element(int(i.w.add(0.5))));
    lightOnly(s as never);
    s.positionNode = i.xyz;
    s.scaleNode = T.max!(float(5), length(i.xyz.sub(T.cameraPosition!)).mul(0.03));
    s.colorNode = mix(vec3(0.05, 0.5, 0.75).mul(b2.pow(2).add(0.3)), vec3(0.8, 0.42, 0.1), d2)
      .mul(exp(r.mul(-5)).add(exp(r.mul(-18))))
      .mul(smoothstep(1, 0.6, r))
      .mul(airFade());
    void vec4;
    void step;
    this.halo = new Sprite(s);
    this.halo.count = SPOTS.length;
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 27;
    this.bin.push(g, src, m, s);
  }
  get count(): number {
    return this.found.filter((v) => v).length;
  }
  has(i: number): boolean {
    return !!this.found[i];
  }
  mark(i: number): void {
    if (i in this.found) this.found[i] = 1;
  }
  /** The buoy the car is passing, or -1. */
  near(p: Vector3, r = 15): number {
    return SPOTS.findIndex((s) => p.distanceToSquared(this.v.set(...s)) < r * r);
  }
  /** The buoy under a ray from the camera: generous, because it is small. Returns its number and its distance. */
  under(cam: PerspectiveCamera, dir: Vector3): { i: number; far: number } | null {
    let best: { i: number; far: number } | null = null;
    SPOTS.forEach((s, i) => {
      this.d.set(...s).sub(cam.position);
      const far = this.d.length();
      if (far > 700) return;
      const off = Math.acos(Math.min(1, this.d.divideScalar(far).dot(dir)));
      if (off < Math.max(0.014, 0.9 / far) && (!best || far < best.far)) best = { i, far };
    });
    return best;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
    this.halo.removeFromParent();
  }
}
