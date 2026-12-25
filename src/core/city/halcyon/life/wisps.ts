import { InstancedBufferAttribute, NormalBlending, Sprite, SpriteNodeMaterial } from 'three/webgpu';
import type { Rng } from '../engine/rng';
import { T, type N } from '../engine/tsl';
import { airAt, lightOnly, U } from '../engine/air';
const {
  Fn,
  vec2,
  vec3,
  vec4,
  uv,
  length,
  smoothstep,
  instancedBufferAttribute,
  positionWorld,
  varying,
  cameraPosition,
  floor,
  fract,
  max,
  dot,
  normalize,
  sin,
  mix,
  float,
} = T;

/** Soft noise worked out on the spot. A blurred scan has too few texels for something this large: its grid showed as a weave in the sky. Turned, so no streak runs level or upright. */
const spot = (p: N): N => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
const billow = (at: N): N => {
  const p = vec2(at.x.mul(0.83).add(at.y.mul(0.56)), at.y.mul(0.83).sub(at.x.mul(0.56)));
  const i = floor(p);
  const f = fract(p);
  const k = f
    .mul(f)
    .mul(f)
    .mul(f.mul(f.mul(6).sub(15)).add(10));
  return mix(
    mix(spot(i), spot(i.add(vec2(1, 0))), k.x),
    mix(spot(i.add(vec2(0, 1))), spot(i.add(1)), k.x),
    k.y,
  );
};

/** A tall building that catches cloud: its place, and the height of its top. */
export interface Peak {
  x: number;
  z: number;
  top: number;
}

/** Thin low cloud caught on the tallest crowns. It drifts, takes the colour of the sun and sky, and clears when the camera comes close. */
export class Wisps {
  readonly sprite: Sprite;
  private mat: SpriteNodeMaterial;
  constructor(peaks: readonly Peak[], rng: Rng, each = 4) {
    const a: number[] = [];
    const b: number[] = [];
    for (const p of peaks) {
      for (let i = 0; i < each; i++) {
        const t = rng.range(0, 6.28);
        const r = rng.range(20, 95);
        const size = rng.range(95, 190);
        a.push(p.x + Math.cos(t) * r, p.top * rng.range(0.74, 0.96), p.z + Math.sin(t) * r, size);
        b.push(rng.next(), rng.range(0.16, 0.34), rng.range(0.3, 0.46), 0);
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
    m.positionNode = A.xyz.add(
      vec3(
        sin(U.time.mul(0.021).add(B.x.mul(6.28))).mul(34),
        0,
        sin(U.time.mul(0.016).add(B.x.mul(17))).mul(20),
      ),
    );
    m.scaleNode = vec2(A.w, A.w.mul(B.z));
    const seed = varying(B.x);
    const alpha = varying(B.y);
    const c = Fn(() => {
      const q = uv();
      const r = length(q.sub(0.5)).mul(2);
      const p = q.mul(vec2(3.1, 1.5)).add(vec2(seed.mul(53).add(U.time.mul(0.013)), seed.mul(31)));
      const n = billow(p).toVar();
      const n2 = billow(p.mul(2.7).add(9)).toVar();
      const body = smoothstep(
        1,
        0.05,
        r.mul(0.8).add(n.sub(0.5).mul(1.1)).add(n2.sub(0.5).mul(0.6)).add(0.16),
      ).mul(smoothstep(0.96, 0.4, r)); /* nothing left before the edge of its square */
      const v = positionWorld.sub(cameraPosition).toVar();
      const air = airAt(positionWorld).toVar();
      const s = max(dot(normalize(v), U.sunDir), 0);
      const lit = U.cloudLit
        .mul(s.pow(4).mul(0.7).add(0.34))
        .mul(q.y.mul(0.7).add(0.5))
        .add(mix(U.horizon, U.zenith, 0.45).mul(U.cool).mul(0.8))
        .add(U.street.mul(U.lamps).mul(float(1).sub(q.y)).mul(0.12));
      return vec4(
        lit.mul(air.a).add(air.rgb),
        body.mul(alpha).mul(smoothstep(110, 420, length(v))),
      );
    })();
    m.colorNode = c.rgb;
    m.opacityNode = c.a;
    this.sprite = new Sprite(m);
    this.sprite.count = a.length / 4;
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 19;
  }
  dispose(): void {
    this.mat.dispose();
    this.sprite.removeFromParent();
  }
}
