import { FACE, type P3, type Sheet } from './backdrop-sheet';
import { MIDDLE } from './backdrop-site';

/** One range of mountains, all the way round. */
export interface Range {
  /** Metres from the middle of the flying area to its crest, and from the crest to its foot. */
  reach: number;
  deep: number;
  /** Metres from valley to the highest peaks. */
  high: number;
  /** Length of a ridge, in metres. */
  grain: number;
  depth: number;
  steps: number;
  rows: number;
  seed: number;
}

/** Bearings in degrees where the ranges sink (below 1) or rise, and how wide that is. */
export type Swell = readonly [at: number, wide: number, by: number];

const TAU = Math.PI * 2;

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  const u = ease(x - i);
  const v = ease(y - j);
  const a = hash(i, j, seed) * (1 - u) + hash(i + 1, j, seed) * u;
  const b = hash(i, j + 1, seed) * (1 - u) + hash(i + 1, j + 1, seed) * u;
  return a * (1 - v) + b * v;
}

/** Noise folded at its middle: sharp crests with round valleys between, finer ones growing on the large. 0 to 1. */
function folded(x: number, y: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let on = 1;
  for (let o = 0; o < 5; o++) {
    const f = 2 ** o * 1.03;
    const n = (1 - Math.abs(noise(x * f, y * f, seed + o) * 2 - 1)) ** 1.5 * on;
    sum += n * amp;
    amp *= 0.56;
    on = Math.min(1, 0.35 + n);
  }
  return sum;
}

const swell = (degrees: number, all: readonly Swell[]): number =>
  all.reduce((k, [at, wide, by]) => {
    const d = ((((degrees - at) % 360) + 540) % 360) - 180;
    return k * (1 + (by - 1) * Math.exp(-((d / wide) ** 2)));
  }, 1);

/** Lays a range down, its crest first and the spurs before it after: what lies nearer is painted over what lies behind. */
export function raise(s: Sheet, r: Range, swells: readonly Swell[]): void {
  const look = { face: FACE.rock, depth: r.depth };
  const shape = Array.from({ length: r.steps }, (_, i) => swell((i / r.steps) * 360, swells));
  const ground = (i: number, k: number): P3 => {
    const a = (i / r.steps) * TAU;
    const far = r.reach - r.deep * (1 - k);
    const x = MIDDLE.x + Math.sin(a) * far;
    const z = MIDDLE.z - Math.cos(a) * far;
    // the crest bends, so that no two peaks come out alike; a broad wave carries the range, sharp folds cut it
    const u = x / r.grain + noise(x / r.grain / 1.7, z / r.grain / 1.7, r.seed + 40) * 1.3;
    const v = z / r.grain + noise(z / r.grain / 1.7, x / r.grain / 1.7, r.seed + 50) * 1.3;
    const broad = noise(u * 0.55, v * 0.55, r.seed + 60);
    const f = folded(u, v, r.seed);
    return [x, r.high * shape[i]! * (0.2 + broad * 0.5 + f * 0.62) * k ** 1.15, z];
  };
  const line = (k: number): P3[] => Array.from({ length: r.steps }, (_, i) => ground(i, k));
  const row = (k: number, lift = 0, cover = 1): number[] => {
    const here = line(k);
    const before = line(k - 0.12);
    return Array.from({ length: r.steps + 1 }, (_, i) => {
      const on = (j: number): number => (j + r.steps) % r.steps;
      const p = here[on(i)]!;
      // which way the slope faces, from the ground on either side and before it
      const [a, b, c] = [here[on(i - 1)]!, here[on(i + 1)]!, before[on(i)]!];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
      const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]] as const;
      const n: P3 = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1;
      return s.point(
        [p[0], p[1] + lift, p[2]],
        [n[0] / l, n[1] / l, n[2] / l],
        [0, 0],
        look,
        cover,
      );
    });
  };
  const sew = (a: readonly number[], b: readonly number[]): void => {
    for (let i = 0; i < r.steps; i++) s.join(a[i]!, a[i + 1]!, b[i + 1]!, b[i]!);
  };
  let above = row(1);
  // a hem of thinning air, or the crest would crawl as the camera moves
  sew(row(1, r.reach * 0.0011, 0), above);
  for (let i = r.rows - 1; i >= 0; i--) {
    const next = row(i / r.rows);
    sew(above, next);
    above = next;
  }
}
