import type { Vector3 } from 'three/webgpu';
import { floorAt } from './river-plan';
/**
 * Edges of the world for anything that flies freely. On the map it is a rectangle with round corners, about 150 m outside the last detailed block, because the detailed city is one;
 * below it ends just above the road, or above the river's water, and above over the clouds. `hx` and `hz` are half its width and length.
 */
export const WORLD = {
  x: 0,
  z: -1006,
  hx: 2100,
  hz: 2800,
  round: 620,
  low: 3.4,
  high: 1500,
} as const;
/** Metres past the rim: negative inside. */
export function past(x: number, z: number): number {
  const a = Math.abs(x - WORLD.x) - (WORLD.hx - WORLD.round);
  const b = Math.abs(z - WORLD.z) - (WORLD.hz - WORLD.round);
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - WORLD.round;
}
/** Puts a place back inside. True if it had left. */
export function withinWorld(p: Vector3): boolean {
  const over = past(p.x, p.z);
  const y = p.y;
  if (over > 0) {
    const e = 0.5;
    const nx = (past(p.x + e, p.z) - past(p.x - e, p.z)) / (2 * e);
    const nz = (past(p.x, p.z + e) - past(p.x, p.z - e)) / (2 * e);
    const l = Math.hypot(nx, nz) || 1;
    p.x -= (nx / l) * over;
    p.z -= (nz / l) * over;
  }
  p.y = Math.min(WORLD.high, Math.max(floorAt(p.x, p.z, WORLD.low), p.y));
  return over > 0 || y !== p.y;
}
/** The rim as a walk round it: place, and metres walked. */
export function rim(steps = 40, out = 0): { x: number; z: number; u: number }[] {
  const { x, z, hx, hz, round: r } = WORLD;
  const o: { x: number; z: number; u: number }[] = [];
  let u = 0;
  const add = (X: number, Z: number): void => {
    const l = o[o.length - 1];
    if (l) u += Math.hypot(X - l.x, Z - l.z);
    o.push({ x: X, z: Z, u });
  };
  for (const [sx, sz, a0] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ] as const) {
    for (let i = 0; i <= steps; i++) {
      const a = (a0 + i / steps) * (Math.PI / 2);
      add(x + sx * (hx - r) + Math.cos(a) * (r + out), z + sz * (hz - r) + Math.sin(a) * (r + out));
    }
  }
  add(o[0]!.x, o[0]!.z);
  return o;
}
/** The strip about the rim that gets streets of its own: metres inside and outside, and the size of its blocks. */
export const STRIP = { inside: -190, outside: 640, block: 124 } as const;
export const inStrip = (x: number, z: number): boolean => {
  const d = past(x, z);
  return d > STRIP.inside && d < STRIP.outside;
};
/** The middle of the block of that strip a place lies in. */
export const blockOf = (v: number): number => Math.round(v / STRIP.block) * STRIP.block;
