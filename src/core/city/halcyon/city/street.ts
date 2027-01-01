import type { Rng } from '../engine/rng';
import type { Emitter } from '../engine/glow';
import type { Post } from '../life/walks';
import type { Kit, P3 } from './kit';
import { RIVER } from './corridors';
import { tree } from './parts';
import { furnish, shopRow } from './shops';
export const CANYON = 47.5;
export const AVE: [number, number] = [112, 148];
export const WALK = 9;
/** Metres between lamps along the canyon. One stands at z = -414, and the pools painted on the road (engine/air.ts) follow the same count. */
export const LAMP_GAP = 22;
export const LAMP_0 = -414;
/** Roads, kerbs, crossings, lamps, trees, awnings and kiosks for the canyon and its cross avenue. Returns the lamps as light for the baked grid; `posts` receives whatever stands in a walker's way. */
export function street(
  k: Kit,
  z0: number,
  z1: number,
  east: number,
  rng: Rng,
  halos: P3[],
  posts: Post[],
): Emitter[] {
  const E: Emitter[] = [];
  const [a, b] = AVE;
  const R = CANYON - WALK;
  const mark = (x0: number, m0: number, x1: number, m1: number) =>
    k.flat('solid', x0, m0, x1, m1, 0.03, { surf: 'marking' });
  k.flat('solid', -R, z0, R, z1, 0, { surf: 'asphalt' });
  k.flat('solid', R, a + 6, east, b - 6, 0, { surf: 'asphalt' });
  const pave = (x0: number, m0: number, x1: number, m1: number) => {
    k.box('pavers', (x0 + x1) / 2, 0, (m0 + m1) / 2, x1 - x0, 0.22, m1 - m0, {});
    for (const [cx, cz, w, d] of [
      [x0 + 0.2, (m0 + m1) / 2, 0.42, m1 - m0],
      [x1 - 0.2, (m0 + m1) / 2, 0.42, m1 - m0],
    ] as const) {
      k.box('kerb', cx, 0, cz, w, 0.25, d);
    }
  };
  pave(-CANYON - 60, z0, -R, z1);
  pave(R, z0, CANYON + 8, a + 6);
  pave(R, b - 6, CANYON + 8, z1);
  pave(CANYON + 8, a - 4, east, a + 6);
  pave(CANYON + 8, b - 6, east, b + 4);
  pave(-3.2, z0, 3.2, a - 6);
  pave(-3.2, b + 6, 3.2, z1); // planted median
  for (const s of [-1, 1]) {
    for (const l of [14.6, 26.2]) {
      for (let z = z0; z < z1; z += 9) {
        if (z < a - 8 || z > b + 5) mark(s * l - 0.09, z, s * l + 0.09, z + 3.6);
      }
    }
  }
  for (let x = R + 8; x < east; x += 9) mark(x, (a + b) / 2 - 0.09, x + 3.6, (a + b) / 2 + 0.09);
  for (const z of [a - 6, b + 2]) {
    for (let x = -R + 1; x < R - 1; x += 1.3) if (Math.abs(x) > 3.6) mark(x, z, x + 0.62, z + 4);
  }
  for (let z = a + 7; z < b - 7; z += 1.3) mark(R + 1, z, R + 5, z + 0.62);
  // twin-globe standards: the glass itself glows, and each throws a pool on the pavement
  const lamp = (x: number, z: number, side: number) => {
    standard(k, x, z, Math.abs(side) > 0.5);
    E.push({ p: [x, 6.2, z], c: [1, 0.62, 0.3], power: 48, r: 2.6 });
    halos.push([x, 6.5, z]);
    posts.push({ x, z, r: 0.36 });
  };
  for (let z = z0 + LAMP_GAP / 2; z < z1; z += LAMP_GAP) {
    if (z > a - 3 && z < b + 3) continue;
    for (const s of [-1, 1]) lamp(s * (R + 1.2), z, -s);
    if (rng.chance(0.85)) tree(k, 0, 0.2, z + 10, rng.range(7, 10), rng);
    for (const s of [-1, 1]) {
      if (rng.chance(0.7)) {
        const x = s * (R + 2.6);
        const q = z + rng.range(6, 15);
        k.box('darkSteel', x, 0.22, q, 1.8, 0.06, 1.8);
        tree(k, x, 0.2, q, rng.range(6, 9), rng);
        posts.push({ x, z: q, r: 0.3 });
      }
    }
  }
  for (let x = R + 20; x < east; x += 24) {
    lamp(x, a + 4.6, 0.001);
    lamp(x + 12, b - 4.6, 0.001);
    if (rng.chance(0.7)) tree(k, x + 9, 0.2, a + 3, rng.range(6, 8.5), rng);
  }
  for (const f of [
    { x: 54.2, z: 76, w: 58, turn: -Math.PI / 2 },
    { x: 86, z: 107.9, w: 58, turn: 0 },
    { x: 54.6, z: 182, w: 50, turn: -Math.PI / 2 },
    { x: 82, z: 154.5, w: 50, turn: Math.PI },
    { x: -50.2, z: 96, w: 46, turn: Math.PI / 2 },
  ]) {
    E.push(...shopRow(k, f, rng));
  }
  for (const [x, q0, q1] of [
    [-R - 6.5, 4, 220],
    [R + 6.4, 6, 104],
    [R + 6.4, 158, 222],
  ] as const) {
    furnish(k, x, q0, q1, rng, posts);
  }
  for (const [x, z] of [
    [-R - 4, 92],
    [R + 4.4, 158],
    [-R - 4, 170],
    [R + 4.5, 60],
  ] as const) {
    k.lathe(
      'greenSteel',
      x,
      z,
      [
        [1.4, 0.22],
        [1.4, 1.2],
        [1.3, 1.25],
        [1.3, 2.6],
        [1.7, 2.65],
        [1.7, 2.95],
        [1.0, 3.3],
        [0.2, 3.9],
      ],
      8,
      {},
      false,
    );
    E.push({ p: [x, 2, z], c: [1, 0.7, 0.4], power: 20, r: 2 });
    posts.push({ x, z, r: 1.45 });
  }
  return E;
}
/**
 * The bare road under the whole map, open where the river runs. Drawn after everything that stands on it, so none of it is
 * shaded twice. The opening is cut in steps whose edges all lie under the quays, so that every piece keeps the map's own grain.
 */
