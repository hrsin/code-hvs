import { Color, Vector2, Vector3 } from 'three/webgpu';
import { T, type N } from './tsl';
import { MOODS, type Mood } from './moods';
const {
  vec3,
  vec4,
  float,
  exp,
  abs,
  max,
  mix,
  smoothstep,
  select,
  normalize,
  length,
  dot,
  cameraPosition,
  positionWorld,
  output,
  Fn,
} = T;
const D = MOODS.dusk;
/** Kept in the buffer all materials share per frame. Recorded city sectors refresh only that, so nothing here may live in an object's own buffer. */
const uniform = (v: unknown): N => T.uniform!(v).setGroup(T.renderGroup);
/** Shared by every shader in the city. The mood blender writes to these. */
export const U = {
  /** How much of the arrival's cloud deck there is, 0 to 1. */
  deck: uniform(0),
  /** Radius of the opening in it about the camera, in metres. */
  part: uniform(0),
  /** 1 at the moment the camera goes through the glass of the last room. */
  pass: uniform(0),
  time: uniform(0),
  before: uniform(0),
  haze: uniform(new Color(...D.haze)),
  hazeSun: uniform(new Color(...D.hazeSun)),
  hazeK: uniform(D.hazeDensity),
  mist: uniform(new Color(...D.mist)),
  mistK: uniform(D.mistDensity),
  sunDir: uniform(new Vector3(...D.sunDir).normalize()),
  sun: uniform(new Color(...D.sun)),
  street: uniform(new Color(...D.street)),
  lamps: uniform(D.lamps),
  lit: uniform(D.lit),
  wet: uniform(D.wet),
  shaft: uniform(D.shaft),
  cool: uniform(new Vector3(...D.cool)),
  herald: uniform(new Vector3(0, 810, -1500)),
  heraldGlow: uniform(0),
  stars: uniform(D.stars),
  rain: uniform(D.rain),
  /** The one lamp near the camera that counts: over the workshop deck, or in the room. */
  lampAt: uniform(new Vector3(0, -999, 0)),
  lampReach: uniform(10),
  lampGlow: uniform(new Color(0, 0, 0)),
  /** The landmark under the pointer: its middle, half its size, and its light. */
  hoverAt: uniform(new Vector3(0, -999, 0)),
  hoverHalf: uniform(new Vector3(1, 1, 1)),
  hoverGlow: uniform(new Color(0, 0, 0)),
  /** The neon sign that was struck last, by number, and when. */
  struck: uniform(new Vector2(-1, -99)),
  zenith: uniform(new Color(...D.zenith)),
  horizon: uniform(new Color(...D.horizon)),
  glow: uniform(new Color(...D.glow)),
  cloudLit: uniform(new Color(...D.cloudLit)),
  cloudShade: uniform(new Color(...D.cloudShade)),
  cover: uniform(D.cloudCover),
};
/** The Herald's colour, wherever its light lands. */
const CYAN = vec3(0.02, 0.62, 0.78);
const HAZE_H = 1300;
const MIST_H = 46;
/** Exact optical depth of exponential height fog along a ray. `x` is clamped away from zero, where the formula is 0/0. */
const depthOf = (y0: N, dy: N, d: N, k: N, H: number): N => {
  const x0 = dy.div(H);
  const x = select(abs(x0).lessThan(0.001), float(0.001), x0).clamp(-40, 40);
  return k
    .mul(exp(max(y0, -20).div(-H)))
    .mul(d)
    .mul(float(1).sub(exp(x.negate())).div(x));
};
/** Light the Herald throws into the air along a ray: the exact sum for a lamp whose light falls with the square of distance. The sky uses it too, or the horizon would show as a line. */
export const heraldAir = Fn(([r, d]: N[]) => {
  const to = U.herald.sub(cameraPosition).toVar();
  const along = dot(to, r).toVar();
  const off = max(length(to.sub(r.mul(along))), 60).toVar();
  return CYAN.mul(
    d
      .sub(along)
      .div(off)
      .atan()
      .add(along.div(off).atan())
      .div(off)
      .mul(U.hazeK)
      .mul(U.heraldGlow)
      .mul(exp(max(along, 0).mul(U.hazeK).mul(-0.6)))
      .mul(1.2e4),
  ).mul(smoothstep(200, 1500, length(to)).mul(0.86).add(0.14)); // eyes adjust: close by, the figure should shine, not the fog
});
/** How far a place lies inside The Works, the rain-worn quarter in the east: 0 to 1. Its air is cold and its surfaces are wet. */
export const inWorks = (p: N): N => smoothstep(150, 340, p.x).mul(smoothstep(-820, -560, p.z));
/** Street light as each quarter has it: cold in The Works, softer and whiter in Garden Heights, amber elsewhere. Swapped, not tinted: blue over amber only makes khaki. */
const quarter = (c: N, p: N): N => {
  const l = dot(c, vec3(0.3, 0.55, 0.15));
  return mix(
    mix(c, vec3(0.3, 0.6, 0.86).mul(l), inWorks(p).mul(0.86)),
    vec3(1.05, 0.95, 0.82).mul(l),
    smoothstep(-600, -860, p.z).mul(0.5),
  );
};
/** How wet a surface is here: the weather, and the standing damp of The Works. */
export const wetAt = (p: N): N => max(U.wet, inWorks(p).mul(U.lamps.mul(0.5).add(0.12)));
/** Light added by the air between the camera and `p` (rgb) and how much of the surface survives (a). */
export const airAt = Fn(([p]: N[]) => {
  const v = p.sub(cameraPosition).toVar();
  const d = max(length(v), 0.01).toVar();
  const r = v.div(d).toVar();
  // the map ends at 9 km: from 4 km on the haze closes faster than it should, so nothing is ever seen to end
  const th = depthOf(cameraPosition.y, v.y, d, U.hazeK, HAZE_H)
    .mul(smoothstep(3800, 8200, d).mul(4).add(1))
    .toVar();
  const drift = p.x
    .mul(0.011)
    .add(p.z.mul(0.017).sin().mul(1.7))
    .add(U.time.mul(0.03))
    .sin()
    .mul(p.z.mul(0.0083).sub(p.x.mul(0.004)).sin())
    .mul(0.45)
    .add(1);
  // seen from the pavement the same mist would be a wall, so it thins as the camera comes down into it
  const tm = depthOf(cameraPosition.y, v.y, d, U.mistK, MIST_H)
    .mul(drift)
    .mul(smoothstep(-10, 90, cameraPosition.y).mul(0.84).add(0.16))
    .toVar();
  const s = max(dot(r, U.sunDir), 0).toVar();
  const tint = s.pow(6).mul(0.75).add(s.mul(0.12));
  const haze = mix(U.haze, U.hazeSun, tint).toVar();
  // street mist must itself dissolve into haze, or the horizon shows orange holes
  // from high above there is no horizon to spoil: looking down, the streets keep their glow and tint the air over them
  const steep = smoothstep(0.1, 0.6, r.y.negate()).toVar();
  const mist = mix(
    quarter(U.mist, p),
    haze,
    smoothstep(200, 1500, d.mul(steep.mul(-0.66).add(1))),
  ).toVar();
  haze.addAssign(
    quarter(U.street, p)
      .mul(U.lamps)
      .mul(exp(max(p.y, 0).div(-170)))
      .mul(steep.mul(0.1)),
  );
  const k = exp(th.add(tm).negate()).toVar();
  return vec4(
    haze
      .mul(th)
      .add(mist.mul(tm))
      .div(max(th.add(tm), 1e-5))
      .mul(float(1).sub(k))
      .add(heraldAir(r, d)),
    k,
  );
});
/** Scene-wide fog. Every lit or solid material passes through this. */
export const fogNode = (): N => {
  const a = airAt(positionWorld).toVar();
  return vec4(output.rgb.mul(a.a).add(a.rgb), output.a);
};
/** Additive light must leave the normal, motion and colour buffers as they were. */
export const lightOnly = (m: { mrtNode: unknown; fog: boolean }): void => {
  m.fog = false;
  m.mrtNode = T.mrt!({ normal: vec4(0), velocity: vec4(0), albedo: vec4(0) });
};
/** For additive light (lamps, beams, halos): the air hides it, and adds nothing of its own. */
export const airFade = (): N => airAt(positionWorld).a;
/** Cyan light from the Herald on whatever faces it, soft because the source is 350 m tall. */
const heraldLight = (p: N, n: N): N => {
  const v = U.herald.sub(p);
  const q = dot(v, v);
  return CYAN.mul(dot(n, normalize(v)).mul(0.6).add(0.4).max(0))
    .mul(U.heraldGlow)
    .mul(float(9e4).div(q.add(4e4)));
};
/** Warm light climbing from the street, cool sky light fading with depth. The signature gradient of the city. */
export const streetLight = Fn(([p, n]: N[]) => {
  // lamps shine down on the road but only up at the walls, so what faces up is bright at ground level and dark above it
  const y = max(p.y, 0);
  const up = float(0.55).sub(n.y.mul(mix(-0.35, 0.45, smoothstep(1, 16, y))));
  // one warm hanging lamp, soft-edged, that ends well before the next wall
  const v = U.lampAt.sub(p);
  const d2 = dot(v, v);
  const R2 = U.lampReach.mul(U.lampReach);
  const hang = U.lampGlow
    .mul(smoothstep(R2, R2.mul(0.25), d2))
    .mul(dot(n, normalize(v)).mul(0.75).add(0.25).max(0))
    .div(d2.div(R2).mul(5).add(0.5));
  const q = abs(p.sub(U.hoverAt)).div(U.hoverHalf);
  const pointed = U.hoverGlow
    .mul(smoothstep(1.12, 0.96, max(q.x, max(q.y, q.z))))
    .mul(n.y.mul(0.3).add(0.7));
  return hang
    .add(pointed)
    .add(
      quarter(U.street, p)
        .mul(
          exp(y.div(-17))
            .mul(1.25)
            .add(exp(y.div(-48)).mul(0.13)),
        )
        .mul(up)
        .mul(U.lamps.mul(0.85).add(0.15)),
    )
    .add(heraldLight(p, n));
});
/** Light on the road itself: pools under the canyon's lamps, a bright band along the shopfronts, dimmer in the middle. */
export const roadPools = Fn(([p]: N[]) => {
  const a = abs(p.x);
  const along = p.z.add(414).div(22).fract().sub(0.5).abs().sub(0.5).mul(22).toVar();
  const lamp = exp(a.sub(38.5).div(7.5).pow(2).negate()).mul(
    exp(along.div(6.5).pow(2).negate()).mul(0.85).add(0.2),
  );
  const shops = exp(a.sub(51).div(5).pow(2).negate()).mul(0.75);
  const middle = exp(a.div(6).pow(2).negate()).mul(0.12);
  return mix(lamp.add(shops).add(middle).add(0.16), 0.62, smoothstep(56, 66, a));
});
/** How much of the sky a wall can still see at this height, for ambient light. */
export const skyOpen = Fn(([p, n]: N[]) =>
  mix(0.34, 1, smoothstep(0, 300, p.y)).mul(n.y.mul(0.22).add(0.78)),
);
export function applyMood(m: Mood): void {
  for (const [k, v] of [
    ['haze', m.haze],
    ['hazeSun', m.hazeSun],
    ['mist', m.mist],
    ['sun', m.sun],
    ['street', m.street],
    ['zenith', m.zenith],
    ['horizon', m.horizon],
    ['glow', m.glow],
    ['cloudLit', m.cloudLit],
    ['cloudShade', m.cloudShade],
  ] as const) {
    U[k].value.setRGB(...v);
  }
  U.sunDir.value.set(...m.sunDir).normalize();
  U.hazeK.value = m.hazeDensity;
  U.mistK.value = m.mistDensity;
  U.lamps.value = m.lamps;
  U.lit.value = m.lit;
  U.wet.value = m.wet;
  U.shaft.value = m.shaft;
  U.cool.value.set(...m.cool);
  U.cover.value = m.cloudCover;
  U.stars.value = m.stars;
  U.rain.value = m.rain;
  U.heraldGlow.value = m.herald[2];
}
export const skyVec = (p: N): N => normalize(p.sub(cameraPosition));
export const v3 = vec3;
