import { MeshStandardNodeMaterial } from 'three/webgpu';
import { RIVER } from '../city/corridors';
import { FIRST_LAMP, LAMPS } from '../city/river-plan';
import { airAt, U } from './air';
import { ripples } from './ripples';
import type { Sky } from './sky';
import { T, type N } from './tsl';
import { houses, streak, TEAL } from './water-mirror';
const {
  Fn,
  If,
  abs,
  atan,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  cos,
  dot,
  exp,
  float,
  floor,
  fwidth,
  length,
  max,
  min,
  mix,
  normalize,
  positionWorld,
  property,
  reflect,
  select,
  sign,
  sin,
  smoothstep,
  sqrt,
  texture,
  vec2,
  vec3,
} = T;

/** Metres a second the water moves, and metres from the middle of the ring to its middle line. */
const CURRENT = 1.5;
const MID = (RIVER.inner + RIVER.outer) / 2;
const LAMP = vec3(1, 0.6, 0.27);

/**
 * The river's water. Nothing is drawn twice for its reflections: the mirrored ray is followed to what is known to stand
 * there, the painted sky, rows of lit fronts behind the quays, the Herald's tower, and the quays' own lamps, whose light is
 * drawn out into streaks as by real ripples. `plain` mirrors the sky alone, for who sees the river only from far above. Must not be recorded in a bundle: the sky's fade is its own.
 */
