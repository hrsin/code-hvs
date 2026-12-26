import { Geo, type PO } from './geo';
import { ALU, BLK, bolt, GOLD, HV, type P3, spring, STL } from './pieces';
import { wheel } from './wheel';

/**
 * The E16, a Formula Student electric race car at true scale: 2.95 m long, nose towards -z, wheels on y = 0.
 * Ported from the owner's earlier model, then given mirrors, louvres, tyre valves, brake ducts, more fasteners and a tow eye.
 */
export const CAR = { wheelbase: 1.55, front: -0.8, rear: 0.75, track: 0.62, r: 0.235 };

/** The four wheels with uprights, arms, rods, dampers and springs. */
export function corners(g: Geo, s: Geo): void {
  // ---- suspension corners
  for (const [x, z] of [
    [-1, CAR.front],
    [1, CAR.front],
    [-1, CAR.rear],
    [1, CAR.rear],
  ] as [number, number][]) {
    g.push(x * CAR.track, CAR.r, z, x < 0 ? Math.PI : 0);
    wheel(g);
    g.pop();
    const F = z < 0;
    const u = x * 0.545;
    const ct = x * (F ? 0.13 : 0.19);
    const cb = x * (F ? 0.125 : 0.185);
    const yT = F ? 0.295 : 0.33;
    const yB = F ? 0.155 : 0.15;
    const dz = F ? 0.16 : 0.15;
    const AR: PO = { color: 0x151617, rough: 0.35, metal: 0.2, tex: 7 };
    for (const q of [-dz, dz]) {
      s.bar([u, 0.315, z], [ct, yT + 0.02, z + q], 0.0085, AR, 8);
      s.bar([u, 0.15, z], [cb, yB, z + q * 1.15], 0.0095, AR, 8);
      s.sphere(0.012, ct, yT + 0.02, z + q, ALU, 8, 6);
      s.sphere(0.012, cb, yB, z + q * 1.15, ALU, 8, 6);
    }
    s.sphere(0.013, u, 0.315, z, ALU, 8, 6);
    s.sphere(0.013, u, 0.15, z, ALU, 8, 6);
    s.box(0.03, 0.21, 0.075, x * 0.55, 0.235, z, ALU);
    s.box(0.05, 0.075, 0.045, x * 0.575, 0.255, z + (F ? 0.092 : -0.092), {
      color: 0xc9992c,
      rough: 0.35,
      metal: 0.6,
    });
    s.bar(
      [u, 0.16, z + 0.01],
      F ? [x * 0.13, 0.475, z + 0.02] : [x * 0.2, 0.5, z - 0.06],
      0.008,
      STL,
      8,
    );
    s.bar([u, 0.24, z + (F ? 0.07 : 0.09)], [x * 0.17, 0.26, z + (F ? 0.1 : 0.12)], 0.0065, STL, 7);
    s.tube(
      [
        [x * 0.56, 0.25, z + 0.06],
        [x * 0.42, 0.34, z + 0.1],
        [x * 0.2, 0.34, z + 0.14],
      ],
      0.004,
      BLK,
      14,
      5,
    );
    if (F) {
      s.extrude(
        [
          [0, 0],
          [0.05, 0.012],
          [0.022, 0.05],
        ],
        0.012,
        x * 0.115 - 0.02,
        0.462,
        z + 0.02,
        ALU,
      );
      const A: P3 = [x * 0.075, 0.497, z + 0.03];
      const B: P3 = [x * 0.075, 0.565, z + 0.3];
      s.bar(A, B, 0.0085, STL, 10);
      s.bar(
        [A[0], A[1] + 0.018, A[2] + 0.07],
        [B[0], B[1] + 0.0, B[2]],
        0.0155,
        { color: 0x1b1c1e, rough: 0.3, metal: 0.5 },
        12,
      );
      spring(
        s,
        [A[0], A[1] + 0.006, A[2] + 0.025],
        [A[0], A[1] + 0.047, A[2] + 0.185],
        0.024,
        6,
        0.0042,
        GOLD,
      );
      s.cyl(0.026, 0.026, 0.007, 16, A[0], A[1] + 0.047, A[2] + 0.19, {
        ...GOLD,
        rx: Math.PI / 2 - 0.25,
      });
    } else {
      const A: P3 = [x * 0.09, 0.53, z - 0.02];
      const B: P3 = [x * 0.09, 0.42, z + 0.26];
      s.bar(A, B, 0.013, { color: 0x1b1c1e, rough: 0.3, metal: 0.5 }, 12);
      spring(
        s,
        [A[0], A[1] - 0.01, A[2] + 0.03],
        [A[0], A[1] - 0.075, A[2] + 0.19],
        0.024,
        6,
        0.0042,
        GOLD,
      );
      s.bar([x * 0.2, 0.23, z], [x * 0.52, 0.235, z], 0.012, STL, 10);
    }
  }
}

