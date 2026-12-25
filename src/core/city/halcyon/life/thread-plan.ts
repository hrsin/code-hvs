import { bend, COL, FRONT, gapZ } from '../city/plan';
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import type { Rng } from '../engine/rng';

export const POINTS = 128;

type P = [number, number, number];

/** `far` lanes are never seen from closer than a mile, so they are lamps alone. */
export interface Thread {
  points: P[];
  cars: number;
  speed: number;
  back: boolean;
  far?: boolean;
}

/** Canyon lanes split and pass either side of the Herald's tower. */
const part = (x: number, z: number): number =>
  Math.sign(x) * 62 * Math.exp(-(((z + 1500) / 110) ** 2));

/** Distant lanes: down the canyon, along the bent cross streets, and a few long arcs above the crowns. */
export function threads(rng: Rng): Thread[] {
  const out: Thread[] = [];
  const line = (f: (t: number) => P): P[] =>
    Array.from({ length: POINTS }, (_, i) => f(i / (POINTS - 1)));
  const add = (points: P[], gap: number, speed: number, far = false) => {
    let L = 0;
    for (let i = 1; i < POINTS; i++) {
      L += Math.hypot(
        points[i]![0] - points[i - 1]![0],
        points[i]![1] - points[i - 1]![1],
        points[i]![2] - points[i - 1]![2],
      );
    }
    out.push({ points, cars: Math.round(L / gap), speed: speed / L, back: rng.chance(0.5), far });
  };
  for (const [x, y, sway] of [
    [-30, 172, 5],
    [31, 205, 4],
    [-34, 292, 6],
    [33, 312, 5],
    [34, 92, 3],
    [-34, 84, 3],
    [4, 230, 6],
  ] as const) {
    const a = rng.range(0, 6);
    add(
      line((t) => {
        const z = 1500 - t * 4900;
        return [
          x + Math.sin(z / 260 + a) * sway + part(x || 1, z),
          y + Math.sin(z / 340 + a) * sway,
          z,
        ];
      }),
      rng.range(15, 24),
      rng.range(18, 28),
    );
  }
  // cross streets bend with the blocks, so these lanes run between buildings and never through them
  for (const row of [11, 9, 7, -3, -5, -6, -8, -10, -12, -13, -18, -22]) {
    for (const y of [
      rng.range(166, 202),
      row > 0
        ? rng.range(204, 226)
        : row === -3
          ? rng.range(318, 340)
          : row === -5
            ? rng.range(214, 232)
            : rng.range(218, 300),
    ]) {
      const Y = y;
      add(
        line((t) => {
          const x = (t - 0.5) * 3200;
          const p = bend(x, gapZ(row));
          return [p.x, Y + Math.sin(x / 300 + row) * 9, p.z];
        }),
        rng.range(17, 34),
        rng.range(18, 30),
      );
    }
  }
  // side avenues behind the frontage
  for (const s of [-1, 1]) {
    for (const c of s > 0 ? [2, 4, 7] : [3, 5, 7]) {
      const y = rng.range(166, 260);
      add(
        line((t) => {
          const z = 1400 - t * 4400;
          const p = bend(s * (FRONT + (c + 0.5) * COL), z);
          return [p.x, y, p.z];
        }),
        rng.range(24, 40),
        24,
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    const cx = rng.range(-500, 500);
    const cz = rng.range(-1500, -500);
    const R = rng.range(500, 1000);
    const a0 = rng.range(0, 6.3);
    const y = rng.range(1040, 1090);
    add(
      line((t) => {
        const a = a0 + t * 3.4;
        return [cx + Math.cos(a) * R, y + Math.sin(a * 2) * 14, cz + Math.sin(a) * R * 0.7];
      }),
      rng.range(16, 26),
      34,
    );
  }
  // slip lanes: in from one cross street, along the canyon beside the main stream, and out by another
  for (const r of SLIPS) add(slip(...r), rng.range(17, 24), 20);
  // a roundabout in two levels about the Herald's tower
  for (const [y, r] of [
    [372, 91],
    [404, 97],
  ] as const) {
    add(
      line((t) => {
        const a = t * Math.PI * 2;
        return [Math.sin(a) * r, y + Math.sin(a * 2) * 3, HERALD_Z + Math.cos(a) * r];
      }),
      19,
      21,
    );
  }
  // the suburbs: ring roads and radials that show as moving threads of light out to the haze
  for (const [i, R] of [2900, 3250, 3650, 4150, 4800, 5500].entries()) {
    const y = rng.range(230, 430);
    const k = rng.range(0, 6);
    add(
      line((t) => {
        const a = t * Math.PI * 2;
        const r = R + Math.sin(a * 3 + k) * 130;
        return [Math.sin(a) * r, y + Math.sin(a * 5 + k) * 26, MIDDLE + Math.cos(a) * r];
      }),
      24 + i * 3,
      30,
      true,
    );
  }
  for (let i = 0; i < 22; i++) {
    const a = ((i + rng.range(0.1, 0.9)) / 22) * Math.PI * 2;
    const y = rng.range(190, 420);
    const k = rng.range(-0.5, 0.5);
    for (const e of [-1, 1]) {
      add(
        line((t) => {
          const r = 3080 + t * 3200;
          const b = a + k * t * t;
          return [
            Math.sin(b) * r + Math.cos(b) * e * 13,
            y + e * 5 + t * 40,
            MIDDLE + Math.cos(b) * r - Math.sin(b) * e * 13,
          ];
        }),
        rng.range(17, 30),
        32,
        true,
      );
    }
  }
  return out;
}

const HERALD_Z = -1500;

const MIDDLE = -1080;

/** Slip lanes: side and row they come from, side and row they leave by, place across the canyon, height. */
const SLIPS: readonly [number, number, number, number, number, number][] = [
  [1, 9, -1, 3, 19, 232],
  [-1, 7, 1, -3, -20, 186],
  [1, -5, -1, -10, 20, 246],
  [-1, -6, -1, -13, -21, 268],
  [1, -8, 1, -12, 21, 204],
];

function slip(s0: number, r0: number, s1: number, r1: number, x: number, y: number): P[] {
  const z0 = gapZ(r0);
  const z1 = gapZ(r1);
  const way = Math.sign(z1 - z0);
  const pts: Vector3[] = [];
  const v = (a: number, b: number, c: number) => pts.push(new Vector3(a, b, c));
  for (let d = 695; d > 100; d -= 65) {
    const p = bend(s0 * d, z0);
    v(p.x, y + d * 0.02, p.z);
  }
  v(s0 * 62, y, z0 + way * 3);
  v(x + (s0 * 62 - x) * 0.32, y, z0 + way * 18);
  v(x, y, z0 + way * 60);
  for (let i = 1; i < 6; i++) {
    v(
      x + Math.sin(i * 1.7) * 2.5,
      y + Math.sin(i * 1.1) * 2,
      z0 + way * 60 + ((z1 - z0 - way * 120) * i) / 6,
    );
  }
  v(x, y, z1 - way * 60);
  v(x + (s1 * 62 - x) * 0.32, y, z1 - way * 18);
  v(s1 * 62, y, z1 - way * 3);
  for (let d = 110; d < 700; d += 65) {
    const p = bend(s1 * d, z1);
    v(p.x, y + d * 0.02, p.z);
  }
  return new CatmullRomCurve3(pts, false, 'centripetal')
    .getSpacedPoints(POINTS - 1)
    .map((p) => [p.x, p.y, p.z]);
}
