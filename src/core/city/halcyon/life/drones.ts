import {
  AdditiveBlending,
  InstancedBufferAttribute,
  Sprite,
  SpriteNodeMaterial,
  Vector3,
  type PerspectiveCamera,
} from 'three/webgpu';
import type { Rng } from '../engine/rng';
import { lightOnly, U } from '../engine/air';
import { T } from '../engine/tsl';
import { glyph } from './letters';
const {
  vec3,
  float,
  sin,
  cos,
  mix,
  smoothstep,
  uv,
  length,
  exp,
  instancedBufferAttribute,
  uniform,
  varying,
  max,
  cameraPosition,
} = T;
/** Seconds of the whole show. */
const LONG = 20;
const COUNT = 320;
/** The prize for finding every sensor: a swarm of lights that climbs above the canyon, draws two initials, turns once and scatters. */
export class Drones {
  readonly sprite: Sprite;
  private t = uniform(99);
  private at = uniform(new Vector3());
  private yaw = uniform(0);
  private mat: SpriteNodeMaterial;
  private from = -1;
  constructor(rng: Rng, initials: string) {
    // points spread evenly along the strokes of the letters, the rest in a ring about them
    const pts: [number, number][] = [];
    const strokes: { p: [number, number][]; l: number }[] = [];
    let u = 0;
    for (const c of initials) {
      const g = glyph(c);
      for (const s of g.strokes) {
        const p = s.map(([x, y]) => [u + x, y] as [number, number]);
        let l = 0;
        for (let i = 1; i < p.length; i++) {
          l += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
        }
        strokes.push({ p, l });
      }
      u += g.w + 0.4;
    }
    const wide = u - 0.4;
    const all = strokes.reduce((a, s) => a + s.l, 0);
    const inLetters = Math.round(COUNT * 0.72);
    for (let k = 0; k < inLetters; k++) {
      let d = ((k + 0.5) / inLetters) * all;
      for (const { p, l } of strokes) {
        if (d > l) {
          d -= l;
          continue;
        }
        for (let i = 1; i < p.length; i++) {
          const L = Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
          if (d > L) {
            d -= L;
            continue;
          }
          const f = d / (L || 1);
          pts.push([
            p[i - 1]![0] + (p[i]![0] - p[i - 1]![0]) * f - wide / 2,
            p[i - 1]![1] + (p[i]![1] - p[i - 1]![1]) * f - 0.5,
          ]);
          break;
        }
        break;
      }
    }
    while (pts.length < COUNT) {
      const a = ((pts.length - inLetters) / (COUNT - inLetters)) * Math.PI * 2;
      pts.push([Math.cos(a) * (wide / 2 + 0.55), Math.sin(a) * (wide / 2 + 0.55)]);
    }
    const to = instancedBufferAttribute(
      new InstancedBufferAttribute(
        new Float32Array(
          pts.flatMap(([x, y], i) => [x * 110, y * 110, i < inLetters ? 0 : 1, rng.next()]),
        ),
        4,
      ),
    );
    const home = instancedBufferAttribute(
      new InstancedBufferAttribute(
        new Float32Array(
          pts.flatMap(() => [rng.range(-150, 150), rng.range(-330, -260), rng.range(-90, 90)]),
        ),
        3,
      ),
    );
    const m = (this.mat = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }));
    const own = to.w;
    const t = this.t;
    const up = smoothstep(own.mul(2.2), own.mul(2.2).add(3.6), t);
    const off = smoothstep(own.mul(1.6).add(15), own.mul(1.6).add(LONG - 1.8), t);
    lightOnly(m as never);
    // one slow turn on the spot in the middle of the show, so that it is seen to hang in space
    const spin = smoothstep(7.2, 11.6, t)
      .mul(Math.PI * 2)
      .add(this.yaw);
    const wave = sin(t.mul(1.6).add(to.x.mul(0.03))).mul(3);
    const shape = vec3(to.x, to.y.add(wave), sin(t.mul(0.9).add(own.mul(6.28))).mul(3));
    const swirl = vec3(
      sin(t.mul(1.1).add(own.mul(20))),
      cos(t.mul(0.8).add(own.mul(31))),
      sin(t.mul(0.7).add(own.mul(47))),
    )
      .mul(up.mul(up.oneMinus()).mul(4))
      .mul(60);
    const fly = mix(home, shape, up).add(swirl);
    const burst = vec3(sin(own.mul(97)), cos(own.mul(61)).mul(0.7).sub(0.5), sin(own.mul(43)))
      .mul(off.mul(off))
      .mul(420);
    const q = fly.add(burst);
    const place = vec3(
      q.x.mul(cos(spin)).add(q.z.mul(sin(spin))),
      q.y,
      q.z.mul(cos(spin)).sub(q.x.mul(sin(spin))),
    ).add(this.at);
    m.positionNode = place;
    m.scaleNode = max(float(3.4), length(place.sub(cameraPosition)).mul(0.017));
    const r = length(uv().sub(0.5)).mul(2);
    const twinkle = sin(U.time.mul(9).add(varying(own).mul(60)))
      .mul(0.25)
      .add(0.85);
    const tone = mix(
      mix(vec3(0.1, 1.0, 1.25), vec3(1.7, 0.72, 0.16), smoothstep(5, 6.6, t)),
      vec3(0.15, 0.9, 1.2),
      varying(to.z),
    );
    m.colorNode = tone
      .mul(exp(r.mul(-4.5)).add(exp(r.mul(-16)).mul(1.5)))
      .mul(smoothstep(1, 0.6, r))
      .mul(twinkle)
      .mul(smoothstep(0, 1.2, t))
      .mul(varying(off).oneMinus())
      .mul(1.9);
    this.sprite = new Sprite(m);
    this.sprite.count = COUNT;
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 28;
    this.sprite.visible = false;
  }
  /** Begins in the sky in front of the visitor. */
  start(cam: PerspectiveCamera, time: number): void {
    const d = new Vector3(0.22, 0, 0.5).unproject(cam).sub(cam.position).normalize();
    const p = this.at.value as Vector3;
    const flat = Math.atan2(d.x, d.z);
    p.copy(cam.position).add(new Vector3(Math.sin(flat), 0, Math.cos(flat)).multiplyScalar(430));
    p.y = Math.max(430, cam.position.y + 95);
    this.yaw.value = flat + Math.PI;
    this.from = time;
    this.sprite.visible = true;
  }
  get on(): boolean {
    return this.sprite.visible;
  }
  update(time: number): void {
    if (this.from < 0) return;
    this.t.value = time - this.from;
    if (this.t.value > LONG) {
      this.from = -1;
      this.sprite.visible = false;
    }
  }
  dispose(): void {
    this.mat.dispose();
    this.sprite.removeFromParent();
  }
}
