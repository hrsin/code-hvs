import { T, type N } from './tsl';
import { U } from './air';
import { hash2 } from './hash';
const {
  Fn,
  If,
  vec2,
  vec3,
  vec4,
  float,
  floor,
  fract,
  abs,
  exp,
  max,
  min,
  mix,
  dot,
  smoothstep,
  reflect,
  positionWorld,
} = T;
/** Storeys and windows of the towers in the mirror, in metres. */
const STOREY = 4.1;
const WINDOW = 3.3;

/**
 * The neighbours a shiny wall mirrors. The environment knows only the sky and one far skyline that never moves, so on its own it
 * makes every glass tower look like the same sheet of foil. Here the mirrored ray walks to two rows of made-up towers, one across
 * the street and one some blocks behind, whose roofs and lit floors slide past as the camera moves. No extra pass and no texture:
 * a handful of hashes, and only for walls smooth enough to show it.
 *
 * Gives the light that comes from those towers (rgb) and how much of the sky they hide (a).
 */
const opposite = Fn(([p, n, v, rough, px]: N[]) => {
  const light = vec3(0).toVar();
  const hides = float(0).toVar();
  // far off, a whole mirrored tower is a few pixels, and its edge would only crawl
  const gloss = smoothstep(0.34, 0.14, rough)
    .mul(smoothstep(1.3, 0.5, px))
    .toVar();
  If(gloss.greaterThan(0.01), () => {
    const r = reflect(v, n).toVar();
    const out = max(length2(r), 0.12).toVar();
    for (const [gap, block, low, high] of [
      [150, 62, 20, 210],
      [46, 34, 5, 120],
    ] as const) {
      const run = float(gap).div(out).toVar();
      const hit = p.add(r.mul(run)).toVar();
      const q = hit.xz.div(block).toVar();
      const id = floor(q).toVar();
      const top = hash2(id.add(gap))
        .mul(high - low)
        .add(low)
        .toVar();
      const soft = rough.mul(run).mul(0.9).add(1.2).toVar();
      // towers do not fill their blocks: sky shows between them
      const g = abs(fract(q).sub(0.5)).toVar();
      const side = smoothstep(0.46, 0.4, max(g.x, g.y));
      const there = smoothstep(soft, soft.negate(), hit.y.sub(top)).mul(side).toVar();
      // their own walls: haze colour, warmer towards the street, and lit floors where they are big enough to be seen
      const w = vec2(hit.x.add(hit.z).div(WINDOW), hit.y.div(STOREY)).toVar();
      const fine = smoothstep(
        1.1,
        0.25,
        px.mul(run.div(60).add(0.6)).add(rough.mul(run).mul(0.05)),
      );
      const pane = smoothstep(0.46, 0.36, abs(fract(w.x).sub(0.5))).mul(
        smoothstep(0.34, 0.24, abs(fract(w.y).sub(0.5))),
      );
      const lit = hash2(floor(w).add(id.mul(7)))
        .lessThan(U.lit.mul(0.85))
        .select(pane, float(0));
      const wall = U.haze
        .mul(1.3)
        .add(
          U.street
            .mul(U.lamps)
            .mul(exp(max(hit.y, 0).div(-46)))
            .mul(0.5),
        )
        .add(
          vec3(1, 0.62, 0.3)
            .mul(U.lamps)
            .mul(mix(U.lit.mul(0.16), lit.mul(1.4).mul(smoothstep(0.17, 0.09, rough)), fine)),
        );
      light.assign(mix(light, wall, there));
      hides.assign(mix(hides, 1, there));
    }
    hides.mulAssign(gloss);
    light.mulAssign(gloss);
  });
  return vec4(light, hides);
});
const length2 = (r: N): N => min(dot(r.xz, r.xz).sqrt(), 1);

export const neighbours = (alone: boolean | undefined, p: N, n: N, v: N, rough: N, px: N): N =>
  alone ? vec4(0) : opposite(p, n, v, rough, px);

/** How strongly a coated or bare metal face mirrors, by angle: its own tint straight on, everything at a glance. */
export const sheen = (tint: N, n: N, v: N): N =>
  mix(
    tint,
    vec3(1),
    float(1)
      .sub(max(dot(v.negate(), n), 0))
      .pow(5),
  );

/**
 * Leans a wall's mirror up a little, more the higher it stands. The environment was painted from the street, with a skyline about it
 * that hides the lower sky; towers stand above that skyline, and the tops of them should catch the clouds and the sunset.
 */
export const skyward = (n: N): N =>
  vec3(0, 1, 0).mul(
    smoothstep(0, 260, positionWorld.y)
      .mul(0.1)
      .add(0.07)
      .mul(float(1).sub(abs(n.y))),
  );
