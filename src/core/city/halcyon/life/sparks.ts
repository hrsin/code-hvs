import {
  AdditiveBlending,
  InstancedBufferAttribute,
  Sprite,
  SpriteNodeMaterial,
  Vector2,
  Vector3,
} from 'three/webgpu';
import type { Rng } from '../engine/rng';
import { lightOnly, U } from '../engine/air';
import { T } from '../engine/tsl';
const {
  vec2,
  vec3,
  uv,
  length,
  exp,
  smoothstep,
  instancedBufferAttribute,
  uniform,
  mix,
  step,
  varying,
} = T;
/** A shower of sparks from a sign that has been struck. */
export class Sparks {
  readonly sprite: Sprite;
  private at = uniform(new Vector3());
  private size = uniform(new Vector2(1, 1));
  private mat: SpriteNodeMaterial;
  private until = -1;
  constructor(rng: Rng, count = 70) {
    const a = instancedBufferAttribute(
      new InstancedBufferAttribute(
        new Float32Array(
          Array.from({ length: count }, () => [
            rng.range(-0.5, 0.5),
            rng.range(-0.5, 0.5),
            rng.range(0, 1.1),
            rng.next(),
          ]).flat(),
        ),
        4,
      ),
    );
    const b = instancedBufferAttribute(
      new InstancedBufferAttribute(
        new Float32Array(
          Array.from({ length: count }, () => [
            rng.range(-4, 4),
            rng.range(0, 6),
            rng.range(-4, 4),
          ]).flat(),
        ),
        3,
      ),
    );
    const m = (this.mat = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }));
    lightOnly(m as never);
    const age = U.time.sub(U.struck.y).sub(a.z);
    const life = a.w.mul(0.9).add(0.5);
    const k = age.div(life);
    const alive = step(0, age).mul(step(k, 1));
    const place = this.at
      .add(vec3(a.x.mul(this.size.x), a.y.mul(this.size.y), a.x.mul(this.size.x).mul(0.3)))
      .add(b.mul(age.max(0)))
      .add(vec3(0, age.max(0).pow(2).mul(-5.5), 0));
    m.positionNode = place;
    m.scaleNode = vec2(1, 1)
      .mul(T.max!(0.5, length(place.sub(T.cameraPosition!)).mul(0.014)))
      .mul(alive)
      .mul(k.oneMinus().max(0).mul(0.8).add(0.2));
    const r = length(uv().sub(0.5)).mul(2);
    m.colorNode = mix(vec3(6, 4.6, 2.6), vec3(3, 0.7, 0.1), varying(k).clamp(0, 1))
      .mul(exp(r.mul(-5)).add(exp(r.mul(-20)).mul(3)))
      .mul(smoothstep(1, 0.6, r));
    this.sprite = new Sprite(m);
    this.sprite.count = count;
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 27;
    this.sprite.visible = false;
  }
  strike(x: number, y: number, z: number, w: number, h: number, time: number): void {
    (this.at.value as Vector3).set(x, y, z);
    (this.size.value as Vector2).set(w, h);
    this.until = time + 3;
    this.sprite.visible = true;
  }
  update(time: number): void {
    if (this.sprite.visible && time > this.until) this.sprite.visible = false;
  }
  dispose(): void {
    this.mat.dispose();
    this.sprite.removeFromParent();
  }
}
