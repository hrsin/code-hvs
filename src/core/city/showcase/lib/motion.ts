// The easing curves of the projects' drawings.

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** 0 → 1 as t goes from a to b, clamped */
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const easeOut = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

/** s of a drawing's own time by which everything on it has settled */
export const SETTLED = 3;
