import type { P3 } from '../../kit';

/** Two long lights hung over the turntable: half their distance apart, height, half length, half width. The car's clear coat mirrors them. */
export const STRIP = { x: 2.1, y: 5.7, half: 3.4, wide: 0.19 } as const;

export const DECK = { at: [260, 96, 120], half: 13, arc: 6.4 } as const;

/** Which way the front panel lies from the turntable: straight behind the car as the visitor sees it. */
export const FRONT = Math.atan2(6.6, -4.6);

/** Height of the middle of the panels: their lower edge clears the car's rear wing as the visitor sees it, however the turntable stands. */
export const PANEL = 2.68;

/** Mouths of the deck's steam pipes, for the plumes (life/steam.ts). */
export const DECK_VENTS: readonly { p: P3; r: number; rise: number }[] = [
  { p: [249.4, 97.6, 130.6], r: 0.35, rise: 7 },
  { p: [271.8, 95.2, 133.6], r: 0.5, rise: 12 },
  { p: [246.6, 93, 112], r: 0.6, rise: 14 },
];

export const H = DECK.half;

export const ROOF = 9.2;
