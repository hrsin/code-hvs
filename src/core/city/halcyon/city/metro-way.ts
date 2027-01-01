import { type Flat, rounded } from './metro-path';
import { HALL, MIDDLES, NETWORK, PAST, SIDE, SOUTH, STATIONS } from './metro-plan';
import { Y } from './metro-station';
import type { Kit, P3 } from './kit';
import type { Copy } from './repeat';

/** Metres between two pylons: under a pair of beams, and under a single one in a bend. */
const SPAN = 42.25;
const BEND = 30;
/** Metres of beam in one piece, at most: straight, and where it bends. */
const LONG = 24;
const SHORT = 4.5;

const { points: P } = NETWORK;
const STEP = NETWORK.length / P.length;
/** A point of a way; beyond its ends the last one. */
const on = (way: readonly Flat[], i: number): Flat =>
  way[Math.min(way.length - 1, Math.max(0, i))]!;

/** The network's beams in lengths that are drawn on their own, and the two straights that run past the wyes. */
export function lengths(n: number): Flat[][] {
  const each = Math.ceil(P.length / n);
  return [
    ...Array.from({ length: n }, (_, i) => {
      // a length takes a point from each neighbour, so that they meet
      const all = [...P, ...P.slice(0, 2)];
      return all.slice(i * each, Math.min((i + 1) * each, P.length) + 1);
    }),
    ...PAST.map(([a, b]) => rounded([a, b])),
  ];
}

/** Where a length of beam is cut into pieces: seldom on a straight, often in a bend. */
function cuts(way: readonly Flat[]): number[] {
  const out = [0];
  const to = way.length - 1;
  let i = 0;
  while (i < to) {
    const a = on(way, i - 2);
    const b = on(way, i + 2);
    const c = on(way, i + 6);
    const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    const bends = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 0.004;
    const end = i + Math.round((bends ? SHORT : LONG) / STEP);
    // a long piece ends where the next bend begins
    let j = i + Math.round(SHORT / STEP);
    if (!bends) while (j < end && Math.abs(aside(way, i, j)) < 0.04) j += 2;
    i = Math.min(to, bends ? end : j);
    out.push(i);
  }
  return out;
}
/** Metres the way strays at `j` from the line it has at `i`. */
function aside(way: readonly Flat[], i: number, j: number): number {
  const a = on(way, i);
  const b = on(way, i + 2);
  const c = on(way, j);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / L;
}

/** The beam itself, as an outline to sweep: [aside, up], going round so that every face looks outward. */
const OUTLINE: readonly Flat[] = [
  [-0.4, -0.35],
  [-0.4, 0],
  [0.4, 0],
  [0.4, -0.35],
  [0.3, -0.4],
  [0.3, -1.38],
  [0.85, -1.41],
  [1.55, -1.44],
  [1.55, -1.64],
  [-1.55, -1.64],
  [-1.55, -1.44],
  [-0.85, -1.41],
  [-0.3, -1.38],
  [-0.3, -0.4],
];
/** Which of its faces carry a line of light: the walkways' outer edges, which draw the network for whoever looks down on it. */
const LIT = new Set([6, 10]);

/** Its top, and the walkway on either side of it. */
const PALE = new Set([1, 5, 11]);

/** Steel beam along a way, mitred in the bends. Its sides are of smooth black sheet: brushed metal turns to stone in the grazing light of its own lines. */
export function beam(k: Kit, way: readonly Flat[]): void {
  const marks = cuts(way);
  const place = (i: number): { p: Flat; n: Flat } => {
    const a = on(way, i - 2);
    const b = on(way, i + 2);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { p: on(way, i), n: [-(b[1] - a[1]) / L, (b[0] - a[0]) / L] };
  };
  for (let m = 1; m < marks.length; m++) {
    const A = place(marks[m - 1]!);
    const B = place(marks[m]!);
    const q = ({ p, n }: typeof A, [u, v]: Flat): P3 => [p[0] + n[0] * u, Y + v, p[1] + n[1] * u];
    OUTLINE.forEach((e, i) => {
      const f = OUTLINE[(i + 1) % OUTLINE.length]!;
      const l = Math.hypot(f[0] - e[0], f[1] - e[1]);
      const [nu, nv] = [-(f[1] - e[1]) / l, (f[0] - e[0]) / l];
      const out = ({ n }: typeof A): P3 => [n[0] * nu, nv, n[1] * nu];
      const lit = LIT.has(i);
      k.quad(
        lit ? 'lamp' : 'solid',
        q(B, e),
        q(A, e),
        q(A, f),
        q(B, f),
        out(B),
        {
          surf: PALE.has(i) ? 'satinAluminium' : 'mattBlackGlass',
          relief: lit ? 5 : 0,
          u0: marks[m - 1]! * STEP,
          v0: 0,
          drip: 0.4,
        },
        out(A),
        out(B),
        out(A),
      );
    });
  }
}

