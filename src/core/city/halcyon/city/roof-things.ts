import type { Kit, P3 } from './kit';
import type { Surf } from './surfaces';

/** Riveted timber tank on legs, with hoops, cone and ladder. */
export function waterTank(k: Kit, x: number, y: number, z: number, r: number): void {
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    k.box('darkSteel', x + a * r * 0.68, y, z + b * r * 0.68, 0.24, r * 1.5, 0.24);
  }
  for (const s of [-1, 1]) {
    k.box('darkSteel', x, y + r * 0.7, z + s * r * 0.68, r * 1.36, 0.14, 0.14, {}, '');
    k.box('darkSteel', x + s * r * 0.68, y + r * 0.7, z, 0.14, 0.14, r * 1.36, {}, '');
  }
  const b = y + r * 1.5;
  k.box('timber', x, b, z, r * 2, 0.22, r * 2, {}, '');
  k.lathe(
    'timber',
    x,
    z,
    [
      [r, b + 0.22],
      [r, b + r * 2.2],
    ],
    22,
    { drip: 0.3, base: 0 },
  );
  for (const h of [0.12, 0.4, 0.68, 0.94]) {
    k.lathe(
      'darkSteel',
      x,
      z,
      [
        [r, b + r * 2.2 * h],
        [r + 0.05, b + r * 2.2 * h],
        [r + 0.05, b + r * 2.2 * h + 0.1],
        [r, b + r * 2.2 * h + 0.1],
      ],
      22,
    );
  }
  k.lathe(
    'galvanised',
    x,
    z,
    [
      [r * 1.08, b + r * 2.18],
      [r * 1.08, b + r * 2.24],
      [r * 0.5, b + r * 2.75],
      [0.05, b + r * 3.05],
    ],
    22,
  );
  for (const s of [-0.22, 0.22]) k.box('darkSteel', x + s, y, z + r + 0.18, 0.05, r * 3.6, 0.05);
  for (let i = 0; i < r * 9; i++) {
    k.box('darkSteel', x, y + 0.3 + i * 0.4, z + r + 0.18, 0.44, 0.04, 0.04, {}, 'tb');
  }
}

/** Cooling plant: louvred casing on skids with fans on top. */
export function plant(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  fans = 2,
): void {
  k.box('darkSteel', x, y, z, w * 0.94, 0.3, d * 0.94);
  k.box('galvanised', x, y + 0.3, z, w, h, d, { drip: 0.1, base: 0 });
  for (let i = 1; i < h / 0.24 - 1; i++) {
    for (const s of [-1, 1]) {
      k.box(
        'galvanised',
        x,
        y + 0.3 + i * 0.24,
        z + s * (d / 2 + 0.04),
        w * 0.84,
        0.05,
        0.12,
        {},
        '',
      );
    }
  }
  for (let i = 0; i < fans; i++) {
    const X = x + ((i + 0.5) / fans - 0.5) * w;
    const r = Math.min(w / fans, d) * 0.36;
    k.lathe(
      'darkSteel',
      X,
      z,
      [
        [r, y + h + 0.3],
        [r, y + h + 0.75],
        [r * 0.9, y + h + 0.75],
        [r * 0.9, y + h + 0.45],
        [0.05, y + h + 0.45],
      ],
      16,
    );
    for (let b = 0; b < 4; b++) {
      const back = k.at(X, 0, z, (b * Math.PI) / 4);
      k.box('galvanised', 0, y + h + 0.6, 0, r * 1.8, 0.05, 0.12, {}, '');
      back();
    }
  }
}

export function skylight(k: Kit, x: number, y: number, z: number, w: number, d: number): void {
  k.box('kerb', x, y, z, w, 0.6, d);
  const Y = y + 0.6;
  const H = d * 0.42;
  const l = Math.hypot(d / 2, H);
  const ny = d / 2 / l;
  const nz = H / l;
  for (const s of [1, -1]) {
    const a: P3 = [x - (w / 2) * s, Y, z + (d / 2) * s];
    const b: P3 = [x + (w / 2) * s, Y, z + (d / 2) * s];
    k.quad(
      'lamp',
      a,
      b,
      [x + (w / 2) * s, Y + H, z],
      [x - (w / 2) * s, Y + H, z],
      [0, ny, nz * s],
      { relief: 4 },
    );
    const n = Math.round(w / 0.9);
    for (let i = 0; i <= n; i++) {
      const X = x + (i / n - 0.5) * w;
      k.quad(
        'solid',
        [X - 0.05 * s, Y, z + (d / 2 + 0.06) * s],
        [X + 0.05 * s, Y, z + (d / 2 + 0.06) * s],
        [X + 0.05 * s, Y + H + 0.08, z],
        [X - 0.05 * s, Y + H + 0.08, z],
        [0, ny, nz * s],
        { surf: 'greenSteel' },
      );
    }
  }
  k.box('greenSteel', x, Y + H, z, w + 0.2, 0.14, 0.24);
}

/** A run of pipe along the roof on little sleepers. */
export function duct(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  r: number,
  surf: Surf = 'galvanised',
): void {
  const al = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const L = al ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  k.box(surf, cx, y + 0.35, cz, al ? L : r * 2, r * 2, al ? r * 2 : L, { base: 0 }, '');
  for (let i = 0; i <= L / 2.6; i++) {
    const t = i * 2.6 - L / 2;
    k.box(
      'darkSteel',
      cx + (al ? t : 0),
      y,
      cz + (al ? 0 : t),
      al ? 0.16 : r * 2.6,
      0.36,
      al ? r * 2.6 : 0.16,
    );
  }
}