/** Battery box, high voltage cables and motor behind the seat. */
export function accumulator(b: Geo): void {
  // ---- accumulator behind the seat
  b.box(0.42, 0.25, 0.24, 0, 0.27, 0.62, { color: 0x2b2e31, rough: 0.45, metal: 0.3, tex: 6 });
  for (let i = 0; i < 7; i++) b.box(0.43, 0.008, 0.012, 0, 0.17 + i * 0.033, 0.742, ALU);
  b.box(0.44, 0.012, 0.26, 0, 0.4, 0.62, ALU);
  for (const x of [-0.2, 0.2]) for (const z of [0.51, 0.73]) bolt(b, x, 0.41, z, {}, 0.008);
  b.box(0.09, 0.09, 0.002, 0, 0.29, 0.7435, { color: 0xffd21a, rough: 0.5 });
  b.tube(
    [
      [0.12, 0.41, 0.58],
      [0.14, 0.47, 0.64],
      [0.12, 0.44, 0.8],
      [0.05, 0.32, 0.92],
    ],
    0.011,
    HV,
    20,
    8,
  );
  b.tube(
    [
      [0.07, 0.41, 0.58],
      [0.09, 0.48, 0.66],
      [0.07, 0.45, 0.82],
      [0.0, 0.32, 0.92],
    ],
    0.011,
    HV,
    20,
    8,
  );
  b.cyl(0.095, 0.095, 0.2, 24, 0, 0.25, 0.95, {
    color: 0x8d9094,
    rough: 0.35,
    metal: 0.8,
    rz: Math.PI / 2,
  });
  for (let i = 0; i < 9; i++) {
    b.torus(0.097, 0.0025, -0.08 + i * 0.02, 0.25, 0.95, { ...ALU, ry: Math.PI / 2 }, 4, 26);
  }
}

/** The wiring. */
export function loom(e: Geo): void {
  // ---- loom
  for (const [p, r] of [
    [
      [
        [0.1, 0.3, 0.36],
        [0.23, 0.2, 0.2],
        [0.24, 0.16, -0.1],
        [0.15, 0.2, -0.5],
        [0.06, 0.24, -0.95],
      ],
      0.008,
    ],
    [
      [
        [0.1, 0.3, 0.36],
        [0.24, 0.23, 0.18],
        [0.25, 0.2, -0.12],
        [0.14, 0.3, -0.45],
      ],
      0.005,
    ],
    [
      [
        [0.12, 0.35, 0.42],
        [0.2, 0.46, 0.6],
        [0.14, 0.42, 0.85],
      ],
      0.006,
    ],
    [
      [
        [-0.02, 0.33, 0.36],
        [-0.22, 0.24, 0.2],
        [-0.24, 0.2, -0.1],
      ],
      0.005,
    ],
  ] as [P3[], number][]) {
    e.tube(p, r, { color: 0x0f1011, rough: 0.7 }, 26, 6);
  }
}
