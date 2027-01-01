import { Kit } from '../../city/kit';
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';

/** The STARLINE runs down the middle of the canyon on one beam each way, joined by a turning loop at both ends. */
export const Y = 22;

const SIDE = 7;

export const SOUTH = 1250;

export const NORTH = -440;

export const STEPS = 4096;

export const track = (() => {
  const p: Vector3[] = [];
  const at = (x: number, z: number) => p.push(new Vector3(x, Y, z));
  const loop: [number, number][] = [
    [9.5, 12],
    [15, 26],
    [12, 41],
    [0, 48],
    [-12, 41],
    [-15, 26],
    [-9.5, 12],
  ];
  for (let i = 0; i <= 26; i++) at(SIDE, SOUTH + ((NORTH - SOUTH) * i) / 26);
  for (const [x, z] of loop) at(x, NORTH - z);
  for (let i = 0; i <= 26; i++) at(-SIDE, NORTH + ((SOUTH - NORTH) * i) / 26);
  for (const [x, z] of loop) at(-x, SOUTH + z);
  const c = new CatmullRomCurve3(p, true, 'centripetal');
  c.arcLengthDivisions = 3000;
  return { points: c.getSpacedPoints(STEPS), length: c.getLength() };
})();

export const PLATFORM = 0.95;

/** An island platform under a copper vault, with a stepped tower at each end that holds the stairs. */
export function station(k: Kit, z: number): void {
  const back = k.at(0, Y, z);
  const L = 62;
  const top = 5.6;
  k.box('gunmetal', 0, -0.9, 0, 10.4, PLATFORM + 0.9, L, { drip: 0.3 }, '');
  for (const e of [-1, 1]) {
    k.box('hazard', e * 4.95, PLATFORM, 0, 0.35, 0.02, L, {});
    k.box('bronze', e * 5.25, 0.2, 0, 0.16, 0.5, L, {}, '');
    k.box('brushedSteel', e * 2.4, -2.4, 0, 1, 1.5, L, {}, '');
  }
  for (let i = 0; i < 7; i++) {
    const q = -25.5 + i * 8.5;
    k.lathe(
      'greenSteel',
      0,
      q,
      [
        [0.34, PLATFORM],
        [0.34, 1.35],
        [0.17, 1.6],
        [0.14, top - 0.5],
        [0.4, top],
      ],
      10,
      {},
    );
    for (const e of [-1, 1]) {
      k.box('greenSteel', e * 2.4, top - 0.25, q, 4.8, 0.22, 0.24, {}, '');
      if (i < 6) k.box('timber', e * 0.55, PLATFORM + 0.42, q + 4.2, 0.55, 0.08, 3.4, {}, '');
    }
    if (i < 6) k.box('darkSteel', 0, PLATFORM, q + 4.2, 0.5, 0.42, 3, {});
  }
  const n = 10;
  const roof = (a: number): readonly [number, number] => [
    Math.sin(a) * 5.7,
    top + 1.9 * Math.cos(a) ** 0.8 - 0.1,
  ];
  for (let i = 0; i < n; i++) {
    const a = -1.35 + (2.7 * i) / n;
    const b = -1.35 + (2.7 * (i + 1)) / n;
    const [x0, y0] = roof(a);
    const [x1, y1] = roof(b);
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / l;
    const ny = (x1 - x0) / l;
    k.quad(
      'solid',
      [x0, y0, L / 2 - 2],
      [x1, y1, L / 2 - 2],
      [x1, y1, -L / 2 + 2],
      [x0, y0, -L / 2 + 2],
      [nx, ny, 0],
      { surf: 'copper' },
    );
    k.quad(
      'solid',
      [x1, y1 - 0.12, L / 2 - 2],
      [x0, y0 - 0.12, L / 2 - 2],
      [x0, y0 - 0.12, -L / 2 + 2],
      [x1, y1 - 0.12, -L / 2 + 2],
      [-nx, -ny, 0],
      { surf: 'canvasCream' },
    );
  }
  for (const e of [-1, 1]) {
    k.flat(
      'lamp',
      e * 2.3 - 0.14,
      -L / 2 + 3,
      e * 2.3 + 0.14,
      L / 2 - 3,
      top + 1.15,
      { relief: 1 },
      false,
    );
    k.box('bronze', e * 5.55, top + 0.25, 0, 0.22, 0.5, L - 3.6, {}, '');
    const s = k.at(0, Y, z + e * (L / 2 + 0.6));
    k.box('gunmetal', 0, -Y, 0, 6.2, Y + 7, 3.8, { drip: 0.4, base: 0 });
    k.box('champagneAluminium', 0, 7, 0, 4.6, 5.4, 3, { lamps: 1.6 });
    k.box('champagneAluminium', 0, 12.4, 0, 3, 2.6, 2.2, {});
    k.box('bronze', 0, 15, 0, 3.3, 0.4, 2.5, {}, '');
    k.lathe(
      'bronze',
      0,
      0,
      [
        [0.5, 15.4],
        [0.32, 17],
        [0.08, 20],
      ],
      8,
      {},
    );
    s();
  }
  back();
}

/** Beams, and T-shaped pylons standing in the planted median. */
export function way(k: Kit): void {
  const n = 420;
  for (let i = 0; i < n; i++) {
    const a = track.points[Math.round((i * STEPS) / n)]!;
    const b = track.points[Math.round(((i + 1) * STEPS) / n)]!;
    const L = a.distanceTo(b);
    const back = k.at((a.x + b.x) / 2, 0, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z));
    k.box('brushedSteel', 0, Y - 1.5, 0, 0.8, 1.5, L + 0.12, { drip: 0.3 }, '');
    back();
  }
  for (const [z0, s] of [
    [NORTH, -1],
    [SOUTH, 1],
  ] as const) {
    for (const [x, d] of [
      [-14.6, 24],
      [14.6, 24],
      [0, 47.6],
    ] as const) {
      k.box('gunmetal', x, 0, z0 + s * d, 2.6, 1.3, 2.6, { base: 0 });
      k.box('brushedSteel', x, 1.3, z0 + s * d, 1.6, Y - 2.8, 1.6, { drip: 0.4 });
      k.box('bronze', x, Y - 1.7, z0 + s * d, 2, 0.3, 2, {}, '');
    }
  }
  const at = [NORTH - 34, SOUTH + 34];
  for (let z = NORTH; z <= SOUTH; z += 42.25) if (z < 100 || z > 158) at.push(z);
  at.push(102, 157);
  for (const z of at) {
    const wide = z < NORTH || z > SOUTH ? 13.5 : SIDE;
    k.box('gunmetal', 0, 0, z, 2.6, 1.3, 2.6, { base: 0 });
    k.box('brushedSteel', 0, 1.3, z, 1.7, Y - 4.4, 1.5, { drip: 0.4 });
    for (const e of [-1, 1]) {
      k.box('brushedSteel', (e * wide) / 2, Y - 3.1, z, wide + 0.9, 1.6, 1.3, { drip: 0.2 }, '');
      k.box('brushedSteel', e * 1.6, Y - 4.6, z, 1.7, 1.6, 1.2, {}, '');
      k.box('bronze', e * wide, Y - 3.3, z, 1.2, 0.2, 1.7, {}, '');
    }
  }
}
