import { Vector4 } from 'three/webgpu';
import { SURF_NAMES, SURFACES } from '../city/surfaces';
import { hash2 } from './hash';
import { T, type N } from './tsl';
const { uniformArray, vec2, float, fract, floor, max, select, smoothstep } = T;
/** One of the five rows of numbers that the surface table gives the shader. */
export const table = (k: number) =>
  uniformArray(
    SURF_NAMES.map((n) => {
      const s = SURFACES[n];
      return k === 0
        ? new Vector4(...s.a, s.layer)
        : k === 1
          ? new Vector4(...s.b, s.size)
          : k === 2
            ? new Vector4(s.rough, s.metal, s.tone, s.bump)
            : k === 3
              ? new Vector4(s.joint[0], s.joint[1], s.streak, s.wear)
              : new Vector4(s.clean, s.tilt, 0, s.grain);
    }),
    'vec4',
  );

/** What the sheets of a wall know of themselves: the surface's two rows, the place on the wall and on the face, a metre's size in pixels. */
export interface Sheets {
  q: N;
  px: N;
  /** Joint sizes, then how clean, how far out of true, and how brushed. */
  joint: N;
  clad: N;
  /** Which panel, along and up, with the half step of every other row. */
  bx: N;
  row: N;
  /** This panel's own random number, and the grain of the metal here. */
  block: N;
  grain: N;
  /** Place on the face from 0 to 1, and its size in metres. */
  cell: N;
}
/** How the panels of a wall lean and bulge, sideways and upwards: it is what makes sheet metal and glass read as such. */
export function sheetBend({ q, px, joint, clad, bx, row, block, grain, cell }: Sheets): N {
  const jw = joint.x;
  const jh = joint.y;
  const clean = clad.x;
  const w = cell.z;
  const h = cell.w;
  return (
    vec2(block, hash2(vec2(floor(bx).add(7), row)).sub(0.5))
      .mul(2)
      .mul(clad.y)
      .mul(smoothstep(0.9, 0.2, px))
      // a sheet fixed at its edges is never quite flat: each panel has its own small run of light from side to side
      .add(
        vec2(
          fract(bx).sub(0.5),
          select(jh.greaterThan(0), fract(q.y.div(max(jh, 0.01))).sub(0.5), 0),
        )
          .mul(clean)
          .mul(select(jw.greaterThan(0), float(0.06), float(0)))
          .mul(smoothstep(0.7, 0.15, px)),
      )
      // narrow upright bars are rolled, not flat: light runs round them as round a fin, for no more triangles
      .add(
        vec2(cell.x.sub(0.5), 0)
          .mul(select(clad.w.greaterThan(0), float(1.1), float(0)))
          .mul(smoothstep(3.4, 1.6, w))
          .mul(smoothstep(1.5, 4, h.div(max(w, 0.1))))
          .mul(smoothstep(0.9, 0.2, px.div(max(w, 0.1)))),
      )
      // the same grain bends what the metal mirrors, sideways only
      .add(vec2(grain.sub(0.5).mul(clad.w), 0))
  );
}
