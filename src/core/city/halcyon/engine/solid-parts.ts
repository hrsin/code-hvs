import type { DataArrayTexture, Texture } from 'three/webgpu';
import type { GlowGrid } from './glow';
import { T, type N } from './tsl';
const { vec3, float, fract, max, abs, exp, smoothstep, select, cross, normalize, property } = T;
/** Shader variables that carry one evaluation into the other slots of a material. */
export const slots = () =>
  ({
    nn: property('vec3'),
    rough: property('float'),
    metal: property('float'),
    extra: property('vec3'),
    ao: property('float'),
  }) as Record<string, N>;
export interface Shared {
  scans: Texture;
  reliefs: DataArrayTexture;
  glow: GlowGrid;
  /** A phone's walls mirror the sky alone, without the made-up towers opposite. */
  alone?: boolean;
}
/** Direction to the right along a wall, matching how the kit lays out its metre coordinates. */
export const tangentOf = (n: N): N =>
  select(abs(n.y).greaterThan(0.92), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), n)));
/** Warm lamps standing on a ledge every `L` metres throw scalloped pools up the wall behind them. */
export const uplight = (u: N, b: N, L: N): N => {
  const x = fract(u.div(max(L, 0.1)).add(0.5))
    .sub(0.5)
    .mul(L);
  const w = b.mul(0.3).add(0.4);
  return select(
    L.greaterThan(0.05),
    exp(x.div(w).mul(x.div(w)).negate())
      .mul(0.85)
      .add(0.15)
      .mul(exp(b.div(-5.5)))
      .mul(smoothstep(-0.2, 0.9, b))
      .mul(smoothstep(24, 9, b)),
    float(0),
  );
};
export const WARM = vec3(1, 0.62, 0.31);
