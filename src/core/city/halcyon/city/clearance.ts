import { Vector3 } from 'three/webgpu';
import type { Path } from '../camera/path';
import { makePose } from '../camera/path-types';
import type { Cap } from './plan';
/** A stop's view of its subject: nothing may rise into the wedge between the eye and the subject's lower edge. */
export interface Sight {
  eye: [number, number, number];
  to: [number, number];
  low: number;
  half: number;
}
export const SIGHTS: readonly Sight[] = [
  { eye: [-10, 352, 1180], to: [0, -1500], low: 600, half: 160 },
  { eye: [-10, 352, 1180], to: [62, 640], low: 214, half: 40 },
  { eye: [2, 251, 711], to: [66, 636], low: 214, half: 42 },
  { eye: [40, 330, -640], to: [150, -760], low: 205, half: 118 },
  { eye: [-308.4, 469.6, -250], to: [0, -1500], low: 622, half: 165 },
];
/** Metres kept free beside and below the camera, and the points where it flies. */
const BESIDE = 13;
const BELOW = 15;
export function sample(paths: readonly Path[], step = 5): Vector3[] {
  const out: Vector3[] = [];
  const p = makePose();
  for (const q of paths) {
    const n = Math.max(2, Math.ceil(q.length / step) * 2);
    for (let i = 0; i <= n; i++) {
      q.at((i / n) * q.duration, p);
      if (!out.length || out[out.length - 1]!.distanceTo(p.pos) > step * 0.6) {
        out.push(p.pos.clone());
      }
    }
  }
  return out;
}
/** Distances from a place to the camera's route: on the map, and through the air. */
export interface Gaps {
  flat(x: number, z: number): number;
  full(x: number, y: number, z: number): number;
  /** The point about 90 m before the camera is nearest: where a sign here is read from. */
  before(x: number, z: number): Vector3;
}
export const gaps = (route: readonly Vector3[]): Gaps => ({
  flat: (x, z) => {
    let m = 1e12;
    for (const p of route) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2);
    return Math.sqrt(m);
  },
  full: (x, y, z) => {
    let m = 1e12;
    for (const p of route) m = Math.min(m, (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2);
    return Math.sqrt(m);
  },
  before: (x, z) => {
    let m = 1e12;
    let k = 0;
    route.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < m) {
        m = d;
        k = i;
      }
    });
    return route[Math.max(0, k - 18)]!;
  },
});
export function clearance(route: readonly Vector3[]): Cap {
  return (x, z, r) => {
    let top = 1e9;
    const wide = (r + BESIDE) ** 2;
    for (const p of route) {
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < wide) top = Math.min(top, p.y - BELOW);
    }
    for (const s of SIGHTS) {
      const dx = s.to[0] - s.eye[0];
      const dz = s.to[1] - s.eye[2];
      const L = Math.hypot(dx, dz);
      const t = ((x - s.eye[0]) * dx + (z - s.eye[2]) * dz) / (L * L);
      const off = Math.abs((x - s.eye[0]) * dz - (z - s.eye[2]) * dx) / L;
      if (t > 0 && t < 1 && off < s.half * t + r + 3) {
        top = Math.min(top, s.eye[1] + (s.low - s.eye[1]) * Math.max(0, t - r / L) - 6);
      }
    }
    return top;
  };
}

/** Hand-placed buildings as upright cylinders or boxes, for the automatic check of the route. */
export const SOLIDS: readonly {
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  y0: number;
  y1: number;
  round?: boolean;
}[] = [
  { name: 'corner tower', x: 86, z: 76, w: 63, d: 63, y0: 0, y1: 350 },
  { name: 'dome tower', x: 82, z: 182, w: 55, d: 55, y0: 0, y1: 300 },
  { name: 'hotel', x: -77, z: 96, w: 54, d: 49, y0: 0, y1: 106 },
  { name: 'Ledger Tower', x: 97, z: 600, w: 92, d: 92, y0: 0, y1: 460, round: true },
  { name: 'Circuit Tree', x: 150, z: -760, w: 70, d: 70, y0: 0, y1: 425, round: true },
  { name: 'Ivory tower', x: -176, z: 505, w: 60, d: 60, y0: 0, y1: 500, round: true },
  { name: 'Herald tower', x: 0, z: -1500, w: 132, d: 132, y0: 0, y1: 1000, round: true },
  { name: 'deck block', x: 262, z: 86, w: 42, d: 36, y0: 0, y1: 94 },
  { name: 'deck gate', x: 260, z: 128, w: 36, d: 56, y0: 73, y1: 94 },
  { name: 'deck tower', x: 260, z: 166, w: 40, d: 29, y0: 0, y1: 98 },
  { name: 'black tower, below', x: -323.5, z: -231, w: 46, d: 46, y0: 0, y1: 466.8, round: true },
  { name: 'black tower, above', x: -323.5, z: -231, w: 44, d: 44, y0: 476, y1: 583, round: true },
  { name: 'black tower, behind the room', x: -329.5, z: -226.5, w: 26, d: 28, y0: 466, y1: 477 },
  { name: 'monorail', x: 0, z: 405, w: 32, d: 1790, y0: 0, y1: 36 },
  ...(
    [
      [-14, 64],
      [392, 212],
      [-298, 104],
      [-512, 42],
      [-725, 150],
    ] as const
  ).map(([z, y]) => ({ name: `bridge at ${z}`, x: 0, z, w: 156, d: 16, y0: y - 6, y1: y + 7 })),
];
