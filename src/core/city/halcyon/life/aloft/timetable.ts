import type { Flat } from '../../city/metro-path';
import { HALL, NETWORK, STATIONS } from '../../city/metro-plan';

/** Seconds in a station, and from one to the next: the same for all, so that every train leaves as the one ahead has made room. */
export const HOLD = 9;
export const RUN = 30;

const { points: P, length: L } = NETWORK;
const N = P.length;
const STEP = L / N;
const on = (i: number): Flat => P[((i % N) + N) % N]!;

/** Point of the network nearest to a place. */
function nearest(x: number, z: number): number {
  let best = 0;
  let d = Infinity;
  P.forEach((p, i) => {
    const q = (p[0] - x) ** 2 + (p[1] - z) ** 2;
    if (q < d) {
      d = q;
      best = i;
    }
  });
  return best;
}

/** Where trains stop, in metres along the network: at both sides of every platform. */
export const STOPS: readonly number[] = [
  ...STATIONS.flatMap(({ x, z, turn }) =>
    [-7, 7].map((d) => nearest(x + Math.cos(turn) * d, z - Math.sin(turn) * d)),
  ),
  nearest(HALL.ring, HALL.z),
  nearest(-HALL.ring, HALL.z),
]
  .sort((a, b) => a - b)
  .map((i) => i * STEP);

/** Bend of the network at each point, one over its radius, positive to the left. */
const BENDS = P.map((_, i) => {
  const W = 6;
  const [a, b, c] = [on(i - W), on(i), on(i + W)];
  const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  return -Math.atan2(Math.sin(t), Math.cos(t)) / (W * STEP);
});

/** What a train would do left to itself: its greatest pull along the way and across it, and its greatest speed. */
const PULL = 2.6;
const SIDEWAYS = 2.4;
const TOP = 44;
/** Moments of a run that are worked out; between two of them trains glide. */
const TICKS = 240;
/** Ticks laid over one another to soften every start, stop and change of pace. */
const SOFT = 9;

/** One run from a stop to the next: metres covered at each tick. It slows for the bends, and its whole length takes `RUN`. */
function run(from: number, to: number): Float32Array {
  const long = (((to - from) % L) + L) % L;
  const n = Math.ceil(long);
  const v = Float64Array.from({ length: n + 1 }, (_, i) =>
    Math.min(
      TOP,
      Math.sqrt(SIDEWAYS / Math.max(1e-4, Math.abs(BENDS[Math.round((from + i) / STEP) % N]!))),
    ),
  );
  v[0] = v[n] = 0.6;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * PULL));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * PULL));
  const when = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) when[i] = when[i - 1]! + 2 / (v[i]! + v[i - 1]!);
  const all = when[n]!;
  // the run itself is a little shorter than its time, so that softened it still begins and ends at rest
  const inner = TICKS - 2 * SOFT;
  const go = new Float64Array(inner + 1);
  for (let i = 0, k = 0; i <= inner; i++) {
    const t = (i / inner) * all;
    while (k < n - 1 && when[k + 1]! < t) k++;
    go[i] = Math.min(1, (k + (t - when[k]!) / (when[k + 1]! - when[k]!)) / n) * long;
  }
  return Float32Array.from({ length: TICKS + 1 }, (_, i) => {
    let s = 0;
    for (let j = -SOFT; j <= SOFT; j++) s += go[Math.min(inner, Math.max(0, i - SOFT + j))]!;
    return s / (2 * SOFT + 1);
  });
}
const RUNS = STOPS.map((s, i) => run(s, STOPS[(i + 1) % STOPS.length]!));

/** Metres along the network of train `i` of as many as there are stops, at time `t`. */
export function trainAt(i: number, t: number): number {
  const f = t / (HOLD + RUN);
  const whole = Math.floor(f);
  const stop = (((whole + i) % STOPS.length) + STOPS.length) % STOPS.length;
  const u = Math.min(1, ((f - whole) * (HOLD + RUN)) / RUN) * TICKS;
  const k = Math.min(TICKS - 1, Math.floor(u));
  const go = RUNS[stop]!;
  return STOPS[stop]! + go[k]! + (go[k + 1]! - go[k]!) * (u - k);
}
/** The place `s` metres along the network. */
export function place(s: number, out: { x: number; z: number; bend: number }): void {
  const k = s / STEP;
  const a = Math.floor(k);
  const [p, q] = [on(a), on(a + 1)];
  out.x = p[0] + (q[0] - p[0]) * (k - a);
  out.z = p[1] + (q[1] - p[1]) * (k - a);
  out.bend = BENDS[((a % N) + N) % N]!;
}
