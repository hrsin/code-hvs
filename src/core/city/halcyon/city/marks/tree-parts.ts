import type { Kit, P3 } from '../kit';
import { Tracks } from './tracks';
import { Rng } from '../../engine/rng';
import { garden, tube } from '../form-parts';
import { globe } from '../street';

/** Radius of the trunk at a height: roots that spread, a slim middle, shoulders under the crown. */
export const trunk = (y: number): number =>
  17.5 +
  15 * Math.exp(-y / 24) +
  4.5 * Math.exp(-(((y - 372) / 46) ** 2)) -
  3 * Math.exp(-(((y - 190) / 90) ** 2));

/** A black package with a row of gold legs down both long sides and a dot at its first corner. */
export function chip(k: Kit, w: number, h: number, d: number): void {
  k.box('smoked', 0, 0.3, 0, w, h - 0.3, d, { drip: 0.3 }, '');
  const n = Math.max(4, Math.round(w / 1.1));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w * 0.94;
    k.box('gold', x, 0.5, d / 2 + 0.35, 0.42, 0.24, 0.9, {}, '');
    k.box('gold', x, -0.5, d / 2 + 0.75, 0.42, 1.1, 0.2, {}, '');
  }
  k.lathe(
    'gold',
    -w / 2 + 0.8,
    d / 2 - 0.8,
    [
      [0.26, h],
      [0.26, h + 0.06],
      [0.01, h + 0.06],
    ],
    10,
  );
}

/** A ring where a track changes layer; some hold a lantern. */
export function via(k: Kit, p: P3, a: number, lit: boolean): void {
  const u = k.at(p[0], p[1], p[2], a);
  const n = 12;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.2832;
    const q = ((i + 1) / n) * 6.2832;
    tube(
      k,
      [Math.cos(t) * 1.25, Math.sin(t) * 1.25, 0],
      [Math.cos(q) * 1.25, Math.sin(q) * 1.25, 0],
      0.34,
      'gold',
      4,
    );
  }
  if (lit) globe(k, 0, 0, 0.3, 0.72);
  u();
}

/** Cup of ceramic with a small wild garden, hung with a lantern. */
export function pod(k: Kit, p: P3, r: number, rng: Rng): void {
  const [x, y, z] = p;
  k.lathe(
    'satinAluminium',
    x,
    z,
    [
      [0.4, y - r * 1.3],
      [r * 0.5, y - r * 0.95],
      [r * 0.92, y - r * 0.3],
      [r, y + r * 0.12],
      [r * 0.93, y + r * 0.2],
      [r * 0.86, y + r * 0.1],
    ],
    20,
    { drip: 1 },
  );
  k.lathe(
    'gold',
    x,
    z,
    [
      [r * 1.02, y + r * 0.04],
      [r * 1.05, y + r * 0.1],
      [r * 1.01, y + r * 0.16],
    ],
    20,
  );
  garden(k, x, y, z, r * 1.3, r * 1.3, r * 0.14, 1, rng, 2);
  globe(k, x, y - r * 1.55, z, r * 0.17);
}

/** One tier of branches at the back and sides, ending in pods. The front belongs to the skills (skills.ts). */
export function branch(k: Kit, tracks: Tracks, y: number, face: number, i: number, rng: Rng): void {
  const up = (): P3 => [0, 1, 0];
  for (let j = 0; j < 5; j++) {
    const a = face + 2.05 + (i % 2) * 0.16 + (j / 4) * (Math.PI * 2 - 4.25);
    const s = Math.sin(a);
    const co = Math.cos(a);
    const r0 = trunk(y) - 1;
    const r1 = r0 + rng.range(9, 13);
    const rise = rng.range(6, 11);
    const r2 = r1 + rise;
    const p0: P3 = [s * r0, y - 10, co * r0];
    const p1: P3 = [s * r1, y - 10, co * r1];
    const p2: P3 = [s * r2, y - 10 + rise, co * r2];
    tube(k, p0, p1, 1.15, 'satinAluminium', 8);
    tube(k, p1, p2, 0.95, 'satinAluminium', 8);
    for (const o of [-0.6, 0.6]) {
      tracks.add(
        [p0, p1, p2].map(([x, q, z]) => [x + co * o, q + 1.25, z - s * o] as P3),
        0.36,
        0.22,
        up,
      );
    }
    pod(k, [p2[0], p2[1] + 4, p2[2]], rng.range(3.4, 5.2), rng);
  }
}

/** Arms fan out above the last branch into a canopy of gardens and lanterns. */
export function crown(k: Kit, tracks: Tracks, H: number, rng: Rng): void {
  const up = (): P3 => [0, 1, 0];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const reach = i % 2 ? 23 : 34;
    const lift = i % 2 ? 30 : 17;
    const pts: P3[] = [
      [s * 12, H - 8, c * 12],
      [s * 16, H + 2, c * 16],
      [s * (16 + reach * 0.55), H + 2 + lift * 0.75, c * (16 + reach * 0.55)],
      [s * (12 + reach), H + 2 + lift, c * (12 + reach)],
    ];
    for (let j = 0; j < 3; j++) tube(k, pts[j]!, pts[j + 1]!, 1.35 - j * 0.3, 'satinAluminium', 7);
    tracks.add(
      pts.map(([x, y, z]) => [x, y + 1.35, z] as P3),
      0.6,
      0.3,
      up,
    );
    pod(k, [pts[3]![0], pts[3]![1] + 4, pts[3]![2]], i % 2 ? 4.6 : 6, rng);
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63;
    garden(k, Math.sin(a) * 9, H, Math.cos(a) * 9, 7, 7, 0.8, 1, rng, 3);
  }
  k.lathe(
    'satinAluminium',
    0,
    0,
    [
      [7, H],
      [3, H + 12],
      [1.6, H + 34],
      [0.7, H + 52],
    ],
    14,
  );
  k.lathe(
    'gold',
    0,
    0,
    [
      [0.7, H + 52],
      [1.7, H + 54],
      [1.7, H + 56],
      [0.5, H + 58],
      [0.05, H + 74],
    ],
    10,
  );
  globe(k, 0, H + 47, 0, 2.1);
}
