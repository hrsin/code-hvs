import {
  InstancedBufferAttribute,
  NormalBlending,
  Sprite,
  SpriteNodeMaterial,
  type Texture,
} from 'three/webgpu';
import type { Rng } from '../engine/rng';
import { T } from '../engine/tsl';
import { airAt, lightOnly, streetLight, U } from '../engine/air';
import type { GlowGrid } from '../engine/glow';
const {
  Fn,
  vec2,
  vec3,
  vec4,
  float,
  int,
  uv,
  length,
  smoothstep,
  fract,
  sin,
  mix,
  texture,
  instancedBufferAttribute,
  positionWorld,
  varying,
  cameraPosition,
} = T;

/** A vent: where, how wide the plume starts, how high it climbs. */
export interface Vent {
  p: readonly [number, number, number];
  r: number;
  rise: number;
}

/** Soft plumes from roof vents and street gratings. They take their colour from the light around them, so street steam glows gold and roof steam turns violet. */
export class Steam {
  readonly sprite: Sprite;
  private mat: SpriteNodeMaterial;
  constructor(vents: readonly Vent[], scans: Texture, glow: GlowGrid, rng: Rng, puffs = 14) {
    const a: number[] = [];
    const b: number[] = [];
    for (const v of vents) {
      for (let i = 0; i < puffs; i++) {
        a.push(...v.p, (i + rng.range(0, 0.8)) / puffs);
        b.push(v.r, v.rise, rng.next(), rng.range(0.8, 1.25));
      }
    }
    const m = (this.mat = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    }));
    const A = instancedBufferAttribute(new InstancedBufferAttribute(new Float32Array(a), 4));
    const B = instancedBufferAttribute(new InstancedBufferAttribute(new Float32Array(b), 4));
    lightOnly(m as never);
    // each puff climbs, widens and leans with the wind, then starts again at the vent
    const age = fract(A.w.add(U.time.mul(float(1.7).div(B.y)).mul(B.w)));
    const wind = age.mul(age).mul(B.y);
    m.positionNode = A.xyz.add(
      vec3(
        wind.mul(0.42).add(
          sin(age.mul(9).add(B.z.mul(6)))
            .mul(B.x)
            .mul(0.5),
        ),
        age.mul(B.y),
        wind.mul(-0.2),
      ),
    );
    m.scaleNode = vec2(B.x.mul(2).add(age.mul(B.y).mul(0.62)));
    m.rotationNode = B.z.mul(6.28).add(age.mul(B.z.sub(0.5)).mul(2));
    const vAge = varying(age);
    const seed = varying(B.z);
    const c = Fn(() => {
      const q = uv();
      const r = length(q.sub(0.5)).mul(2);
      const n = texture(
        scans,
        q.mul(0.55).add(vec2(seed.mul(7), seed.mul(3).sub(U.time.mul(0.012)))),
      ).depth(int(1)).r;
      const n2 = texture(scans, q.mul(0.23).add(seed.mul(5))).depth(int(0)).r;
      const edge = smoothstep(1, 0.1, r.add(n.sub(0.5).mul(0.9)).add(n2.sub(0.5).mul(0.7)));
      // thin at the mouth, thickest early, gone at the top; and never a grey sheet across the lens
      const alpha = edge
        .mul(smoothstep(0, 0.08, vAge))
        .mul(smoothstep(1, 0.25, vAge))
        .mul(0.34)
        .mul(smoothstep(6, 30, length(positionWorld.sub(cameraPosition))));
      const up = vec3(0, 1, 0);
      const sky = mix(U.horizon, U.zenith, 0.35).mul(1.1);
      const lit = sky
        .add(glow.at(positionWorld, up).mul(0.8))
        .add(streetLight(positionWorld, up).mul(1.6))
        .add(U.sun.mul(smoothstep(140, 320, positionWorld.y)).mul(0.5))
        .toVar();
      const air = airAt(positionWorld).toVar();
      return vec4(lit.mul(0.75).mul(air.a).add(air.rgb), alpha);
    })();
    m.colorNode = c.rgb;
    m.opacityNode = c.a;
    this.sprite = new Sprite(m);
    this.sprite.count = a.length / 4;
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 20;
  }
  dispose(): void {
    this.mat.dispose();
    this.sprite.removeFromParent();
  }
}
