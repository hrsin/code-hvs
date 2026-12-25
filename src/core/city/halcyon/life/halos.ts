import {
  AdditiveBlending,
  InstancedBufferAttribute,
  Sprite,
  SpriteNodeMaterial,
} from 'three/webgpu';
import { T } from '../engine/tsl';
import { airFade, lightOnly, U } from '../engine/air';
import type { P3 } from '../city/kit';
const { vec3, uv, length, exp, smoothstep, instancedBufferAttribute, uniform } = T;
/** Soft bloom of lit mist around lamps. */
export function halos(at: readonly P3[], colour: P3, size: number): Sprite {
  const m = new SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const r = length(uv().sub(0.5)).mul(2);
  lightOnly(m as never);
  m.positionNode = instancedBufferAttribute(
    new InstancedBufferAttribute(new Float32Array(at.flat()), 3),
  );
  m.scaleNode = uniform(size);
  m.colorNode = vec3(...colour)
    .mul(exp(r.mul(-4.5)).add(exp(r.mul(-16)).mul(1.4)))
    .mul(smoothstep(1, 0.5, r))
    .mul(U.lamps)
    .mul(airFade());
  const s = new Sprite(m);
  s.count = at.length;
  s.frustumCulled = false;
  return s;
}
