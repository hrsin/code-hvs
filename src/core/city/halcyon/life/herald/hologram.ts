import {
  AdditiveBlending,
  NormalBlending,
  BackSide,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  Sprite,
  SpriteNodeMaterial,
  type BufferGeometry,
} from 'three/webgpu';
import { T, type N } from '../../engine/tsl';
import { airAt, lightOnly, U } from '../../engine/air';
import type { HeraldModel } from './model';
const {
  Fn,
  attribute,
  varying,
  vec2,
  vec3,
  vec4,
  float,
  abs,
  dot,
  exp,
  floor,
  fract,
  fwidth,
  length,
  max,
  min,
  mix,
  normalize,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  cameraPosition,
  positionGeometry,
  positionWorld,
  normalWorldGeometry,
} = T;
const hash = (p: N): N => fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
/** Deep teal in the shade, cyan in the light, pale only at the very edges, so the colour never burns out to white. */
const ramp = (v: N): N =>
  mix(
    mix(vec3(0.0, 0.018, 0.034), vec3(0.002, 0.2, 0.28), smoothstep(0, 0.55, v)),
    vec3(0.07, 0.92, 1.08),
    smoothstep(0.45, 1.6, v),
  );

/**
 * The sculpture made of light. It is drawn three times: once into depth only, so near surfaces hide far ones and the face stays readable;
 * once as lit skin on top of that; and once, very faintly, as the insides seen through it.
 */
export class Hologram {
  readonly group = new Group();
  /** 1 is full strength at night; day turns it down to a ghost. */
  readonly strength = uniform(1);
  /** How much of the sky behind it is held back. Without this, bright clouds would turn the figure milky. */
  readonly body = uniform(0.86);
  /** How thick the air is around it: none on the turntable. */
  readonly haze = uniform(0);
  private bin: { dispose(): void }[] = [];

  constructor(private model: HeraldModel) {
    const p = varying(
      positionGeometry.mul(model.size).add(vec3(model.low.x, model.low.y, model.low.z)),
    );
    const info = varying(attribute('aInfo', 'vec4'));
    const open = info.x.div(255);
    const kind = floor(info.y.add(0.5));
    // a rare dip, and a tremble nobody would notice on its own
    const beat = floor(U.time.mul(11));
    const flicker = float(1)
      .sub(step(0.985, hash(vec3(beat, 3, 7))).mul(0.28))
      .mul(sin(U.time.mul(23)).mul(0.012).add(1));
    // it condenses out of the beam: ragged at the feet, whole from the knees up
    const cell = floor(p.mul(170));
    const grain = hash(cell);
    const solid = smoothstep(-0.16, 0.3, p.y.add(grain.sub(0.5).mul(0.26))).toVar();
    const sparkle = step(0.975, hash(cell.add(floor(U.time.mul(5).add(grain.mul(7))))))
      .mul(smoothstep(0.7, 0.0, p.y))
      .mul(smoothstep(-0.17, 0, p.y));

    const skin = Fn(() => {
      const n = normalize(normalWorldGeometry).toVar();
      const v = normalize(cameraPosition.sub(positionWorld)).toVar();
      const facing = max(dot(n, v), 0).toVar();
      // studio light that walks round with the viewer, always from high on the left: carved form from every side, never a dark back
      const flat = normalize(vec3(v.x, 0, v.z)).toVar();
      const right = vec3(flat.z, 0, flat.x.negate());
      const key = max(
        dot(
          n,
          normalize(
            flat
              .mul(0.62)
              .add(right.mul(-0.55))
              .add(vec3(0, 0.75, 0)),
          ),
        ),
        0,
      );
      const fill = dot(
        n,
        normalize(
          flat
            .mul(0.4)
            .add(right.mul(0.75))
            .add(vec3(0, 0.1, 0)),
        ),
      )
        .mul(0.5)
        .add(0.5);
      const form = key
        .pow(1.35)
        .mul(0.74)
        .add(fill.mul(fill).mul(0.17))
        .add(0.03)
        .mul(open.mul(open).mul(0.88).add(0.12));
      const rim = float(1).sub(facing).pow(3).mul(open.mul(0.75).add(0.25));
      // scan lines bend with the surface because depth is folded into their height; they melt to their average before they can shimmer
      const line = p.y.add(p.z.mul(0.34)).mul(330).sub(U.time.mul(1.4));
      const w = fwidth(line).toVar();
      const scan = mix(sin(line.mul(6.2832)).mul(0.5).add(0.5), 0.5, smoothstep(0.25, 0.6, w));
      const broad = sin(p.y.mul(7).sub(U.time.mul(0.55)))
        .mul(0.5)
        .add(0.5)
        .pow(6);
      const metal = step(2.5, kind).mul(step(kind, 3.5));
      const ring = step(5.5, kind).mul(step(kind, 6.5));
      const eyes = step(7.5, kind);
      // feathers: a rib down the middle and barbs that leave it at a slant, for when the camera passes a wing. Both fade before they are finer than a pixel
      const rib = info.z.div(255);
      const run = info.w.div(255);
      const plume = smoothstep(0.004, 0.02, run).mul(step(kind, 7.5));
      const barb = run.mul(64).sub(rib.mul(5));
      const bw = fwidth(barb).toVar();
      const vane = mix(
        1,
        sin(barb.mul(6.2832))
          .mul(0.2)
          .add(sin(barb.mul(1.9)).mul(0.16))
          .add(0.94),
        smoothstep(0.5, 0.12, bw)
          .mul(smoothstep(0.06, 0.16, rib))
          .mul(plume),
      );
      const spine = smoothstep(0.1, 0.05, rib)
        .mul(plume)
        .mul(smoothstep(0.5, 0.12, bw))
        .mul(0.22);
      const body = form
        .mul(vane)
        .add(spine)
        .mul(scan.mul(0.6).add(0.7))
        .add(rim.mul(0.95))
        .add(broad.mul(0.09))
        .mul(metal.mul(0.18).add(1))
        .add(ring.mul(0.22));
      // deepen the shade, so carving reads from two kilometres away
      return ramp(body.max(0).pow(1.7).mul(1.5))
        .add(vec3(0.9, 2.0, 2.05).mul(eyes))
        .mul(solid)
        .add(vec3(0.4, 1.4, 1.5).mul(sparkle));
    });
    const seen = airAt(positionWorld).a.pow(0.45);
    const power = this.strength.mul(flicker);
    const first = new MeshBasicNodeMaterial({ colorWrite: false });
    first.fog = false;
    first.alphaTest = 0.5;
    first.opacityNode = step(0.08, solid);
    const front = this.light();
    const cover = solid.mul(this.body).max(0.02);
    front.blending = NormalBlending;
    front.premultipliedAlpha = true;
    // solid enough to need its own motion: without it, frame blending and blur take it for sky and smear it in flight
    front.mrtNode = T.mrt!({
      normal: vec4(0),
      velocity: vec4(T.velocity.xy, 0, 1),
      albedo: vec4(0),
    });
    front.opacityNode = cover;
    front.colorNode = skin().mul(seen).mul(power).div(cover);
    const inner = this.light();
    inner.side = BackSide;
    inner.colorNode = vec3(0.001, 0.014, 0.02)
      .mul(open.mul(0.7).add(0.3))
      .mul(solid)
      .mul(seen)
      .mul(power);
    for (const g of [model.body, model.wings]) {
      this.add(g, inner, 30);
      this.add(g, first, 31);
      this.add(g, front, 32);
    }
    this.beam(seen, power);
    this.aura(power);
  }

