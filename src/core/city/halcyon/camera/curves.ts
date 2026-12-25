/** Smooth curve through values that never overshoots them (Fritsch and Carlson). The slope is zero at both ends. */
export function monotone(x: readonly number[], y: readonly number[]): (v: number) => number {
  const n = x.length;
  if (n === 1) return () => y[0]!;
  const d = Array.from(
    { length: n - 1 },
    (_, i) => (y[i + 1]! - y[i]!) / Math.max(1e-6, x[i + 1]! - x[i]!),
  );
  const m = y.map((_, i) =>
    i === 0 || i === n - 1 || d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2,
  );
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i]! / d[i]!;
    const b = m[i + 1]! / d[i]!;
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      m[i] = k * a * d[i]!;
      m[i + 1] = k * b * d[i]!;
    }
  }
  return (v) => {
    if (v <= x[0]!) return y[0]!;
    if (v >= x[n - 1]!) return y[n - 1]!;
    let i = 0;
    while (i < n - 2 && v > x[i + 1]!) i++;
    const h = x[i + 1]! - x[i]!;
    const t = (v - x[i]!) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      y[i]! * (2 * t3 - 3 * t2 + 1) +
      h * m[i]! * (t3 - 2 * t2 + t) +
      y[i + 1]! * (3 * t2 - 2 * t3) +
      h * m[i + 1]! * (t3 - t2)
    );
  };
}

/** Samples a second at which a path is worked out in advance. */
export const RATE = 60;

export const swell = (u: number): number => u * u * u * (u * (6 * u - 15) + 10);

/** Averages a track with a bell curve that narrows to nothing at both ends, so the first and last poses stay exact. */
export function soften(track: Float64Array[], seconds: number): void {
  const n = track[0]!.length;
  const copy = track.map((c) => c.slice());
  for (let i = 1; i < n - 1; i++) {
    const s = Math.min(seconds * RATE, Math.min(i, n - 1 - i) / 2.4);
    const reach = Math.min(Math.ceil(s * 2.4), i, n - 1 - i);
    if (s < 0.3) continue;
    let w = 0;
    const sum = track.map(() => 0);
    for (let k = -reach; k <= reach; k++) {
      const g = Math.exp(-0.5 * (k / s) ** 2);
      w += g;
      copy.forEach((c, j) => {
        sum[j]! += c[i + k]! * g;
      });
    }
    track.forEach((c, j) => {
      c[i] = sum[j]! / w;
    });
  }
}
