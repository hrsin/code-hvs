import { Geo } from './geo';
import { ALU, BLK, bolt, CF, type P2, STL, superE, WRAP } from './pieces';

/** Ten sections from nose to tail, open round the cockpit, with a trim along the opening. */
export function monocoque(c: Geo): void {
  // ---- monocoque: ten superellipse sections, open round the cockpit
  const S = (z: number, w: number, y0: number, y1: number, ex: number) => ({
    z,
    p: superE(w, y0, y1, ex),
  });
  c.loft(
    [
      S(-1.36, 0.03, 0.17, 0.215, 2),
      S(-1.33, 0.07, 0.15, 0.25, 2.2),
      S(-1.22, 0.105, 0.13, 0.31, 2.5),
      S(-1.0, 0.14, 0.115, 0.39, 2.8),
      S(-0.8, 0.165, 0.105, 0.455, 3),
      S(-0.55, 0.2, 0.095, 0.535, 3.1),
      S(-0.32, 0.24, 0.085, 0.605, 3.1),
      S(-0.2, 0.262, 0.08, 0.622, 3.1),
    ],
    WRAP,
  );
  const U_ = (z: number, w: number, y0: number, y1: number, top: number, t = 0.022) => {
    const o = superE(w, y0, y1, 3.3, 72).filter((p) => p[1] <= top);
    o.sort((p, q) => {
      const A = Math.atan2(p[1] - (y0 + y1) / 2, p[0]);
      const B = Math.atan2(q[1] - (y0 + y1) / 2, q[0]);
      const n = (x: number) => (x > Math.PI / 2 ? x - 2 * Math.PI : x);
      return n(B) - n(A);
    });
    const n = 22;
    const pick = (arr: P2[]) =>
      Array.from({ length: n }, (_, i) => {
        const f = (i / (n - 1)) * (arr.length - 1);
        const k = Math.floor(f);
        const u = f - k;
        const p = arr[k]!;
        const q = arr[Math.min(arr.length - 1, k + 1)]!;
        return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] as P2;
      });
    const out = pick(o);
    const inn = out
      .map(([x, y]) => [x * (1 - t / w), y0 + t + (y - y0) * ((top - y0 - t) / (top - y0))] as P2)
      .reverse();
    return { z, p: [...out, ...inn].reverse() };
  };
  c.loft(
    [
      U_(-0.2, 0.262, 0.08, 0.622, 0.6),
      U_(-0.05, 0.285, 0.08, 0.63, 0.56),
      U_(0.12, 0.3, 0.08, 0.64, 0.545),
      U_(0.3, 0.305, 0.08, 0.65, 0.575),
      U_(0.42, 0.3, 0.082, 0.66, 0.62),
    ],
    WRAP,
  );
  c.loft(
    [
      S(0.42, 0.3, 0.082, 0.655, 3.2),
      S(0.56, 0.285, 0.09, 0.64, 3),
      S(0.8, 0.235, 0.105, 0.52, 2.8),
      S(1.0, 0.17, 0.125, 0.42, 2.6),
      S(1.14, 0.115, 0.15, 0.33, 2.4),
    ],
    WRAP,
  );
  c.tube(
    [
      [-0.262, 0.605, -0.19],
      [-0.275, 0.572, -0.05],
      [-0.287, 0.555, 0.12],
      [-0.285, 0.59, 0.32],
      [-0.24, 0.655, 0.42],
    ],
    0.012,
    BLK,
    24,
    6,
  );
  c.tube(
    [
      [0.262, 0.605, -0.19],
      [0.275, 0.572, -0.05],
      [0.287, 0.555, 0.12],
      [0.285, 0.59, 0.32],
      [0.24, 0.655, 0.42],
    ],
    0.012,
    BLK,
    24,
    6,
  );
}

