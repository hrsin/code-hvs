import type { Design } from './design-parts';
import type { Skin } from './facade-parts';
import type { P3 } from './kit';
import { facade } from './facade';

/** Upright wall around any closed outline (counter-clockwise from above), as facade runs or plain skin. */
export function around(
  k: Parameters<Design>[0],
  pts: readonly (readonly [number, number])[],
  /** Where the wall begins; for a wall with gates, by side. */
  from: number | ((side: number) => number),
  y1: number,
  S: Skin,
  p: Parameters<Design>[1],
  plain = false,
): void {
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (w < 0.05) return;
    const y0 = typeof from === 'number' ? from : from(i);
    const r: P3 = [(b[0] - a[0]) / w, 0, (b[1] - a[1]) / w];
    const n: P3 = [-r[2], 0, r[0]];
    const R = { o: [a[0], 0, a[1]] as P3, r, n, w, y0, y1, corner: 0.01 };
    if (plain) k.wall('solid', [a[0], y0, a[1]], r, n, w, y1 - y0, { surf: S.trim, u0: i * w });
    else facade(k, R, S, p.lod, p.rng);
  });
}

export const cap = (
  k: Parameters<Design>[0],
  pts: readonly (readonly [number, number])[],
  y: number,
  surf: Skin['wall'],
) => {
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    k.quad('solid', [0, y, 0], [a[0], y, a[1]], [b[0], y, b[1]], [0, y, 0], [0, 1, 0], { surf });
  });
};

/** Rectangle with round corners of radius r. */
export const roundRect = (w: number, d: number, r: number, seg: number): [number, number][] => {
  const o: [number, number][] = [];
  for (const [cx, cz, a] of [
    [w / 2 - r, d / 2 - r, Math.PI / 2],
    [w / 2 - r, -d / 2 + r, 0],
    [-w / 2 + r, -d / 2 + r, -Math.PI / 2],
    [-w / 2 + r, d / 2 - r, -Math.PI],
  ] as const) {
    for (let i = 0; i <= seg; i++) {
      const t = a - (i / seg) * (Math.PI / 2);
      o.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]);
    }
  }
  return o;
};

export const circle = (r: number, n: number, x = 0, z = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = -(i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
