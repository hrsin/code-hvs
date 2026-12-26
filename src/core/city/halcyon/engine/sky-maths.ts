import { type N, T } from './tsl';
import { Color, Vector3 } from 'three/webgpu';
import { MOODS } from './moods';

const {
  Fn,
  floor,
  asin,
  float,
  cos,
  vec2,
  atan,
  fract,
  sin,
  dot,
  mix,
  vec3,
  exp,
  smoothstep,
  max,
  uniform,
} = T;

/** The painting covers only what is above the horizon, and a little below; its rows lie closer together near the horizon, where the visitor looks. */
const LOW = -0.07;

const BEND = 0.72;

export const skyUv = (d: N): N =>
  vec2(
    atan(d.z, d.x).div(PI * 2),
    asin(d.y.clamp(-1, 1))
      .sub(LOW)
      .div(PI / 2 - LOW)
      .clamp(0, 1)
      .pow(BEND),
  );

export const skyDir = (q: N): N => {
  const a = q.x.mul(PI * 2);
  const b = q.y
    .pow(1 / BEND)
    .mul(PI / 2 - LOW)
    .add(LOW);
  return vec3(cos(a).mul(cos(b)), sin(b), sin(a).mul(cos(b)));
};

/** Reads the noise with a soft curve between its grid points: read straight, the grid shows as a weave in the clouds. */
/** Turned out of line with the compass, or streets of texels line up with the view. */
export const turned = (p: N): N =>
  vec3(dot(p, vec3(0.8, 0.36, 0.48)), dot(p, vec3(-0.6, 0.48, 0.64)), dot(p, vec3(0, -0.8, 0.6)));

const GRID = 64;

export const soft = (p: N): N => {
  const q = p.mul(GRID).sub(0.5);
  const i = floor(q);
  const f = q.sub(i);
  const k = f
    .mul(f)
    .mul(f)
    .mul(f.mul(f.mul(6).sub(15)).add(10));
  return i
    .add(mix(f, k, 0.5))
    .add(0.5)
    .div(GRID);
};

/** The colours the sky is painted with. They are set when a painting starts, so the old sky can go on showing in the colours of the hour that is ending. */
const D = MOODS.dusk;

export const P = {
  sunDir: uniform(new Vector3(...D.sunDir).normalize()),
  cover: uniform(0),
  lit: uniform(0),
  lamps: uniform(0),
  cool: uniform(new Vector3()),
  ...(Object.fromEntries(
    (['horizon', 'zenith', 'glow', 'cloudLit', 'cloudShade', 'haze', 'street'] as const).map(
      (k) => [k, uniform(new Color(...D[k]))],
    ),
  ) as Record<'horizon' | 'zenith' | 'glow' | 'cloudLit' | 'cloudShade' | 'haze' | 'street', N>),
};

export const PI = Math.PI;

export const dirOf = (q: N): N => {
  const a = q.x.mul(PI * 2);
  const b = q.y.sub(0.5).mul(PI);
  return vec3(cos(a).mul(cos(b)), sin(b), sin(a).mul(cos(b)));
};

export const uvOf = (d: N): N =>
  vec2(atan(d.z, d.x).div(PI * 2), asin(d.y.clamp(-1, 1)).div(PI).add(0.5));

/** Clear sky: deep overhead, violet towards the horizon, warm round the sun. */
export const clear = Fn(([d]: N[]) => {
  const h = max(d.y, 0).toVar();
  const s = max(dot(d, P.sunDir), 0).toVar();
  const base = mix(P.horizon, P.zenith, float(1).sub(exp(h.mul(-4.2))));
  const low = exp(h.mul(-5.5)); // warmth hugs the horizon
  return base.add(P.glow.mul(low.mul(s.pow(3).mul(0.55).add(0.05)).add(s.pow(24).mul(0.35))));
});

/** A few thousand stars, one at most to a small patch of sky, few of them bright. */
export const starlight = Fn(([d]: N[]) => {
  const ring = floor(asin(d.y.clamp(-1, 1)).mul(120));
  const across = float(760)
    .mul(cos(ring.div(120)))
    .floor()
    .max(1);
  const g = vec2(
    atan(d.z, d.x)
      .div(PI * 2)
      .add(0.5)
      .mul(across),
    asin(d.y.clamp(-1, 1)).mul(120),
  );
  const id = vec2(floor(g.x), ring.add(200));
  const h = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5453));
  const k = fract(h.mul(917.3));
  const o = fract(g).sub(vec2(k.mul(0.6).add(0.2), fract(h.mul(311.9)).mul(0.6).add(0.2)));
  return mix(vec3(0.62, 0.78, 1), vec3(1, 0.86, 0.7), fract(h.mul(57.7)))
    .mul(exp(dot(o, o).mul(-150)))
    .mul(smoothstep(0.72, 1, h).pow(3))
    .mul(1.2)
    .mul(smoothstep(0.03, 0.3, d.y));
});
