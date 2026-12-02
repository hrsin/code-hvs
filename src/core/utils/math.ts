// Shared by behaviors (magnetic, tilt) and the scene camera rig, so one tested source of truth.

/** Clamp `value` into [min, max]. Swapped bounds are tolerated. */
export function clamp(value: number, min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.min(hi, Math.max(lo, value));
}

/** Linear interpolation from `a` to `b` by `t` (not clamped). */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
