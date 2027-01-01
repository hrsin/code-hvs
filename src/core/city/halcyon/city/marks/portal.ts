import { face, port, tube } from '../form-parts';
import type { Kit, P3 } from '../kit';
import type { Surf } from '../surfaces';
import { GAP, PORTAL, ROOM } from './hall-plan';

type Point = readonly [number, number];
const { half, spring, front, wide, top } = PORTAL;
const FOOT = ROOM.floor;
const N = 18;

/** An arched opening as points, from its right foot over the crown to its left foot. */
const opening = (w: number): Point[] => [
  [w, FOOT],
  ...Array.from({ length: N + 1 }, (_, i): Point => {
    const a = (i / N) * Math.PI;
    return [Math.cos(a) * w, spring + Math.sin(a) * w];
  }),
  [-w, FOOT],
];
/** Flat face between two openings, one inside the other, looking out of the tower. */
function between(
  k: Kit,
  a: readonly Point[],
  b: readonly Point[],
  z: number,
  surf: Surf,
  light = 0,
): void {
  for (let i = 1; i < a.length; i++) {
    const [p, q, r, s] = [a[i - 1]!, a[i]!, b[i]!, b[i - 1]!];
    const at = ([x, y]: Point): P3 => [x, y, z];
    face(
      k,
      at(p),
      at(q),
      at(r),
      at(s),
      [0, 0, 1],
      { surf, relief: light },
      light ? 'lamp' : 'solid',
    );
  }
}
/** The underside of an opening, from one depth to another. */
function soffit(k: Kit, a: readonly Point[], z0: number, z1: number, surf: Surf): void {
  for (let i = 1; i < a.length; i++) {
    const [p, q] = [a[i - 1]!, a[i]!];
    face(
      k,
      [p[0], p[1], z0],
      [q[0], q[1], z0],
      [q[0], q[1], z1],
      [p[0], p[1], z1],
      [-(p[0] + q[0]), i < 2 || i > a.length - 2 ? 0 : 2 * spring - p[1] - q[1], 0],
      { surf, ao: [0.9, 0.6] },
    );
  }
}

/**
 * The way into the grand station: three arches of black glass inside one another, each lined with brass and light, in a frame with
 * brass rays that run up to a clock. It looks along +z from the tower's middle. `shut` closes it with lit doors, where the hall is not built.
 */
export function portal(k: Kit, shut: boolean): void {
  const orders = [
    [half + 5.6, front],
    [half + 2.8, front - 2.6],
    [half, front - 5.2],
  ] as const;
  frame(k, orders[0][0]);
  orders.forEach(([w, z], i) => {
    const a = opening(w);
    const next = orders[i + 1];
    // brass lip, a line of light, and the step down to the next arch
    between(k, a, opening(w + 0.55), z + 0.12, 'brass');
    between(k, opening(w - 0.02), opening(w - 0.55), z - 0.7, 'darkSteel', 1);
    soffit(k, a, z + 0.12, next ? next[1] : ROOM.r * Math.cos(GAP), next ? 'smoked' : 'smoked');
    if (next) between(k, opening(next[0]), a, next[1], 'smoked');
  });
  // ribs of brass down the passage, with light behind each
  for (const z of shut ? [] : [64, 60.5, 57, 53.5]) {
    between(k, opening(half - 0.7), opening(half + 0.05), z, 'brass');
    soffit(k, opening(half - 0.7), z, z - 0.8, 'brass');
    between(k, opening(half - 0.3), opening(half - 0.02), z - 2.2, 'darkSteel', 14);
  }
  if (shut) doors(k);
}

