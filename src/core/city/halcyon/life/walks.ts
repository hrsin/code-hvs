import type { Rng } from '../engine/rng';

/** Something that stands on a pavement: where, and how far out it reaches at the height of a body. */
export interface Post {
  x: number;
  z: number;
  r: number;
}
/**
 * A closed way round a line: up one side, a half turn, back down the other. Everybody on it keeps one pace, so nobody meets, overtakes or
 * vanishes, and whatever stands along the line is walked round. Ways of different `r` about the same line lie inside one another and never touch.
 */
export interface Loop {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  /** Half the distance between the way out and the way back. */
  r: number;
  count: number;
}
export interface Stander {
  x: number;
  z: number;
  y: number;
  face: number;
  overalls?: boolean;
}
/** People who are shown and hidden together; `reach` is how far off they can still be made out. */
export interface Crowd {
  loops: Loop[];
  standing: Stander[];
  reach: number;
}

/** Least room along the way for one walker, stride and all, and the farthest anyone strays to either side of it. */
export const ROOM = 2.4;
export const STRAY = 0.1;
/** Metres kept between a standing body and a post, a way people walk, and a stranger. */
const POST = 0.38;
const WAY = 0.68;
const STRANGER = 0.95;

export const lengthOf = (l: Loop): number =>
  2 * Math.hypot(l.x1 - l.x0, l.z1 - l.z0) + 2 * Math.PI * l.r;
/** How many walkers a way really carries. */
export const fits = (l: Loop): number => Math.min(l.count, Math.floor(lengthOf(l) / ROOM));

/** Where somebody `s` metres along a way is. The vertex shader (people.ts) works out the same; the checks use this one. */
export function along(l: Loop, s: number, stray = 0): { x: number; z: number } {
  const L = Math.max(0.01, Math.hypot(l.x1 - l.x0, l.z1 - l.z0));
  const half = L + Math.PI * l.r;
  const all = half * 2;
  const r = l.r + stray;
  let q = ((s % all) + all) % all;
  const back = q >= half;
  const e = back ? -1 : 1;
  if (back) q -= half;
  const dx = ((l.x1 - l.x0) / L) * e;
  const dz = ((l.z1 - l.z0) / L) * e;
  const x = back ? l.x1 : l.x0;
  const z = back ? l.z1 : l.z0;
  const a = Math.max(0, q - L) / l.r;
  const m = Math.min(q, L) + r * Math.sin(a);
  const n = r * Math.cos(a);
  return { x: x + dx * m - dz * n, z: z + dz * m + dx * n };
}

/** Several ways about one line, one inside the other. */
export const nest = (
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  ways: readonly (readonly [r: number, count: number])[],
): Loop[] => ways.map(([r, count]) => ({ x0, z0, x1, z1, y, r, count }));

/** Distance from a place to the middle of a way. */
export function off(l: Loop, x: number, z: number): number {
  const dx = l.x1 - l.x0;
  const dz = l.z1 - l.z0;
  const t = Math.max(
    0,
    Math.min(1, ((x - l.x0) * dx + (z - l.z0) * dz) / Math.max(1e-6, dx * dx + dz * dz)),
  );
  return Math.abs(Math.hypot(x - l.x0 - dx * t, z - l.z0 - dz * t) - l.r);
}

/**
 * People who stand about in a rectangle: some alone, most in twos and threes turned to one another. They keep clear of the posts, of the
 * ways and of strangers; where there is no room, nobody stands.
 */
export function mingle(
  rng: Rng,
  count: number,
  [x0, z0, x1, z1]: readonly [number, number, number, number],
  y: number,
  posts: readonly Post[],
  ways: readonly Loop[],
  face?: number,
): Stander[] {
  const out: Stander[] = [];
  const near = posts.filter((p) => p.x > x0 - 4 && p.x < x1 + 4 && p.z > z0 - 4 && p.z < z1 + 4);
  const free = (x: number, z: number): boolean =>
    near.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + POST) &&
    ways.every((l) => off(l, x, z) > WAY) &&
    out.every((o) => Math.hypot(o.x - x, o.z - z) > STRANGER);
  for (let tries = 0; tries < count * 8 && out.length < count; tries++) {
    const x = rng.range(x0, x1);
    const z = rng.range(z0, z1);
    const n = Math.min(count - out.length, rng.int(1, 3));
    const a = rng.next() * Math.PI * 2;
    const r = n === 3 ? 0.52 : 0.42;
    const own =
      n === 1
        ? [{ x, z, y, face: face === undefined ? a : face + rng.range(-0.4, 0.4) }]
        : Array.from({ length: n }, (_, i) => {
            const b = a + (i / n) * Math.PI * 2;
            return {
              x: x + Math.sin(b) * r,
              z: z + Math.cos(b) * r,
              y,
              face: b + Math.PI + rng.range(-0.25, 0.25),
            };
          });
    if (own.every((o) => o.x >= x0 && o.x <= x1 && o.z >= z0 && o.z <= z1 && free(o.x, o.z))) {
      out.push(...own);
    }
  }
  return out;
}
