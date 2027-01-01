import { MeshStandardNodeMaterial } from 'three/webgpu';
import { U } from '../../engine/air';
import type { Kit } from '../kit';
import type { Rng } from '../../engine/rng';
import { plan, size, TOWER, turn } from './obsidian-plan';
import { lid, loft } from '../forms';
import { garden } from '../form-parts';
import { T } from '../../engine/tsl';

const {
  varying,
  attribute,
  positionGeometry,
  normalLocal,
  cameraPosition,
  Fn,
  positionPrevious,
  exp,
  fract,
  vec3,
  mix,
  smoothstep,
  float,
} = T;

export function light(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const run = varying(attribute('aRun', 'vec2'));
  const fat = positionGeometry.add(
    normalLocal.mul(
      cameraPosition.distance(positionGeometry).mul(0.00055).sub(0.06).clamp(0, 0.34),
    ),
  );
  m.positionNode = Fn(() => {
    const p = fat.toVar();
    positionPrevious.assign(p);
    return p;
  })();
  const bead = exp(
    fract(run.x.div(210).sub(U.time.mul(0.07)))
      .oneMinus()
      .mul(-15),
  );
  const ice = vec3(0.45, 0.86, 1);
  const warm = vec3(1, 0.62, 0.3);
  const c = mix(ice, warm, smoothstep(1.4, 1.6, run.y));
  const k = mix(1, 0.42, smoothstep(0.4, 0.6, run.y).mul(smoothstep(1.6, 1.4, run.y)));
  m.colorNode = vec3(0.12);
  m.roughnessNode = float(0.3);
  m.emissiveNode = c.mul(bead.mul(1.9).add(0.62)).mul(k).mul(U.lamps.mul(0.85).add(0.15)).mul(1.35);
  return m;
}

/** Plates above and below the open storey, a terrace inside the crown, and a dark plinth with trees. */
export function metal(k: Kit, rng: Rng): void {
  const { x: X, z: Z, floor: F, storey: S, half: h, roof } = TOWER;
  const ring = (half: number, e: number, y: number): [number, number][] =>
    Array.from({ length: 48 }, (_, i) => {
      const [x, z] = plan(-(i / 48) * Math.PI * 2, half, e);
      const t = turn(y);
      const c = Math.cos(t);
      const s = Math.sin(t);
      return [X + x * c - z * s, Z + x * s + z * c];
    });
  const flat = (half: number): [number, number][] =>
    Array.from({ length: 48 }, (_, i) => {
      const [x, z] = plan(-(i / 48) * Math.PI * 2, half, 16);
      return [X + x, Z + z];
    });
  for (const [y0, y1] of [
    [F - 1.15, F - 0.04],
    [F + S + 0.02, F + S + 1.15],
  ] as const) {
    const a = flat(h + 1.5);
    const b = flat(h + 0.7);
    loft(
      k,
      [
        { y: y0, pts: b },
        { y: y0 + 0.5, pts: a },
        { y: y1, pts: a },
      ],
      { surf: 'ironwork', drip: 0.3 },
    );
    lid(k, a, y1, 'ironwork');
    lid(k, b, y0, 'ironwork', false);
  }
  lid(k, ring(size(roof) - 0.6, 5.5, roof), roof - 0.4, 'timber');
  garden(k, X - 4, roof - 0.4, Z + 3, 6, 5, 0.6, 1, rng, 5);
  garden(k, X + 4, roof - 0.4, Z - 4, 5, 5, 0.6, 1, rng, 4);
  k.lathe(
    'ironwork',
    X,
    Z,
    [
      [3.8, roof - 0.4],
      [3.6, roof + 7],
      [3, roof + 7.6],
    ],
    28,
    {},
  );
  k.lathe(
    'darkSteel',
    X,
    Z,
    [
      [3.7, roof + 2],
      [3.66, roof + 5.6],
    ],
    28,
    { relief: 5 },
    true,
    'lamp',
  );
  for (const [half, y0, y1] of [
    [34, 0, 1.2],
    [31.5, 1.2, 2.4],
    [28, 2.4, 9.2],
  ] as const) {
    const p = Array.from({ length: 48 }, (_, i) => {
      const [x, z] = plan(-(i / 48) * Math.PI * 2, half, 5.5);
      return [X + x, Z + z] as [number, number];
    });
    loft(
      k,
      [
        { y: y0, pts: p },
        { y: y1, pts: p },
      ],
      { surf: y1 > 5 ? 'smoked' : 'mattBlackGlass' },
    );
    lid(k, p, y1, 'mattBlackGlass');
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.4;
    garden(k, X + Math.cos(a) * 32, 1.2, Z + Math.sin(a) * 32, 3, 3, 0.5, 1, rng, 1);
  }
}
