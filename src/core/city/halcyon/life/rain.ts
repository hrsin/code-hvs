import {
  AdditiveBlending,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Vector3,
} from 'three/webgpu';
import type { Rng } from '../engine/rng';
import { T, type N } from '../engine/tsl';
import { airFade, lightOnly, streetLight, U } from '../engine/air';
import { DECK } from '../city/marks/deck/plan';
import { ROOM } from '../city/marks/room';
const {
  Fn,
  attribute,
  varying,
  vec3,
  float,
  abs,
  cross,
  exp,
  fract,
  length,
  max,
  mix,
  normalize,
  smoothstep,
  step,
  uniform,
  uv,
  cameraPosition,
  positionGeometry,
  select,
} = T;
const FALL = new Vector3(-1.6, -11.5, 0.9);
/** Half the box of drops that travels with the camera: a dense one close by, and a wide one of longer streaks beyond it. */
const CLOSE = 13;
const WIDE = 52;
/** Keeps rain out from under a roof: 1 outside the box, 0 in it. */
const outside = (p: N, x: number, z: number, hx: number, hz: number, top: number): N =>
  max(max(step(hx, abs(p.x.sub(x))), step(hz, abs(p.z.sub(z)))), step(top, p.y));

/**
 * Rain over The Works, and about the apartment high in the Terraces. Drops belong to the city, not to the lens: the box of drops wraps round the camera
 * while each keeps its own place in the air, so it starts as the camera banks into Foundry Avenue and thins as it climbs away.
 */
export class Rain {
  readonly mesh: Mesh;
  private bin: { dispose(): void }[];
  private flow = uniform(new Vector3(...FALL));
  private last = new Vector3();
  private v = new Vector3();
  private fresh = true;
  private all = uniform(0);
  /** Rain in every quarter, not only where the weather has it. */
  set everywhere(on: boolean) {
    this.all.value = on ? 1 : 0;
  }
  constructor(rng: Rng, count = 9000) {
    const q = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = q.index;
    for (const [k, a] of Object.entries(q.attributes)) g.setAttribute(k, a);
    g.instanceCount = count;
    g.setAttribute(
      'aDrop',
      new InstancedBufferAttribute(
        new Float32Array(
          Array.from({ length: count * 4 }, (_, i) =>
            i % 4 === 3 ? ((i >> 2) % 9 < 4 ? 0 : 1) + rng.range(0, 0.99) : rng.next(),
          ),
        ),
        4,
      ),
    );
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    const d = attribute('aDrop', 'vec4');
    lightOnly(m);
    const wide = step(1, d.w);
    const own = fract(d.w);
    const half = mix(float(CLOSE), float(WIDE), wide);
    const fall = vec3(FALL.x, FALL.y, FALL.z).mul(own.mul(0.3).add(0.85));
    const at = fract(d.xyz.add(fall.mul(U.time).sub(cameraPosition).div(half.mul(2))))
      .sub(0.5)
      .mul(half.mul(2))
      .add(cameraPosition)
      .toVar();
    // a drop is a streak along the way it moves past the lens, a little longer than life while the camera is flying
    const streak = this.flow.mul(0.034);
    const long = length(streak)
      .clamp(0.28, 2.6)
      .mul(mix(1, 1.7, wide));
    const axis = normalize(streak);
    const to = cameraPosition.sub(at);
    const dist = length(to);
    const side = normalize(cross(axis, to));
    const thick = max(float(0.009), dist.mul(0.0015));
    m.positionNode = Fn(() =>
      at.add(axis.mul(positionGeometry.y.mul(long))).add(side.mul(positionGeometry.x.mul(thick))),
    )();
    const [dx, , dz] = DECK.at;
    const room = vec3((ROOM.x0 + ROOM.x1) / 2, ROOM.floor + 2, (ROOM.z0 + ROOM.z1) / 2);
    const falls = max(
      this.all,
      max(
        smoothstep(80, 190, at.x).mul(smoothstep(-820, -560, at.z)),
        smoothstep(170, 70, length(at.sub(room))),
      ),
    )
      .mul(outside(at, dx, dz, DECK.half + 1.3, DECK.half + 1.3, DECK.at[1] + 10))
      .mul(outside(at, room.x, room.z, 7.5, 7, ROOM.floor + ROOM.h + 1))
      .mul(step(own.mul(0.98), U.rain));
    const light = varying(
      streetLight(at, vec3(0, 0.4, 0))
        .mul(1.5)
        .add(
          mix(U.horizon, U.zenith, 0.3)
            .mul(0.8)
            .add(vec3(0.035, 0.05, 0.065)),
        ),
    );
    const shown = varying(
      falls
        .mul(smoothstep(0.5, 1.8, dist))
        .mul(smoothstep(half, half.mul(0.62), dist))
        .mul(select(at.y.lessThan(0.2), float(0), float(1))),
    );
    const u = uv();
    m.colorNode = light
      .mul(shown)
      .mul(exp(u.x.sub(0.5).mul(4).pow(2).negate()))
      .mul(smoothstep(0, 0.35, u.y))
      .mul(smoothstep(1, 0.7, u.y))
      .mul(2.6)
      .mul(airFade());
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 24;
    this.bin = [q, g, m];
  }
  /** Shown for one hidden frame whatever the weather, so its shader is ready. */
  warm = false;
  update(eye: Vector3, dt: number): void {
    const works = eye.x > 40 && eye.z > -900;
    const home =
      this.v
        .set((ROOM.x0 + ROOM.x1) / 2, ROOM.floor, (ROOM.z0 + ROOM.z1) / 2)
        .distanceToSquared(eye) <
      240 ** 2;
    this.mesh.visible =
      this.warm || ((U.rain.value as number) > 0 && (works || home || this.all.value > 0));
    const flow = this.flow.value as Vector3;
    if (dt > 0 && !this.fresh) {
      this.v.copy(eye).sub(this.last).divideScalar(dt);
      if (this.v.lengthSq() > 400 ** 2) this.v.set(0, 0, 0);
      this.v.negate().add(FALL);
      flow.lerp(this.v, Math.min(1, dt * 9));
    } else flow.copy(FALL);
    this.last.copy(eye);
    this.fresh = false;
  }
  thin(share: number): void {
    const g = this.mesh.geometry as InstancedBufferGeometry;
    g.instanceCount = Math.ceil(g.attributes.aDrop!.count * share);
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
  }
}