/** The frame: fins beside the arch, rays over it, the clock, and a stepped crest. */
function frame(k: Kit, w: number): void {
  const Z = front;
  for (const e of [-1, 1]) {
    face(k, [e * w, FOOT, Z], [e * wide, FOOT, Z], [e * wide, top, Z], [e * w, top, Z], [0, 0, 1], {
      surf: 'smoked',
      drip: 0.5,
    });
    k.box('smoked', e * (wide - 0.2), FOOT, Z - 11, 0.4, top - FOOT, 22, {}, 'bsn');
    k.box('blackSteel', e * (w + wide) * 0.5, FOOT, Z + 0.6, wide - w + 1.4, 2.6, 2.4, { base: 0 });
    for (const x of [w + 1.3, w + 2.5, w + 3.7]) {
      k.box('brass', e * x, FOOT + 2.6, Z + 0.2, 0.34, top - FOOT - 5, 0.7, {});
    }
    k.box(
      'darkSteel',
      e * (wide + 0.05),
      FOOT + 3,
      Z + 0.1,
      0.3,
      top - FOOT - 8,
      0.3,
      { relief: 3 },
      '',
      'lamp',
    );
  }
  const arch = opening(w).slice(1, -1);
  for (let i = 1; i < arch.length; i++) {
    const [p, q] = [arch[i - 1]!, arch[i]!];
    face(k, [p[0], p[1], Z], [q[0], q[1], Z], [q[0], top, Z], [p[0], top, Z], [0, 0, 1], {
      surf: 'smoked',
      drip: 0.5,
    });
  }
  // rays from the arch to the crest, broken by the name and the clock
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.165;
    const from = w + 1.4;
    const to = Math.min(
      (top - 3 - spring) / Math.cos(a),
      (wide - 1) / Math.max(0.01, Math.abs(Math.sin(a))),
    );
    const p = (r: number): P3 => [Math.sin(a) * r, spring + Math.cos(a) * r, Z + 0.2];
    if (to > from + 2) tube(k, p(from), p(to), 0.26, 'brass', 4);
  }
  k.box('blackSteel', 0, 76.4, Z + 0.3, 36, 8, 1.2, {}, '');
  k.box('brass', 0, 76, Z + 0.4, 37, 0.4, 1.6, {}, '');
  k.box('brass', 0, 84.4, Z + 0.4, 37, 0.4, 1.6, {}, '');
  clock(k, 0, 95.6, Z + 0.9, 7.2);
  for (let i = 0; i < 4; i++) {
    const W = 2 * wide + 1.2 - i * 9;
    k.box('blackSteel', 0, top + i * 3.2, Z - 5.6 - i * 0.6, W, 3.2, 12 - i, { drip: 0.3 }, 'b');
    k.box('brass', 0, top + 2.7 + i * 3.2, Z - 5.6 - i * 0.6, W + 0.5, 0.5, 12.5 - i, {}, '');
  }
}

/** A lit dial with twelve marks and two hands, looking along +z. */
export function clock(k: Kit, x: number, y: number, z: number, r: number, light = 4): void {
  port(k, x, y, z, 1.2, r * 0.9, r, 28, 'brass');
  port(k, x, y, z - 0.25, 0, 0, r * 0.9, 28, 'darkSteel', 'lamp', light);
  port(k, x, y, z - 0.1, 0, r * 0.55, r * 0.59, 24, 'blackSteel');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p = (q: number): P3 => [x + Math.sin(a) * r * q, y + Math.cos(a) * r * q, z - 0.05];
    tube(k, p(0.64), p(0.83), r * (i % 3 ? 0.018 : 0.035), 'blackSteel', 4);
  }
  for (const [a, l, w] of [
    [-0.9, 0.48, 0.045],
    [0.95, 0.74, 0.03],
  ] as const) {
    tube(
      k,
      [x, y, z + 0.05],
      [x + Math.sin(a) * r * l, y + Math.cos(a) * r * l, z + 0.05],
      r * w,
      'blackSteel',
      4,
    );
  }
  port(k, x, y, z + 0.3, 0.3, 0, r * 0.08, 10, 'brass');
}

/** Tall panes lit from behind, between brass mullions. */
function doors(k: Kit): void {
  const z = front - 8;
  const a = opening(half);
  for (let i = 1; i < a.length; i++) {
    const [p, q] = [a[i - 1]!, a[i]!];
    if (Math.abs(p[0] - q[0]) < 0.01) continue;
    face(
      k,
      [p[0], FOOT, z],
      [q[0], FOOT, z],
      [q[0], q[1], z],
      [p[0], p[1], z],
      [0, 0, 1],
      { relief: 13 },
      'lamp',
    );
  }
  for (let x = -12; x <= 12; x += 3) {
    k.box('brass', x, FOOT, z + 0.2, 0.3, spring - FOOT + Math.sqrt(half ** 2 - x * x), 0.4, {});
  }
  for (let y = 8; y < 60; y += 7) k.box('brass', 0, y, z + 0.2, half * 2, 0.3, 0.4, {}, '');
}
