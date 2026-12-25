import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  DoubleSide,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import { past, rim, WORLD } from '../city/limit';
import { airFade, lightOnly, U } from '../engine/air';
import { T, type N } from '../engine/tsl';
const {
  Fn,
  vec2,
  vec3,
  float,
  abs,
  dot,
  exp,
  fract,
  length,
  max,
  min,
  mix,
  mod,
  smoothstep,
  step,
  positionWorld,
  positionLocal,
  attribute,
  varying,
  uniform,
} = T;
/** What a pilot near the limit is told. */
export interface Limit {
  /** 0 far away, 1 at the limit. */
  near: number;
  /** Radians to turn for home: positive is to the right. */
  turn: number;
  /** The ceiling, not the rim, is what is close. */
  high: boolean;
}
const UP = new Vector3(0, 1, 0);
/** Metres before the rim and before the ceiling at which the warning begins. */
const RIM = 420;
const ROOF = 190;

/** The limit of the flying area. Nobody sees it until they come close: then a honeycomb of light glows ahead of the car, and three arrows beside it point home. */
export class Edge {
  readonly group = new Group();
  readonly limit: Limit = { near: 0, turn: 0, high: false };
  private car = uniform(new Vector3()).setGroup(T.renderGroup!);
  private power = uniform(0).setGroup(T.renderGroup!);
  private arrows: Mesh;
  private bin: { dispose(): void }[] = [];
  private v = new Vector3();
  private q = new Quaternion();
  constructor() {
    const comb = Fn(([p]: N[]) => {
      const s = vec2(1, 1.7320508);
      const h = s.mul(0.5);
      const a = mod(p, s).sub(h).toVar();
      const b = mod(p.sub(h), s).sub(h).toVar();
      const g = mix(b, a, step(dot(a, a), dot(b, b))).toVar();
      const e = abs(g);
      return float(0.5).sub(max(dot(e, s.normalize()), e.x));
    });
    const wall = (roof: boolean): MeshBasicNodeMaterial => {
      const m = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      });
      lightOnly(m);
      const q = roof ? positionWorld.xz : varying(attribute('aRim', 'vec2'));
      const d = length(positionWorld.sub(this.car)).toVar();
      const e = comb(q.div(34)).toVar();
      const line = smoothstep(0.075, 0.02, e);
      const pulse = smoothstep(0.9, 1, fract(d.div(260).sub(U.time.mul(0.55)).negate())).mul(0.9);
      const cell = smoothstep(0.02, 0.5, e).mul(0.07);
      m.colorNode = mix(vec3(1.5, 0.5, 0.12), vec3(1.6, 0.2, 0.1), this.power)
        .mul(line.mul(pulse.add(0.45)).add(cell))
        .mul(exp(d.div(-170)))
        .mul(this.power)
        .mul(1.5)
        .mul(airFade().pow(0.5));
      this.bin.push(m);
      return m;
    };
    const wallOf = new BufferGeometry();
    const P: number[] = [];
    const Q: number[] = [];
    const I: number[] = [];
    const ring = rim(24, 6);
    ring.forEach((p, i) => {
      for (const y of [-20, WORLD.high + 40]) {
        P.push(p.x, y, p.z);
        Q.push(p.u, y);
      }
      if (i) {
        const o = i * 2;
        I.push(o - 2, o - 1, o, o, o - 1, o + 1);
      }
    });
    wallOf.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
    wallOf.setAttribute('aRim', new BufferAttribute(new Float32Array(Q), 2));
    wallOf.setIndex(I);
    const top = new PlaneGeometry(WORLD.hx * 2, WORLD.hz * 2);
    top.rotateX(-Math.PI / 2);
    top.translate(WORLD.x, WORLD.high + 6, WORLD.z);
    this.bin.push(wallOf, top);
    for (const [g, roof] of [
      [wallOf, false],
      [top, true],
    ] as const) {
      const q = new Mesh(g, wall(roof));
      q.frustumCulled = false;
      q.renderOrder = 27;
      this.group.add(q);
    }
    // three chevrons, one behind the other, that run towards home
    const pos: number[] = [];
    for (let i = 0; i < 3; i++) {
      const z = -i * 1.5;
      const A = [
        [0, z - 1.15],
        [1.25, z],
        [1.25, z + 0.55],
        [0, z - 0.6],
        [-1.25, z + 0.55],
        [-1.25, z],
      ];
      for (const [a, b, c] of [
        [0, 1, 2],
        [0, 2, 3],
        [0, 3, 4],
        [0, 4, 5],
      ] as const) {
        for (const k of [a, b, c]) pos.push(A[k]![0]!, 0, A[k]![1]!);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    lightOnly(m);
    m.colorNode = vec3(1.7, 1.05, 0.35)
      .mul(
        smoothstep(0.55, 1, fract(positionLocal.z.div(4.5).add(U.time.mul(1.3))))
          .mul(1.1)
          .add(0.35),
      )
      .mul(min(this.power.mul(3), 1));
    this.arrows = new Mesh(g, m);
    this.arrows.frustumCulled = false;
    this.arrows.renderOrder = 46;
    this.group.add(this.arrows);
    this.bin.push(g, m);
    this.group.visible = false;
  }
  /** Looks at where the car is and which way it points, and says how close the limit is. */
  watch(pos: Vector3, yaw: number): Limit {
    const dx = WORLD.x - pos.x;
    const dz = WORLD.z - pos.z;
    const side = (past(pos.x, pos.z) + RIM) / RIM;
    const roof = (pos.y - (WORLD.high - ROOF)) / ROOF;
    const l = this.limit;
    const home = Math.atan2(-dx, -dz);
    const off = Math.atan2(Math.sin(home - yaw), Math.cos(home - yaw));
    l.high = roof > side;
    l.near = Math.min(1, Math.max(0, side, roof));
    l.turn = -off;
    this.car.value.copy(pos);
    this.power.value = l.near;
    this.group.visible = l.near > 0;
    this.arrows.visible = l.near > 0 && !(l.high && side <= 0);
    if (!this.group.visible) return l;
    // the arrows hang above the bonnet, leaning towards the pilot, and turn on the spot like the one on the page: up is ahead, down is behind
    this.arrows.position.copy(pos).add(this.v.set(-Math.sin(yaw) * 5.5, 2.7, -Math.cos(yaw) * 5.5));
    this.arrows.quaternion
      .setFromAxisAngle(UP, yaw)
      .multiply(this.q.setFromAxisAngle(this.v.set(1, 0, 0), 1.02))
      .multiply(this.q.setFromAxisAngle(UP, off));
    return l;
  }
  hide(): void {
    this.group.visible = false;
    this.limit.near = 0;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