  private light(): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    lightOnly(m);
    this.bin.push(m);
    return m;
  }
  private add(g: BufferGeometry, m: MeshBasicNodeMaterial, order: number): void {
    const q = new Mesh(g, m);
    q.scale.setScalar(this.model.size);
    q.position.copy(this.model.low);
    q.renderOrder = order;
    q.frustumCulled = false;
    this.group.add(q);
    if (!this.bin.includes(m)) this.bin.push(m);
  }

  /** The shaft of light it stands in: brightest at the bottom, streaked, with dust drifting up. */
  private beam(seen: N, power: N): void {
    for (const [r0, r1, k] of [
      [0.5, 0.82, 0.34],
      [0.24, 0.42, 0.42],
    ] as const) {
      const g = new CylinderGeometry(r1, r0, 1.5, 64, 1, true);
      const m = this.light();
      m.side = DoubleSide;
      const q = uv();
      const n = normalize(normalWorldGeometry);
      const v = normalize(cameraPosition.sub(positionWorld));
      const edge = abs(dot(n, v)).pow(1.6);
      const streak = sin(q.x.mul(251))
        .mul(sin(q.x.mul(97).add(U.time.mul(0.3))))
        .mul(0.22)
        .add(0.78);
      const dust = step(
        0.988,
        hash(vec3(floor(vec2(q.x.mul(240), q.y.mul(110).sub(U.time.mul(4)))), 5)),
      ).mul(1.6);
      m.colorNode = vec3(0.03, 0.42, 0.52)
        .mul(exp(q.y.mul(-3.2)))
        .mul(smoothstep(1, 0.55, q.y))
        .mul(smoothstep(0, 0.12, q.y))
        .mul(edge)
        .mul(streak.add(dust))
        .mul(k)
        .mul(seen)
        .mul(power);
      const b = new Mesh(g, m);
      b.position.y = 0.28;
      b.renderOrder = 33;
      b.frustumCulled = false;
      this.group.add(b);
      this.bin.push(g);
    }
    void min;
  }
  /** Glow of the lit air around the whole figure, so it belongs to the sky it stands in. */
  private aura(power: N): void {
    const m = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const r = length(uv().sub(0.5)).mul(2);
    lightOnly(m as never);
    m.colorNode = vec3(0.012, 0.16, 0.2)
      .mul(exp(r.mul(-3.4)))
      .mul(smoothstep(1, 0.4, r))
      .mul(power)
      .mul(this.haze);
    const s = new Sprite(m);
    s.position.set(0, 1.45, -0.4);
    s.scale.setScalar(6.5);
    s.renderOrder = 29;
    this.group.add(s);
    this.bin.push(m);
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
