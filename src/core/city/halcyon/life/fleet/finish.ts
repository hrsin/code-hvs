import { type Texture } from 'three/webgpu';
import { T, type N } from '../../engine/tsl';
import { skyOpen, streetLight, U } from '../../engine/air';
import type { GlowGrid } from '../../engine/glow';
import { PARTS, type Part, type Shape } from './parts';
const {
  vec2,
  vec3,
  float,
  int,
  abs,
  min,
  max,
  mix,
  sin,
  fract,
  step,
  smoothstep,
  select,
  texture,
  uniform,
  uniformArray,
  fwidth,
  positionWorld,
  sign,
} = T;

/** Where a vehicle's colours and coordinates come from: uniforms for a single one, instance attributes for traffic. */
export interface Source {
  p: N;
  n: N;
  world: N;
  paint: N;
  second: N;
  neon: N;
  /** The model, where a material has only one; or its marks as they come with the copies (coat.ts). */
  shape?: Shape;
  seams?: readonly N[];
  wear?: N;
  flash?: N;
  scans: Texture;
  glow: GlowGrid;
}
export interface Finish {
  colour: N;
  rough: N;
  metal: N;
  light: N;
  shade: N;
}

/**
 * One finish for every vehicle. Paint shows panel seams, each panel a slightly different tone, chips down to bare metal where
 * `wear` says so, and road film low on the flanks. Lamps and accent lights keep their colour instead of burning to white.
 */
export function finishes(s: Source): Record<Part, Finish> {
  const { p, scans } = s;
  const lines = s.seams
    ? null
    : uniformArray([...s.shape!.seams, ...Array(6).fill(99)].slice(0, 6), 'float');
  const wear = s.wear ?? uniform(s.shape!.wear);
  const px = max(fwidth(p.z), 0.002).toVar();
  let gap: N = float(9);
  let passed: N = float(0);
  for (let i = 0; i < 6; i++) {
    const z = lines ? lines.element(int(i)) : s.seams![i]!;
    gap = min(gap, abs(p.z.sub(z)));
    passed = passed.add(step(z, p.z));
  }
  const seam = smoothstep(px.add(0.011), 0.005, gap)
    .mul(smoothstep(0.06, 0.015, px))
    .toVar();
  const panel = fract(sin(passed.mul(47.3).add(step(p.y, 0.6).mul(3.1))).mul(4375.5)).sub(0.5);
  const at = vec2(p.z, p.y.add(p.x.mul(0.35)));
  const coarse = texture(scans, at.div(2.3)).depth(int(5)).r.toVar();
  const fineGrain = texture(scans, at.div(0.62)).depth(int(5)).r;
  const streak = texture(scans, vec2(p.z.div(5), p.y.add(p.x).div(0.55))).depth(int(1)).r;
  // chips start at seams and spread with wear; film gathers low down and trails backwards
  const chip = smoothstep(
    float(0.74).sub(wear.mul(0.2)),
    float(0.8).sub(wear.mul(0.2)),
    coarse.mul(0.6).add(fineGrain.mul(0.4)).add(seam.mul(0.07)),
  )
    .mul(wear.mul(1.1).min(1))
    .toVar();
  const film = smoothstep(0.55, 0.0, p.y)
    .mul(0.45)
    .add(smoothstep(0.45, 0.7, streak).mul(0.45))
    .mul(wear.mul(0.8).add(0.22))
    .clamp(0, 0.85)
    .toVar();
  const local = s.glow.at(positionWorld, s.world).add(streetLight(positionWorld, s.world));
  const shade = skyOpen(positionWorld, s.world).mul(0.4).add(0.6);
  const matter = (colour: N, rough: N | number, metal: N | number, light: N = vec3(0)): Finish => ({
    colour,
    rough: float(rough),
    metal: float(metal),
    light: light.add(colour.mul(0.6).mul(local)),
    shade,
  });
  const enamel = (c: N): Finish => {
    const base = mix(
      mix(c.mul(panel.mul(0.16).add(1)), vec3(0.3, 0.28, 0.26), chip),
      vec3(0.13, 0.11, 0.09),
      film.mul(0.7),
    ).mul(seam.mul(0.8).oneMinus());
    return matter(base, mix(mix(0.34, 0.46, chip), 0.8, film), mix(mix(0.4, 0.85, chip), 0, film));
  };
  const lamp = (c: N, k: N | number = 1): Finish => ({
    colour: c.mul(0.08),
    rough: float(0.2),
    metal: float(0),
    light: c.mul(k).mul(U.lamps.mul(0.88).add(0.12)),
    shade,
  });
  const police = (): N =>
    mix(vec3(1, 0.05, 0.04), vec3(0.06, 0.2, 1), step(0, sin(U.time.mul(8)).mul(sign(p.x))));
  const accent = s.flash ? mix(s.neon, police(), s.flash) : s.shape!.flash ? police() : s.neon;
  return {
    paint: enamel(s.paint),
    second: enamel(s.second),
    chrome: matter(vec3(0.72, 0.73, 0.75).mul(film.mul(-0.6).add(1)), film.mul(0.4).add(0.12), 1),
    glass: matter(vec3(0.012, 0.018, 0.024), 0.05, 0),
    dark: matter(
      mix(vec3(0.05, 0.053, 0.06), vec3(0.17, 0.1, 0.06), chip.mul(0.6)).mul(
        fineGrain.mul(0.8).add(0.6),
      ),
      0.52,
      0.6,
    ),
    inside: matter(
      mix(vec3(0.2, 0.09, 0.05), vec3(0.08, 0.07, 0.07), step(0.5, coarse)),
      0.75,
      0,
      vec3(0.012, 0.02, 0.022).mul(U.lamps),
    ),
    head: lamp(vec3(5, 3.6, 2.2)),
    tail: lamp(vec3(1.9, 0.03, 0.015)),
    jet: lamp(vec3(0.25, 1.05, 1.5)),
    neon: lamp(accent, 1.9),
    lit: lamp(
      vec3(1.5, 0.9, 0.42),
      fract(sin(p.z.mul(1.55).floor().add(step(1.6, p.y).mul(9)).mul(12.9)).mul(437.5))
        .mul(0.8)
        .add(0.35),
    ),
  };
}
/** Picks the finish of whichever part a vertex belongs to. */
export function byKind(f: Record<Part, Finish>, kind: N): Finish {
  const pick = (k: keyof Finish): N =>
    PARTS.reduce<N>(
      (rest, part, i) => (i === 0 ? rest : select(kind.equal(i), f[part][k], rest)),
      f.paint[k],
    );
  return {
    colour: pick('colour'),
    rough: pick('rough'),
    metal: pick('metal'),
    light: pick('light'),
    shade: pick('shade'),
  };
}
