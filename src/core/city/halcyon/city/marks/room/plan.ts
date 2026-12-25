import type { P3 } from '../../kit';

/** Where the room's own axes begin: x east, z south, floor at 0. */
export const ROOM_AT: P3 = [-310, 468, -245.5];

/** The bars of the window toward the Herald. */
export const BARS = [-5.45, -2.9, -0.35, 2.15] as const;

/** The pane at the page's left edge, two from the one the Herald stands in: the page opens its form there. */
export const PANE = { x0: BARS[1], x1: BARS[2], z: -4.46, h: 6.4 } as const;