/** Seat, headrest, harness, steering wheel and dash. */
export function cockpit(c: Geo): void {
  // seat, headrest, harness, wheel, dash
  c.loft(
    [
      { z: -0.12, p: superE(0.2, 0.12, 0.17, 3, 20) },
      { z: 0.08, p: superE(0.215, 0.115, 0.19, 3, 20) },
      { z: 0.2, p: superE(0.215, 0.13, 0.3, 3, 20) },
      { z: 0.32, p: superE(0.21, 0.24, 0.5, 3, 20) },
      { z: 0.4, p: superE(0.18, 0.42, 0.62, 3, 20) },
    ],
    { color: 0x17181a, rough: 0.9, tex: 9 },
  );
  c.box(0.2, 0.17, 0.07, 0, 0.735, 0.4, { color: 0x1a1b1d, rough: 0.95, tex: 9 });
  for (const x of [-0.075, 0.075]) {
    c.tube(
      [
        [x * 0.8, 0.66, 0.39],
        [x, 0.545, 0.29],
        [x * 1.05, 0.36, 0.19],
        [x * 0.3, 0.27, 0.08],
      ],
      0.018,
      { color: 0xb3202a, rough: 0.8, tex: 9 },
      12,
      4,
    );
    c.box(0.045, 0.03, 0.008, x * 1.03, 0.44, 0.215, ALU);
    c.tube(
      [
        [x * 2.6, 0.24, 0.16],
        [x * 1.2, 0.27, 0.1],
        [0, 0.275, 0.07],
      ],
      0.016,
      { color: 0xb3202a, rough: 0.8, tex: 9 },
      8,
      4,
    );
  }
  c.cyl(0.028, 0.028, 0.016, 10, 0, 0.282, 0.068, ALU);
  c.push(0, 0.535, -0.12, 0, -0.42);
  c.torus(0.105, 0.013, 0, 0, 0, { color: 0x151617, rough: 0.85 }, 8, 30, Math.PI * 2);
  c.box(0.19, 0.085, 0.022, 0, 0, 0, CF);
  c.box(0.085, 0.045, 0.006, 0, 0.012, 0.014, { color: 0x64d8ff, glow: 0.8 });
  for (const x of [-0.07, 0.07]) {
    for (const y of [-0.02, 0.02]) {
      c.cyl(0.007, 0.007, 0.01, 8, x, y, 0.014, {
        color: x < 0 ? 0xff3a2a : 0x3ad86a,
        rough: 0.3,
        rx: Math.PI / 2,
      });
    }
  }
  c.pop();
  c.bar([0, 0.53, -0.14], [0, 0.4, -0.55], 0.011, STL);
}

/** Main and front roll hoops with their stays. */
export function hoops(c: Geo): void {
  // roll hoops
  const hoop = (z: number, w: number, y0: number, y1: number, r: number) =>
    c.tube(
      [
        [-w, y0, z],
        [-w * 1.0, (y0 + y1) / 2, z],
        [-w * 0.86, y1 - 0.07, z],
        [-w * 0.5, y1, z],
        [w * 0.5, y1, z],
        [w * 0.86, y1 - 0.07, z],
        [w * 1.0, (y0 + y1) / 2, z],
        [w, y0, z],
      ],
      r,
      { color: 0x121314, rough: 0.38, metal: 0.3 },
      44,
      10,
    );
  hoop(0.45, 0.255, 0.3, 1.13, 0.0135);
  hoop(-0.19, 0.19, 0.4, 0.715, 0.0125);
  for (const x of [-1, 1]) {
    c.bar(
      [x * 0.2, 1.06, 0.455],
      [x * 0.17, 0.5, 0.83],
      0.0125,
      { color: 0x121314, rough: 0.38, metal: 0.3 },
      10,
    );
    c.bar([x * 0.24, 0.72, 0.45], [x * 0.1, 0.72, 0.45], 0.009, STL);
    bolt(c, x * 0.17, 0.51, 0.83);
  }
  c.bar([-0.24, 0.72, 0.45], [0.24, 0.72, 0.45], 0.011, { color: 0x121314, rough: 0.38 });
  c.box(0.03, 0.05, 0.03, 0, 1.155, 0.45, { color: 0xff8a00, glow: 1.2 });
}

/** Sidepods with finned intakes. */
export function sidepods(c: Geo): void {
  // sidepods with finned intakes
  for (const x of [-1, 1]) {
    const T = (z: number, w: number, y0: number, y1: number, cx: number) => ({
      z,
      p: superE(w, y0, y1, 3.6, 26).map(([u, v]) => [u + x * cx, v] as P2),
    });
    c.loft(
      [
        T(-0.02, 0.135, 0.11, 0.4, 0.425),
        T(0.12, 0.145, 0.1, 0.42, 0.43),
        T(0.38, 0.14, 0.1, 0.4, 0.42),
        T(0.62, 0.09, 0.11, 0.3, 0.37),
        T(0.74, 0.04, 0.13, 0.22, 0.32),
      ],
      WRAP,
    );
    c.box(0.225, 0.225, 0.02, x * 0.425, 0.255, -0.024, BLK);
    for (let i = 0; i < 9; i++) {
      c.box(0.215, 0.0045, 0.03, x * 0.425, 0.16 + i * 0.024, -0.038, ALU);
    }
    for (let i = 0; i < 4; i++) {
      c.box(0.004, 0.215, 0.026, x * (0.34 + i * 0.055), 0.255, -0.036, BLK);
    }
    for (let i = 0; i < 4; i++) {
      c.box(0.1, 0.005, 0.03, x * 0.45, 0.405 - i * 0.012, 0.3 + i * 0.06, BLK);
    }
  }
  for (let i = 0; i < 9; i++) {
    for (const x of [-1, 1]) {
      bolt(c, x * (0.268 + 0.002 * i), 0.34, -0.17 + i * 0.075, { rz: Math.PI / 2 }, 0.0055);
    }
  }
}
