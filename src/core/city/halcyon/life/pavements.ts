import { type Loop, mingle, nest, off, type Post, type Stander } from './walks';
import type { Rng } from '../engine/rng';
import type { Foot } from '../city/sectors';

/** Height of the canyon's pavements, and the line the trees stand on, with room to walk on both sides of it. */
export const PAVED = 0.22;

const TREES = 41.15;

type Way = readonly [r: number, count: number];

/** Shortens a way to its longest part that runs clear of every building. Blocks bend with the boulevards, so a neighbour may stand across somebody's kerb. */
export function clearOf(feet: readonly Foot[]): (l: Loop) => Loop[] {
  const SIDE = 60;
  const STEP = 1.5;
  const LEAST = 9;
  const cells = new Map<string, Foot[]>();
  const at = (x: number, z: number): string => `${Math.floor(x / SIDE)} ${Math.floor(z / SIDE)}`;
  for (const e of feet) {
    const c = Math.abs(Math.cos(e.turn));
    const s = Math.abs(Math.sin(e.turn));
    const w = e.w * c + e.d * s + 1;
    const d = e.w * s + e.d * c + 1;
    for (let i = Math.floor((e.x - w) / SIDE); i <= Math.floor((e.x + w) / SIDE); i++) {
      for (let j = Math.floor((e.z - d) / SIDE); j <= Math.floor((e.z + d) / SIDE); j++) {
        const k = `${i} ${j}`;
        const had = cells.get(k);
        if (had) had.push(e);
        else cells.set(k, [e]);
      }
    }
  }
  const free = (X: number, Z: number): boolean =>
    (cells.get(at(X, Z)) ?? []).every((p) => {
      const x = X - p.x;
      const z = Z - p.z;
      const c = Math.cos(p.turn);
      const s = Math.sin(p.turn);
      return Math.abs(x * c - z * s) > p.w + 0.5 || Math.abs(x * s + z * c) > p.d + 0.5;
    });
  return (l) => {
    const L = Math.hypot(l.x1 - l.x0, l.z1 - l.z0);
    const dx = (l.x1 - l.x0) / L;
    const dz = (l.z1 - l.z0) / L;
    let from = -l.r;
    let best = [0, 0];
    for (let m = -l.r; m <= L + l.r; m += STEP) {
      if ([-l.r, l.r].every((o) => free(l.x0 + dx * m - dz * o, l.z0 + dz * m + dx * o))) {
        if (m - from > best[1]! - best[0]!) best = [from, m];
      } else from = m + STEP;
    }
    const a = best[0]! + l.r;
    const b = best[1]! - l.r;
    return b - a < LEAST
      ? []
      : [
          {
            ...l,
            x0: l.x0 + dx * a,
            z0: l.z0 + dz * a,
            x1: l.x0 + dx * b,
            z1: l.z0 + dz * b,
            count: Math.ceil((l.count * (b - a)) / L),
          },
        ];
  };
}

/** Draws the ends of a way in until its half turns miss whatever stands there. */
function settle(l: Loop, posts: readonly Post[]): Loop {
  const w = { ...l };
  for (let i = 0; i < 24; i++) {
    const hit = posts.find((p) => (p.z < w.z0 || p.z > w.z1) && off(w, p.x, p.z) < p.r + 0.36);
    if (!hit) break;
    if (Math.abs(hit.z - w.z0) < Math.abs(hit.z - w.z1)) w.z0 += 0.4;
    else w.z1 -= 0.4;
  }
  return w;
}

/** One stretch of the canyon's pavement: a way round the row of trees, one or two more along the shops where there is room, and people between. */
export function pavement(
  rng: Rng,
  s: number,
  z0: number,
  z1: number,
  count: number,
  posts: readonly Post[],
  clear: (l: Loop) => Loop[],
): { loops: Loop[]; standing: Stander[] } {
  const own = posts.filter((p) => p.x * s > 0 && p.z > z0 - 2 && p.z < z1 + 2);
  const loops = (
    [
      [TREES, 0.78, 0.42],
      [47.5, 1.1, 0.34],
      [50.7, 0.95, 0.24],
    ] as const
  )
    .flatMap(([x, r, share]) =>
      clear({
        x0: s * x,
        z0: z0 + r + 0.5,
        x1: s * x,
        z1: z1 - r - 0.5,
        y: PAVED,
        r,
        count: Math.round(count * share),
      }),
    )
    .map((l) => settle(l, own));
  const a = s * 42.8;
  const b = s * 45.6;
  return {
    loops,
    standing: mingle(
      rng,
      Math.round(count * 0.2),
      [Math.min(a, b), z0 + 1, Math.max(a, b), z1 - 1],
      PAVED,
      posts,
      loops,
    ).filter((p) => loops[0] && p.z > loops[0].z0 && p.z < loops[0].z1),
  };
}

/** Chords of a circle about a place, each a way of its own. `skip` leaves out those that would lie across something. */
export function ring(
  x: number,
  z: number,
  y: number,
  r: number,
  sides: number,
  ways: readonly Way[],
  skip: (a: number) => boolean = () => false,
  turn = 0,
  part = 0.8,
): Loop[] {
  return Array.from({ length: sides }, (_, i) => turn + (i / sides) * Math.PI * 2)
    .filter((a) => !skip(a))
    .flatMap((a) => {
      const h = (part * Math.PI) / sides;
      const [b, c] = [a - h, a + h];
      return nest(
        x + Math.sin(b) * r,
        z + Math.cos(b) * r,
        x + Math.sin(c) * r,
        z + Math.cos(c) * r,
        y,
        ways,
      );
    });
}
