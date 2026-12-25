import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, mirror, tube, type Sec } from './loft';
/** Part codes used by the shared traffic paint: paint, roof, chrome, glass, headlamp, tail lamp, repulsor, interior. */
export type PartName = 'paint' | 'roof' | 'chrome' | 'glass' | 'head' | 'tail' | 'jet' | 'inside';
export const PART: Record<PartName, number> = {
  paint: 0,
  roof: 1,
  chrome: 2,
  glass: 3,
  head: 4,
  tail: 5,
  jet: 6,
  inside: 7,
};
const sphere = (r: number, x: number, y: number, z: number, n: number, sx = 1, sy = 1, sz = 1) => {
  const g = new THREE.SphereGeometry(r, n, Math.max(4, n >> 1));
  g.deleteAttribute('uv');
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
};
const ring = (R: number, r: number, x: number, y: number, z: number, n: number) => {
  const g = new THREE.TorusGeometry(R, r, Math.max(5, n >> 2), n);
  g.deleteAttribute('uv');
  g.translate(x, y, z);
  return g;
};
/** A finned sky cruiser. Faces -z, about seven metres long. `q` scales mesh density. */
export function carParts(q: number, open = false): Record<PartName, THREE.BufferGeometry> {
  const hi = q >= 1;
  const A = Math.max(1, Math.round(8 * q));
  const R = Math.max(8, Math.round(56 * q));
  const n = Math.max(6, Math.round(28 * q));
  const P = {} as Record<PartName, THREE.BufferGeometry[]>;
  for (const k in PART) P[k as PartName] = [];
  const both = (k: PartName, g: THREE.BufferGeometry) => {
    P[k].push(g, mirror(g));
  };
  // low, wide hull with a long hood and a tapering deck
  P.paint.push(
    loft(
      [
        { z: -3.02, y: 0.36, w: 0.55, t: 0.1, b: 0.1, n: 2.6 },
        { z: -2.88, y: 0.38, w: 0.86, t: 0.25, b: 0.2, n: 3 },
        { z: -2.2, y: 0.42, w: 1.02, t: 0.38, b: 0.32, n: 3 },
        { z: -1.1, y: 0.44, w: 1.1, t: 0.45, b: 0.38, n: 3.2 },
        { z: 0.3, y: 0.44, w: 1.12, t: 0.44, b: 0.4, n: 3.4 },
        { z: 1.5, y: 0.45, w: 1.1, t: 0.4, b: 0.36, n: 3.2 },
        { z: 2.4, y: 0.46, w: 1.02, t: 0.27, b: 0.28, n: 2.9 },
        { z: 2.86, y: 0.45, w: 0.86, t: 0.14, b: 0.18, n: 2.6 },
        { z: 2.98, y: 0.44, w: 0.5, t: 0.05, b: 0.07, n: 2.4 },
      ],
      A,
      R,
    ),
  );
  // front wings swell over the lamps, dip at the door, then rise into rocket hips
  const pod: Sec[] = [
    { z: -3.2, x: 0.86, y: 0.55, w: 0.2, t: 0.2, b: 0.2 },
    { z: -3.0, x: 0.88, y: 0.55, w: 0.27, t: 0.27, b: 0.27 },
    { z: -2.3, x: 0.95, y: 0.53, w: 0.33, t: 0.35, b: 0.4, n: 2.2 },
    { z: -1.2, x: 1.0, y: 0.48, w: 0.32, t: 0.34, b: 0.44, n: 2.3 },
    { z: 0.0, x: 1.0, y: 0.42, w: 0.3, t: 0.3, b: 0.4, n: 2.4 },
    { z: 1.0, x: 1.04, y: 0.48, w: 0.36, t: 0.4, b: 0.42, n: 2.3 },
    { z: 2.0, x: 1.08, y: 0.54, w: 0.4, t: 0.42, b: 0.42, n: 2.1 },
    { z: 2.9, x: 1.1, y: 0.56, w: 0.32, t: 0.33, b: 0.32 },
    { z: 3.3, x: 1.1, y: 0.56, w: 0.23, t: 0.24, b: 0.23 },
  ];
  both('paint', loft(pod, A, Math.max(8, R >> 1)));
  both(
    'paint',
    loft(
      [
        { z: 0.7, x: 1.1, y: 0.8, w: 0.05, t: 0.03, b: 0.12 },
        { z: 1.4, x: 1.13, y: 0.86, w: 0.075, t: 0.13, b: 0.2 },
        { z: 2.1, x: 1.18, y: 0.86, w: 0.07, t: 0.3, b: 0.25 },
        { z: 2.75, x: 1.25, y: 0.86, w: 0.055, t: 0.54, b: 0.25 },
        { z: 3.2, x: 1.3, y: 0.92, w: 0.035, t: 0.66, b: 0.2 },
        { z: 3.4, x: 1.32, y: 1.18, w: 0.015, t: 0.44, b: 0.04 },
      ],
      A,
      Math.max(6, R >> 2),
    ),
  );
  // cream flash along the flank
  if (hi) {
    both(
      'roof',
      loft(
        [
          { z: -2.2, x: 0.96, y: 0.5, w: 0.33, t: 0.012, b: 0.012, n: 2.2 },
          { z: -1.2, x: 1.012, y: 0.47, w: 0.32, t: 0.06, b: 0.06, n: 2.3 },
          { z: 0, x: 1.012, y: 0.44, w: 0.3, t: 0.11, b: 0.11, n: 2.4 },
          { z: 1.0, x: 1.052, y: 0.49, w: 0.36, t: 0.15, b: 0.15, n: 2.3 },
          { z: 2.0, x: 1.092, y: 0.55, w: 0.4, t: 0.12, b: 0.12, n: 2.1 },
          { z: 2.7, x: 1.112, y: 0.57, w: 0.35, t: 0.02, b: 0.02 },
        ],
        A,
        16,
        -70,
        70,
      ),
    );
  }
  const can: Sec[] = [
    { z: -1.35, y: 0.84, w: 0.55, t: 0.03, b: 0.03, n: 2.3 },
    { z: -0.85, y: 0.84, w: 0.76, t: 0.4, b: 0.03, n: 2.4 },
    { z: -0.2, y: 0.84, w: 0.84, t: 0.62, b: 0.03, n: 2.5 },
    { z: 0.55, y: 0.84, w: 0.83, t: 0.62, b: 0.03, n: 2.5 },
    { z: 1.3, y: 0.82, w: 0.74, t: 0.4, b: 0.03, n: 2.4 },
    { z: 1.85, y: 0.76, w: 0.5, t: 0.04, b: 0.03, n: 2.3 },
  ];
  P.glass.push(loft(can, A, R));
  if (!open) {
    P.roof.push(
      loft(
        [
          { z: -0.6, y: 0.85, w: 0.82, t: 0.53, b: 0.02, n: 2.5 },
          { z: -0.1, y: 0.85, w: 0.87, t: 0.65, b: 0.03, n: 2.6 },
          { z: 0.5, y: 0.85, w: 0.86, t: 0.65, b: 0.03, n: 2.6 },
          { z: 1.05, y: 0.85, w: 0.81, t: 0.535, b: 0.03, n: 2.5 },
        ],
        A,
        Math.max(6, R >> 1),
        38,
        142,
      ),
    );
  }
  both('head', sphere(0.165, 0.86, 0.55, -3.16, n, 1, 1, 0.5));
  both('chrome', ring(0.205, 0.045, 0.86, 0.55, -3.17, n));
  both('chrome', ring(0.235, 0.045, 1.1, 0.56, 3.3, n));
  both('chrome', ring(0.14, 0.022, 1.1, 0.56, 3.38, n));
  {
    both('tail', sphere(0.115, 1.1, 0.56, 3.36, n, 1, 1, 1.9));
    const d = new THREE.CylinderGeometry(0.22, 0.22, 0.03, n);
    d.deleteAttribute('uv');
    d.rotateX(Math.PI / 2);
    d.translate(1.1, 0.56, 3.29);
    both('inside', d);
  }
  for (const z of [-2, 2]) {
    const g = new THREE.CylinderGeometry(0.34, 0.24, 0.07, n);
    g.deleteAttribute('uv');
    g.translate(0.58, 0.04, z);
    both('jet', g);
  }
  if (hi) {
    // grille mouth, bumpers, spears, canopy trim
    P.chrome.push(
      tube(
        [
          [-0.62, 0.42, -2.98],
          [-0.35, 0.53, -3.08],
          [0, 0.56, -3.11],
          [0.35, 0.53, -3.08],
          [0.62, 0.42, -2.98],
          [0.4, 0.28, -3.06],
          [0, 0.25, -3.1],
          [-0.4, 0.28, -3.06],
        ],
        0.03,
        90,
        true,
      ),
    );
    P.inside.push(sphere(0.5, 0, 0.4, -3.0, 28, 1.1, 0.26, 0.12));
    for (let i = -9; i <= 9; i++) {
      const x = i * 0.056;
      const k = 1 - (x / 0.62) ** 2;
      const g = new THREE.CapsuleGeometry(0.0095, 0.24 * Math.sqrt(k), 3, 6);
      g.deleteAttribute('uv');
      g.translate(x, 0.4, -3.05 - 0.05 * k);
      P.chrome.push(g);
    }
    P.chrome.push(
      tube(
        [
          [-1.02, 0.24, -2.72],
          [-0.7, 0.17, -3.1],
          [0, 0.13, -3.24],
          [0.7, 0.17, -3.1],
          [1.02, 0.24, -2.72],
        ],
        0.058,
        50,
      ),
      tube(
        [
          [-0.86, 0.3, 2.86],
          [-0.45, 0.27, 3.08],
          [0, 0.26, 3.14],
          [0.45, 0.27, 3.08],
          [0.86, 0.3, 2.86],
        ],
        0.05,
        40,
      ),
    );
    both('chrome', sphere(0.085, 0.42, 0.18, -3.2, 14, 1, 1, 1.7));
    both(
      'chrome',
      tube(
        [
          [1.275, 0.51, -2.25],
          [1.335, 0.54, -1.2],
          [1.305, 0.56, 0],
          [1.4, 0.66, 1.0],
          [1.475, 0.69, 2.0],
          [1.445, 0.6, 2.75],
        ],
        0.017,
        70,
      ),
    );
    both(
      'chrome',
      tube(
        [
          [1.275, 0.49, -2.25],
          [1.34, 0.4, -1.2],
          [1.31, 0.32, 0],
          [1.405, 0.33, 1.0],
          [1.485, 0.42, 2.0],
          [1.455, 0.55, 2.75],
        ],
        0.017,
        70,
      ),
    );
    both(
      'chrome',
      tube(
        [
          [1.1, 0.85, 0.75],
          [1.13, 1.0, 1.4],
          [1.18, 1.17, 2.1],
          [1.25, 1.41, 2.75],
          [1.31, 1.61, 3.3],
        ],
        0.015,
        40,
      ),
    );
    P.chrome.push(
      tube(
        [
          [0, 0.66, -2.8],
          [0, 0.805, -2.2],
          [0, 0.862, -1.7],
          [0, 0.885, -1.32],
        ],
        0.014,
        30,
      ),
    );
    const rim: [number, number, number][] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const s = Math.sin(a);
      const c = Math.cos(a);
      rim.push([
        Math.sign(c) * Math.abs(c) ** 0.85 * 0.86 * (1 - 0.14 * Math.max(0, s)),
        0.862 - 0.05 * Math.max(0, s) ** 3,
        0.25 + s * 1.6,
      ]);
    }
    P.chrome.push(tube(rim, 0.022, 140, true));
    for (const [z, w, t] of [
      [-0.6, 0.82, 0.53],
      [1.05, 0.81, 0.535],
    ] as const) {
      const p: [number, number, number][] = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI;
        const c = Math.cos(a);
        const q = Math.sin(a);
        p.push([Math.sign(c) * Math.abs(c) ** 0.8 * w, 0.85 + q ** 0.8 * t, z]);
      }
      P.chrome.push(tube(p, 0.019, 60));
    }
    // cabin: bench, dash, wheel and two riders in hats
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
      g.deleteAttribute('uv');
      g.translate(x, y, z);
      return g;
    };
    P.inside.push(
      box(1.3, 0.3, 0.16, 0, 0.86, 0.66),
      box(1.3, 0.12, 0.5, 0, 0.86, 0.4),
      box(1.3, 0.14, 0.2, 0, 0.9, -0.75),
      ring(0.16, 0.016, -0.34, 1.02, -0.55, 20),
    );
    for (const [x, hat] of [
      [-0.34, 1],
      [0.34, 0],
    ] as const) {
      P.inside.push(
        sphere(0.2, x, 1.03, 0.42, 14, 1.15, 0.8, 0.7),
        sphere(0.095, x, 1.27, 0.38, 14, 0.9, 1.15, 1),
      );
      if (hat) {
        const b = new THREE.CylinderGeometry(0.17, 0.17, 0.015, 20);
        const c = new THREE.CylinderGeometry(0.085, 0.1, 0.1, 16);
        for (const g of [b, c]) {
          g.deleteAttribute('uv');
          g.translate(x, g === b ? 1.335 : 1.385, 0.38);
          P.inside.push(g);
        }
      } else P.inside.push(sphere(0.12, x, 1.28, 0.42, 14, 1, 1.05, 1));
    }
  }
  const o = {} as Record<PartName, THREE.BufferGeometry>;
  for (const k in P) {
    if (P[k as PartName].length) o[k as PartName] = mergeGeometries(P[k as PartName]);
  }
  return o;
}