export function waterMaterial(sky: Sky, plain = false): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const map = ripples();
  const tile = (p: N): N => texture(map, p).xyz.sub(0.502).mul(2);
  const P = { n: property('vec3'), light: property('vec3') } as Record<string, N>;

  /** How the surface leans at a place, and how high it stands: one sheet drifts with the current, one with the wind across it. */
  const lean = (q: N, along: N): N => {
    const a = U.time.mul(CURRENT / MID);
    const [c, s] = [cos(a), sin(a)];
    // about the tower the whole pattern turns as one, so nothing is ever stretched
    const round = tile(
      vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c))).div(17),
    ).toVar();
    const turned = vec3(
      round.x.mul(c).add(round.y.mul(s)),
      round.y.mul(c).sub(round.x.mul(s)),
      round.z,
    );
    const straight = tile(vec2(q.x.add(U.time.mul(CURRENT)), q.y).div(17));
    const wind = tile(
      vec2(q.y.mul(0.83).add(q.x.mul(0.55)), q.x.mul(0.83).sub(q.y.mul(0.55)))
        .div(6.3)
        .add(U.time.mul(vec2(0.07, 0.045))),
    );
    return mix(turned, straight, along).add(
      vec3(
        wind.x.mul(0.55).sub(wind.y.mul(0.83)),
        wind.x.mul(0.83).add(wind.y.mul(0.55)),
        wind.z,
      ).mul(0.55),
    );
  };

  m.colorNode = Fn(() => {
    const p = positionWorld.toVar();
    const q = p.xz.sub(vec2(RIVER.x, RIVER.z)).toVar();
    const v = normalize(p.sub(cameraPosition)).toVar();
    const px = max(fwidth(q.x), fwidth(q.y)).toVar();
    const rad = length(q).toVar();
    const along = smoothstep(108, 136, q.x.negate()).toVar();
    // wind lies on some stretches and not on others
    const calm = texture(map, q.div(190))
      .z.mul(0.5)
      .add(texture(map, q.div(67)).z.mul(0.5))
      .toVar();
    const w = lean(q, along)
      .mul(smoothstep(0.3, 0.72, calm).mul(0.085).add(0.03))
      .toVar();
    const n = normalize(vec3(w.x.negate(), 1, w.y.negate())).toVar();
    P.n.assign(n);
    const ray = reflect(v, n).toVar();
    ray.y.assign(max(abs(ray.y), 0.015));
    ray.assign(normalize(ray));

    // the sky, sinking into the same haze as the real one
    const s = max(dot(ray, U.sunDir), 0);
    const haze = mix(U.haze, U.hazeSun, s.pow(6).mul(0.75).add(s.mul(0.12))).toVar();
    const seen = mix(haze, sky.mirror(ray), smoothstep(0, 0.22, ray.y)).toVar();

    if (!plain) seen.assign(houses(q, rad, ray, along, seen, haze, px));

    const facing = max(dot(v.negate(), n), 0).toVar();
    const fresnel = float(1).sub(facing).pow(5).mul(0.9).add(0.045).toVar();

    // streaks of the lamps: on the canal those of the bank the ray meets, on the ring those of the quay and of the island
    const lit = vec3(0).toVar();
    const spread = smoothstep(0.02, 1.2, px).mul(0.05).add(0.05).add(calm.mul(0.03)).toVar();
    const still = vec3(w.x.mul(-0.85), 1, w.y.mul(-0.85));
    const flatRay = reflect(v, vec3(0, 1, 0)).toVar();
    const lamp = (x: N, z: N, share: N): void => {
      const at = vec3(x.add(RIVER.x), LAMPS.y, z.add(RIVER.z));
      lit.addAssign(LAMP.mul(share).mul(streak(p, v, still, at, spread)));
    };
    const row = RIVER.half + LAMPS.back;
    const streaks = (): void => {
      If(U.lamps.greaterThan(0.02), () => {
        If(along.greaterThan(0.01), () => {
          const side = select(flatRay.z.greaterThan(0), float(row), float(-row));
          const way = select(abs(flatRay.z).lessThan(0.02), sign(side).mul(0.02), flatRay.z);
          const far = side.sub(q.y).div(way);
          const k = q.x.add(flatRay.x.mul(far)).sub(FIRST_LAMP).div(-LAMPS.gap);
          const i = floor(max(k, 0)).toVar();
          for (const j of [0, 1]) lamp(i.add(j).mul(-LAMPS.gap).add(FIRST_LAMP), side, along);
        });
        If(along.lessThan(0.99), () => {
          const fb = dot(q, flatRay.xz).toVar();
          const fa = max(dot(flatRay.xz, flatRay.xz), 1e-4).toVar();
          for (const [L, out] of [
            [LAMPS.outer, 1],
            [LAMPS.inner, -1],
          ] as const) {
            const root = sqrt(max(fb.mul(fb).sub(fa.mul(rad.mul(rad).sub(L.r * L.r))), 0));
            const far = max(fb.negate().add(root.mul(out)).div(fa), 0);
            const hit = q.add(flatRay.xz.mul(far));
            const turns = atan(hit.x, hit.y).div(Math.PI * 2);
            const k = floor(turns.mul(L.n).sub(0.5)).toVar();
            for (const j of [0, 1]) {
              const g = k
                .add(j + 0.5)
                .div(L.n)
                .mul(Math.PI * 2);
              lamp(sin(g).mul(L.r), cos(g).mul(L.r), along.oneMinus());
            }
          }
        });
      });
    };
    if (!plain) streaks();
    const glow = TEAL.mul(streak(p, v, still, U.herald, float(0.16)))
      .mul(U.heraldGlow)
      .mul(9e4);

    // the water's own colour: what light it takes in near the surface, and lamps set in the walls below it, which draw the river in teal for whoever looks down
    const shore = mix(
      min(rad.sub(RIVER.inner), float(RIVER.outer).sub(rad)),
      float(RIVER.half).sub(abs(q.y)),
      along,
    );
    const edge = exp(max(shore, 0).div(-4.5)).toVar();
    const deep = mix(vec3(0.007, 0.062, 0.08), vec3(0.008, 0.035, 0.05), U.lamps.clamp(0, 1));
    const own = deep
      .mul(mix(U.horizon, U.zenith, 0.5).mul(1.6))
      .add(
        vec3(0.006, 0.3, 0.33)
          .mul(edge.mul(0.5).add(0.13))
          .mul(calm.mul(0.5).add(1))
          .mul(U.lamps)
          // through the lit mist of the streets it would go grey for whoever is far off or high up, so it gains what the air takes
          .div(airAt(p).a.pow(1.6).max(0.14)),
      )
      .mul(fresnel.oneMinus());
    P.light.assign(
      seen
        .mul(fresnel)
        .add(own)
        .add(lit.mul(U.lamps).mul(210))
        .add(glow)
        .mul(smoothstep(-0.2, 1.6, shore).mul(0.6).add(0.4))
        .clamp(0, 14),
    );
    return deep.mul(0.42);
  })();
  m.roughnessNode = clamp(
    float(0.13).add(smoothstep(0.05, 2, fwidth(positionWorld.x)).mul(0.14)),
    0,
    1,
  );
  m.metalnessNode = float(0);
  m.emissiveNode = P.light;
  // the surroundings that every other shiny thing mirrors have a skyline of their own in them: here the real one is used instead
  m.aoNode = float(0);
  m.normalNode = cameraViewMatrix.transformDirection(P.n);
  m.addEventListener('dispose', () => map.dispose());
  return m;
}