export function ground(k: Kit): void {
  // it ends where the haze has closed, seen from the rim of the flying area too (limit.ts), or its edge is a line before the hills
  const ALL = -RIVER.end;
  const { x, z, outer, quay, half } = RIVER;
  const lay = (x0: number, z0: number, x1: number, z1: number): void =>
    k.flat('solid', x0, z0, x1, z1, -0.2, { surf: 'asphalt' });
  const under = outer + 1;
  const last = outer + quay - 1;
  // west of the tower the canal takes the middle, so the steps on that side end above it
  const bank = half + quay / 2;
  lay(-ALL, z + bank, x - last, ALL);
  lay(-ALL, -ALL, x - last, z - bank);
  lay(x + last, -ALL, ALL, ALL);
  let from = 0;
  while (from < under) {
    const w = Math.sqrt(under * under - from * from);
    const to = Math.sqrt(last * last - w * w);
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [z + from, z + to] : [z - to, z - from];
      lay(x + w, a, x + last, b);
      const low = Math.max(from, bank);
      if (low < to) lay(x - last, s > 0 ? z + low : a, x - w, s > 0 ? b : z - low);
    }
    from = to;
  }
  lay(x - last, z + from, x + last, ALL);
  lay(x - last, -ALL, x + last, z - from);
}
/** Twin-globe lamp standard. `across` turns its arms across the canyon. */
export function standard(k: Kit, x: number, z: number, across: boolean): void {
  k.lathe(
    'greenSteel',
    x,
    z,
    [
      [0.36, 0.2],
      [0.36, 0.7],
      [0.2, 0.9],
      [0.16, 1.4],
      [0.1, 6.0],
      [0.2, 6.1],
      [0.2, 6.3],
      [0.05, 6.9],
    ],
    8,
  );
  k.box('greenSteel', x, 5.95, z, across ? 1.9 : 0.12, 0.12, across ? 0.12 : 1.9, {}, '');
  for (const e of [-0.9, 0.9]) {
    const X = x + (across ? e : 0);
    const Z = z + (across ? 0 : e);
    k.lathe(
      'bronze',
      X,
      Z,
      [
        [0.06, 6.0],
        [0.2, 6.12],
        [0.2, 6.2],
      ],
      8,
    );
    k.lathe(
      'bronze',
      X,
      Z,
      [
        [0.18, 6.78],
        [0.05, 6.95],
      ],
      8,
    );
    globe(k, X, 6.5, Z, 0.32);
  }
}
/** A glowing glass ball. */
export function globe(k: Kit, x: number, y: number, z: number, r: number, kind = 3): void {
  k.lathe(
    'darkSteel',
    x,
    z,
    Array.from({ length: 7 }, (_, i) => {
      const a = -1.45 + (2.9 * i) / 6;
      return [Math.cos(a) * r, y + Math.sin(a) * r] as const;
    }),
    10,
    { relief: kind },
    true,
    'lamp',
  );
}
