import type { P3 } from '../kit';

/** One pane to a role. `r` is the glass's distance from the tower's middle, clear of the columns and the collar of its lowest drum; `w` is measured round the curve, `y` is the middle of the pane in front. */
export const PANE = { r: 53, w: 40, h: 40, y: 250 } as const;

/**
 * The roles hang on a screw thread round the tower, the newest highest and each older one this much further round and
 * lower. Turned and lifted together, the thread runs along itself: whatever part of it is in front is always at `RAIL`.
 */
export const THREAD = { turn: (58 * Math.PI) / 180, fall: 18 } as const;

/** Height of the thread's rail in front: low enough that it clears the lower corner of the pane it carries. */
export const RAIL = PANE.y - PANE.h / 2 - 8;
/** Radius of the ring that marks the middle: the part of the thread across it is the time in view. It stands behind the rail, and shows above and below it. */
export const MARK = 3.5;
/** The word over it stands still, behind the panes, which pass in front of it. */
export const HEADING = { r: 50.8, y: 276, size: 6 } as const;

/** Pixels of one pane. Drawn once; everything that moves is done in the shader. */
export const W = 1280;
export const H = Math.round((W * PANE.h) / PANE.w);
/** Share of a pane's height, from below, that its moving picture takes. */
export const ART = 0.235;

/** Metres from the glass at which its words pass from the ordinary picture into the sharp one. */
export const READ = [210, 260] as const;

/** Amber, cyan and rose, in the order of the roles. The colour stays in the core of the light. */
export const HUES: readonly P3[] = [
  [1, 0.5, 0.12],
  [0.1, 0.82, 0.95],
  [1, 0.2, 0.42],
];
export const hueOf = (i: number): P3 => HUES[i % HUES.length]!;

export const AMBER: P3 = [1, 0.5, 0.12];

export const css = (c: P3): string =>
  `rgb(${c.map((v) => Math.round(255 * Math.min(1, v * 0.82 + 0.2))).join(' ')})`;
