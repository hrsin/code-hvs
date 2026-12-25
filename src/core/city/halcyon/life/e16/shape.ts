import { Geo } from './geo';
import { BLK, bolt, CF, ORG, superE } from './pieces';
import * as THREE from 'three/webgpu';
import { cockpit, hoops, monocoque, sidepods } from './bodywork';
import { wings } from './wings';
import { corners, accumulator, loom } from './running-gear';

/** Floor, diffuser and fences. */
function undertray(a: Geo): void {
  // ---- undertray and fences
  a.box(1.06, 0.008, 1.0, 0, 0.055, 0.25, CF);
  a.push(0, 0.055, 0.75, 0, -0.24);
  a.box(0.94, 0.007, 0.5, 0, 0, 0.25, CF);
  for (const x of [-0.44, -0.22, 0, 0.22, 0.44]) a.box(0.005, 0.11, 0.46, x, -0.05, 0.25, CF);
  a.pop();
  for (const x of [-1, 1]) {
    a.box(0.006, 0.05, 0.96, x * 0.53, 0.08, 0.25, CF);
    for (let i = 0; i < 3; i++) {
      a.box(0.005, 0.07, 0.24, x * (0.36 + i * 0.06), 0.09, -0.32, { ...CF, ry: x * 0.18 });
    }
  }
}

/** The car in two pieces: body and wings. */
export function buildE16(): THREE.BufferGeometry[] {
  const g = new Geo();
  const c = g;
  const a = g;
  const s = g;
  const e = g;
  const b = g;
  monocoque(c);
  cockpit(c);
  hoops(c);
  sidepods(c);
  undertray(a);
  corners(g, s);
  accumulator(b);
  loom(e);
  // ---- what the earlier model lacked
  for (const x of [-1, 1]) {
    c.push(x * 0.36, 0.66, -0.2, x * 0.16);
    c.loft(
      [
        { z: -0.035, p: superE(0.03, -0.018, 0.018, 2.4, 16) },
        { z: -0.01, p: superE(0.062, -0.032, 0.032, 2.8, 16) },
        { z: 0.02, p: superE(0.064, -0.034, 0.034, 3, 16) },
      ],
      ORG,
    );
    c.box(0.108, 0.05, 0.002, 0, 0, 0.0215, { color: 0xd8dde2, rough: 0.04, metal: 1 });
    c.pop();
    c.bar([x * 0.27, 0.59, -0.15], [x * 0.34, 0.655, -0.19], 0.006, CF, 6);
    for (let i = 0; i < 6; i++) {
      c.box(0.07, 0.003, 0.018, x * 0.17, 0.468 + i * 0.006, 0.86 - i * 0.022, BLK);
    }
    s.cyl(0.03, 0.036, 0.09, 14, x * 0.5, 0.27, -0.87, { ...CF, rx: Math.PI / 2 });
    e.tube(
      [
        [x * 0.28, 0.42, -0.62],
        [x * 0.24, 0.5, -0.36],
        [x * 0.29, 0.53, -0.1],
      ],
      0.0035,
      BLK,
      12,
      5,
    );
    for (let i = 0; i < 14; i++) {
      bolt(
        c,
        x * (0.115 + i * 0.0108),
        0.2 + i * 0.004,
        -1.18 + i * 0.075,
        { rz: Math.PI / 2 },
        0.0042,
      );
    }
    for (let i = 0; i < 7; i++) bolt(a, x * (0.08 + i * 0.07), 0.0615, -0.22, { rx: 0 }, 0.004);
  }
  c.torus(0.028, 0.006, 0, 0.19, -1.375, { color: 0xffc21a, rough: 0.4 }, 6, 18);
  c.box(0.05, 0.03, 0.02, 0, 0.36, 1.13, { color: 0xff2010, glow: 2.4 });
  c.box(0.11, 0.055, 0.15, 0.1, 0.33, 0.34, { color: 0x2b2e31, rough: 0.4, metal: 0.6, tex: 5 });
  for (const u of [-0.03, 0.03]) {
    c.cyl(0.011, 0.011, 0.03, 10, 0.1 + u, 0.345, 0.25, { ...BLK, rx: Math.PI / 2 });
  }
  const w = new Geo();
  wings(w);
  return [g.build(), w.build()];
}
