// Small helpers the matrix key is built from. Pure: a frame depends only on its state, never on Math.random.
export const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 0 → 1 as t goes from a to a + d, clamped */
export const seg = (t: number, a: number, d: number) => cl((t - a) / d);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** quartic in-out */
export const eq = (x: number) => (x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2);
/** fixed hash of up to three integers → [0, 1] */
export const hsh = (a: number, b: number, c = 0) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
/** Park–Miller generator from a fixed seed, for the rain columns' speeds */
export const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
