import { MeshStandardNodeMaterial } from 'three/webgpu';
import { U } from '../../engine/air';
import { Kit, type P3 } from '../kit';
import { RIBBON } from './billboard-plan';
import { tube } from '../form-parts';
import { T } from '../../engine/tsl';

const {
  varying,
  attribute,
  positionGeometry,
  normalLocal,
  cameraPosition,
  modelWorldMatrix,
  vec4,
  Fn,
  positionPrevious,
  sin,
  mix,
  vec3,
  smoothstep,
  float,
  abs,
  normalView,
} = T;

/** What holds it: arms from the tower's columns, two curved rails with lamps, and a walkway for whoever cleans the glass. */
export function frameMetal(k: Kit, n: number, at: (i: number) => number): void {
  const R = RIBBON.r;
  const half = at(n - 1) + RIBBON.panel / 2 + 0.8;
  const y0 = RIBBON.y - RIBBON.h / 2;
  const y1 = y0 + RIBBON.h;
  const on = (x: number, r: number, y: number): P3 => [Math.sin(x / R) * r, y, Math.cos(x / R) * r];
  const seg = 40;
  const L = (half * 2) / seg;
  for (let i = 0; i < seg; i++) {
    const x = -half + (i + 0.5) * L;
    const u = k.at(Math.sin(x / R) * R, 0, Math.cos(x / R) * R, x / R);
    for (const [y, h] of [
      [y0 - 1.5, 1.1],
      [y1 + 0.5, 1.1],
    ] as const) {
      k.box('blackSteel', 0, y, -0.5, L * 1.02, h, 1.1, { drip: 0.2 }, '');
      k.box('gold', 0, y + (y < RIBBON.y ? h : -0.14), 0.02, L * 1.02, 0.14, 0.5, {}, '');
    }
    k.box('galvanised', 0, y0 - 1.9, 1.3, L * 1.02, 0.14, 2.2, {}, '');
    k.box('darkSteel', 0, y0 - 1.72, 2.3, 0.07, 1.1, 0.07);
    if (i % 2) {
      k.box('darkSteel', 0, y0 - 0.36, 0.25, L * 0.7, 0.1, 0.16, { relief: 4 }, '', 'lamp');
    }
    u();
  }
  for (const y of [y0 - 0.65, y0 - 1.2]) {
    for (let i = 0; i < seg; i++) {
      tube(
        k,
        on(-half + i * L, R + 2.3, y),
        on(-half + (i + 1) * L, R + 2.3, y),
        0.045,
        'hazard',
        5,
      );
    }
  }
  for (let i = 0; i <= n; i++) {
    const x = i === 0 ? -half + 0.3 : i === n ? half - 0.3 : (at(i - 1) + at(i)) / 2;
    const u = k.at(Math.sin(x / R) * R, 0, Math.cos(x / R) * R, x / R);
    k.box('blackSteel', 0, y0 - 1.5, -0.65, 0.62, RIBBON.h + 3, 0.7, { drip: 0.3 }, '');
    u();
    for (const y of [y0 + 3, RIBBON.y, y1 - 3]) {
      tube(k, on(x, R - 0.8, y), on(x * 0.94, 36.5, y + 2.4), 0.42, 'blackSteel', 7);
      tube(k, on(x, R - 0.8, y + 6), on(x * 0.94, 36.5, y + 2.6), 0.26, 'darkSteel', 6);
    }
  }
}

/** Lit tube that keeps its colour, and swells with distance: thinner than a pixel it would break up into dashes. */
export function neonLines(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const v = varying(attribute('aHue', 'vec3'));
  const fat = positionGeometry.add(
    normalLocal.mul(
      cameraPosition
        .distance(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz)
        .mul(0.00062)
        .sub(0.11)
        .clamp(0, 0.24),
    ),
  );
  m.positionNode = Fn(() => {
    const p = fat.toVar();
    positionPrevious.assign(p);
    return p;
  })();
  const hum = sin(U.time.mul(47)).mul(0.02).add(0.97);
  m.colorNode = mix(vec3(0.8, 0.77, 0.7), v.mul(0.3), smoothstep(0.1, 0.6, U.lamps));
  m.roughnessNode = float(0.14);
  m.emissiveNode = v
    .mul(abs(normalView.z).mul(0.9).add(0.6))
    .mul(1.55)
    .mul(U.lamps.mul(0.72).add(0.28))
    .mul(hum);
  return m;
}
