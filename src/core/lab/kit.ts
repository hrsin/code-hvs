/**
 * Geometry for the lab's dot charts (framework-free): how many dots a value lights, and where the
 * line and its dot grid sit in a fixed viewBox. Missing or broken numbers draw as nothing, never NaN.
 */

const safe = (n: number | null): number => (n !== null && Number.isFinite(n) && n > 0 ? n : 0);

/** Dots lit for `value` out of `slots`, as a share of `max`. 0 when there is nothing to compare. */
export function litCount(value: number, max: number, slots: number): number {
  const m = safe(max);
  if (m === 0 || slots <= 0) return 0;
  return Math.min(slots, Math.round((safe(value) / m) * slots));
}

/** The largest finite value, or 0. */
export const maxOf = (values: readonly (number | null)[]): number =>
  values.reduce<number>((m, v) => Math.max(m, safe(v)), 0);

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
  /** Room beside the first and last points, when it differs from `pad` (labels under them). */
  padX?: number;
  cols: number;
  rows: number;
}

export type XY = [number, number];

export interface LineGeometry {
  /** Each point's [x, y] in viewBox units; null where the value was not recorded. */
  points: (XY | null)[];
  /** Each point's x, recorded or not (where a tooltip for a gap sits). */
  xs: number[];
  /** SVG path data: one run per stretch of recorded values, broken at each gap. */
  path: string;
  /** The background grid; `under` dots sit below the line (never in a gap). */
  dots: { x: number; y: number; under: boolean }[];
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Runs of consecutive recorded points; a lone point gets a zero-length stroke, drawn as a dot. */
export function pathOf(points: readonly (XY | null)[]): string {
  const runs: XY[][] = [[]];
  for (const p of points) {
    if (p) runs[runs.length - 1]!.push(p);
    else if (runs[runs.length - 1]!.length > 0) runs.push([]);
  }
  return runs
    .filter((r) => r.length > 0)
    .map((r) =>
      r.length === 1
        ? `M${r[0]![0]} ${r[0]![1]} h0`
        : `M${r.map(([x, y]) => `${x} ${y}`).join(' L')}`,
    )
    .join(' ');
}

export function lineGeometry(values: readonly (number | null)[], box: LineBox): LineGeometry {
  const { width: w, height: h, pad, cols, rows } = box;
  const side = box.padX ?? pad;
  const max = maxOf(values);
  const span = h - 2 * pad;
  const n = values.length;
  const xAt = (i: number) => (n < 2 ? w / 2 : side + (i * (w - 2 * side)) / (n - 1));
  const yAt = (v: number) => (max === 0 ? h - pad : h - pad - (safe(v) / max) * span);
  const points = values.map((v, i): XY | null =>
    v === null || !Number.isFinite(v) ? null : [round(xAt(i)), round(yAt(v))],
  );

  // The line's height at x, by straight interpolation; Infinity (nothing under) in a gap.
  const lineY = (x: number): number => {
    if (n === 1) return points[0]?.[1] ?? Infinity;
    if (x < side || x > w - side) return Infinity; // beside the line, nothing is under it
    const step = (w - 2 * side) / (n - 1);
    const i = Math.max(0, Math.min(n - 2, Math.floor((x - side) / step)));
    const a = points[i];
    const b = points[i + 1];
    const t = Math.max(0, Math.min(1, (x - xAt(i)) / step));
    if (a && b) return a[1] + (b[1] - a[1]) * t;
    if (a && t === 0) return a[1];
    if (b && t === 1) return b[1];
    return Infinity;
  };

  const dots: LineGeometry['dots'] = [];
  for (let c = 0; c < cols; c++) {
    const x = round(pad + (c * (w - 2 * pad)) / Math.max(1, cols - 1));
    const top = n > 0 && max > 0 ? lineY(x) : Infinity;
    for (let r = 0; r < rows; r++) {
      const y = round(pad + (r * span) / Math.max(1, rows - 1));
      dots.push({ x, y, under: y >= top });
    }
  }
  return { points, xs: values.map((_, i) => round(xAt(i))), path: pathOf(points), dots };
}
