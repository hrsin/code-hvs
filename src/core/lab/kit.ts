/**
 * Geometry for the lab's dot charts (framework-free): how many dots a value lights, and where the
 * line and its dot grid sit in a fixed viewBox. Missing or broken numbers draw as nothing, never NaN.
 */

const safe = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Dots lit for `value` out of `slots`, as a share of `max`. 0 when there is nothing to compare. */
export function litCount(value: number, max: number, slots: number): number {
  const m = safe(max);
  if (m === 0 || slots <= 0) return 0;
  return Math.min(slots, Math.round((safe(value) / m) * slots));
}

/** The largest finite value, or 0. */
export const maxOf = (values: readonly number[]): number =>
  values.reduce((m, v) => Math.max(m, safe(v)), 0);

/** "Harshvardhan Singh" → "HS": the owner's tile in the lab menu. */
export const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 3);

export interface LineBox {
  width: number;
  height: number;
  pad: number;
  cols: number;
  rows: number;
}

export interface LineGeometry {
  /** Each point's [x, y] in viewBox units. */
  points: [number, number][];
  /** SVG path data through the points; empty when there are none. */
  path: string;
  /** The background grid; `under` dots sit below the line. */
  dots: { x: number; y: number; under: boolean }[];
}

const round = (n: number) => Math.round(n * 10) / 10;

export function lineGeometry(values: readonly number[], box: LineBox): LineGeometry {
  const { width: w, height: h, pad, cols, rows } = box;
  const max = maxOf(values);
  const span = h - 2 * pad;
  const xAt = (i: number, n: number) => (n < 2 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1));
  const yAt = (v: number) => (max === 0 ? h - pad : h - pad - (safe(v) / max) * span);
  const points = values.map((v, i): [number, number] => [
    round(xAt(i, values.length)),
    round(yAt(v)),
  ]);
  const path = points.length > 0 ? `M${points.map(([x, y]) => `${x} ${y}`).join(' L')}` : '';

  // The line's height at any x, by straight interpolation between its points.
  const lineY = (x: number): number => {
    if (points.length === 0) return h - pad;
    if (points.length === 1) return points[0]![1];
    const step = (w - 2 * pad) / (points.length - 1);
    const i = Math.max(0, Math.min(points.length - 2, Math.floor((x - pad) / step)));
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[i + 1]!;
    const t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
    return y0 + (y1 - y0) * t;
  };

  const dots: LineGeometry['dots'] = [];
  for (let c = 0; c < cols; c++) {
    const x = round(pad + (c * (w - 2 * pad)) / Math.max(1, cols - 1));
    const top = lineY(x);
    for (let r = 0; r < rows; r++) {
      const y = round(pad + (r * span) / Math.max(1, rows - 1));
      dots.push({ x, y, under: points.length > 0 && max > 0 && y >= top });
    }
  }
  return { points, path, dots };
}