/** A pylon under a pair of beams `2 * SIDE` apart, along z: a fluted steel shaft with arms that lift like wings. */
export function pair(k: Kit): void {
  foot(k, 1.7, 1.5, Y - 5.6);
  for (const e of [-1, 1]) {
    // the arm: deep at the shaft, slender at the beam
    const s = (z: number): P3[] => [
      [e * 0.6, Y - 5.8, z],
      [e * 7.7, Y - 2.5, z],
      [e * 7.7, Y - 1.72, z],
      [e * 0.6, Y - 1.72, z],
    ];
    const [a, b] = [s(0.62), s(-0.62)];
    const f = { surf: 'gunmetal' as const, drip: 0.2 };
    const face = (p: P3[], n: P3, back: boolean): void => {
      const q = back ? [p[1]!, p[0]!, p[3]!, p[2]!] : p;
      k.quad('solid', q[0]!, q[1]!, q[2]!, q[3]!, n, f);
    };
    face(a, [0, 0, 1], e < 0);
    face(b, [0, 0, -1], e > 0);
    const under: P3 = [e * 0.42, -0.9, 0];
    const [p, q, r, t] = [a[0]!, b[0]!, b[1]!, a[1]!];
    if (e > 0) k.quad('solid', p, q, r, t, under, f);
    else k.quad('solid', q, p, t, r, under, f);
    k.box('gunmetal', e * 4.1, Y - 1.72, 0, 7.4, 0.1, 1.24, {}, 'b');
    k.box('bronze', e * 7.72, Y - 2.7, 0, 0.18, 1.1, 1.5, {}, '');
    k.box('bronze', e * SIDE, Y - 1.75, 0, 1.5, 0.2, 1.8, {}, '');
  }
  // the head between the arms, or the sky shows through it
  k.box('gunmetal', 0, Y - 5.9, 0, 1.24, 4.18, 1.2, {}, '');
  k.box('bronze', 0, Y - 6.4, 0, 2.3, 0.5, 2.1, {}, '');
}
/** A slim pylon under one beam, for the bends. */
export function single(k: Kit): void {
  foot(k, 1.5, 1.5, Y - 2.4);
  k.box('bronze', 0, Y - 3.1, 0, 2, 0.35, 2, {}, '');
  k.box('gunmetal', 0, Y - 2.4, 0, 1.7, 0.75, 1.9, {}, '');
}
function foot(k: Kit, w: number, d: number, top: number): void {
  k.box('gunmetal', 0, -0.2, 0, w + 1.1, 1.3, d + 1.3, { base: 0 });
  k.box('bronze', 0, 1.1, 0, w + 0.5, 0.25, d + 0.7, {}, '');
  k.box('brushedSteel', 0, 1.35, 0, w * 0.72, top - 1.35, d * 0.72, { drip: 0.4 }, 'bt');
  for (const e of [-1, 1]) {
    k.box('gunmetal', (e * w) / 2, 1.35, 0, 0.22, top - 1.35, d * 0.9, {}, 'b');
    k.box('gunmetal', 0, 1.35, (e * d) / 2, w * 0.3, top - 1.35, 0.2, {}, 'b');
  }
}

/** Metres from the tower to the piers of the arches that carry the line over the river and its road (city/metro-arch.ts). */
export const OVER = [80.6, 150] as const;
/** Foundry Avenue's crossing, which no pylon may stand in. */
const CROSS = [100, 158] as const;

const near = (list: readonly Copy[], x: number, z: number, r: number): boolean =>
  list.some((c) => Math.hypot(c.x - x, c.z - z) < r);

/** Where the pylons stand: in pairs of beams along the middle lines, one by one in the bends. */
export function pylons(): { pairs: Copy[]; singles: Copy[] } {
  const pairs: Copy[] = [];
  const add = (x: number, z: number, turn: number): void => {
    const d = Math.abs(z - HALL.z);
    if (Math.abs(x) < 1 && d < OVER[1] + 12) return;
    // a station's own towers carry it at its ends
    const by = STATIONS.some((s) => Math.abs(Math.hypot(s.x - x, s.z - z) - 32) < 9);
    if (!by) pairs.push({ x, z, turn });
  };
  for (const way of MIDDLES) {
    let done = SPAN * 0.5;
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1]!, way[i]!];
      done += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (done < SPAN || (Math.abs(b[0]) > 1 && Math.abs(b[0]) < 105)) continue;
      if (Math.abs(b[0]) < 1 && b[1] > CROSS[0] && b[1] < CROSS[1]) continue;
      done = 0;
      add(b[0], b[1], Math.atan2(b[0] - a[0], b[1] - a[1]));
    }
  }
  const singles: Copy[] = [];
  const every = Math.round(3 / STEP);
  for (let i = 0; i < P.length; i += every) {
    const [x, z] = P[i]!;
    if (Math.hypot(x, z - HALL.z) < OVER[1] + 12 || Math.abs(x) <= SIDE + 1.2) continue;
    // in the avenue only between its lanes and at its kerbs
    const c = Math.abs(x);
    if (z < SOUTH && c < 42 && Math.abs(c - 14.6) > 1.6 && Math.abs(c - 26.2) > 1.6) continue;
    if (near(pairs, x, z, 16) || near(singles, x, z, c < 30 ? 9 : BEND)) continue;
    const [u, v] = [on(P, i - 2), on(P, i + 2)];
    singles.push({ x, z, turn: Math.atan2(v[0] - u[0], v[1] - u[1]) });
  }
  return { pairs, singles };
}
