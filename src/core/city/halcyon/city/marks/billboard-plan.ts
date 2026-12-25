import type { P3 } from '../kit';

/** Radius of the glass about the tower's middle; the tower's own columns end six metres behind it. `w` is measured round the curve. */
export const RIBBON = { r: 47, panel: 27.6, gap: 1.5, h: 43, y: 246, heading: 5.6 } as const;

/** Pixels of one panel. Drawn once; everything that moves is done in the shader. */
export const W = 1024;

export const H = 1596;

/** Metres from the glass at which its words pass from the ordinary picture into the sharp one. */
export const READ = [210, 260] as const;

/** Amber, cyan and rose, in the order of the roles. The colour stays in the core of the light. */
export const HUES: readonly P3[] = [
  [1, 0.5, 0.12],
  [0.1, 0.82, 0.95],
  [1, 0.2, 0.42],
];

export const AMBER: P3 = [1, 0.5, 0.12];

export const css = (c: P3): string =>
  `rgb(${c.map((v) => Math.round(255 * Math.min(1, v * 0.82 + 0.2))).join(' ')})`;
