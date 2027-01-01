/** How the film of the city keeps to the page's scroll, and where things stand in its picture. */
import type { Spot } from '../place';
import type { FilmCut } from './clips';

/** ms in which a loop and a way melt into each other, and a loop into one somewhere else. */
export const MELT_MS = 200;
export const JUMP_MS = 300;
/** Seconds before the end of a way at which the next loop takes over, so that both move while they melt. */
export const LAP = MELT_MS / 1000;

/** What a way's clip should do now to be where the scroll is. */
export type Order = { rate: number } | { to: number };
/** Further off than this, playing faster or slower would be seen, or take too long. */
const LOST = 0.7;

/** `now`: the clip's own second. `at`: the one that belongs to the scroll. */
export function steer(now: number, at: number): Order {
  const late = at - now;
  if (Math.abs(late) > LOST) return { to: at };
  return { rate: Math.abs(late) < 0.04 ? 1 : Math.min(1.5, Math.max(0.6, 1 + late * 1.5)) };
}

/** Seconds of a way in which the words of the section left behind go out, and after which the next ones are there. */
const OUT = 0.4;
const IN = [0.6, 1.1] as const;
/**
 * The words do not wait for the flight: `u` of it, 0 to 1, in `seconds`, nor for its pictures, if it has `waited` seconds for
 * them. `next`: they are those of the place ahead.
 */
export function wordsAt(
  u: number,
  seconds: number,
  waited = 0,
): { next: boolean; reading: number } {
  const t = u * seconds + waited;
  if (t < IN[0]) return { next: false, reading: Math.max(0, 1 - t / OUT) };
  return { next: true, reading: Math.min(1, (t - IN[0]) / (IN[1] - IN[0])) };
}

/** Width over height of the picture. */
export const SHAPE: Readonly<Record<FilmCut, number>> = { tall: 9 / 16, wide: 16 / 9 };

/** Where the things stand in the picture that the page's plates go by (halcyon/engine/spots.ts), as shares of it. */
const SPOTS: Readonly<Record<FilmCut, Readonly<Record<number, Spot>>>> = {
  tall: {
    2: { x: 0.3498, y: 0.3661, w: 0.3072, h: 0.2983 },
    4: { x: -0.7298, y: -0.2144, w: 0.5671, h: 0.7734 },
  },
  wide: {
    2: { x: 0.6068, y: 0.4681, w: 0.1461, h: 0.4624 },
    4: { x: 0.0397, y: -0.1857, w: 0.2672, h: 1.0019 },
  },
};

/** The same in pixels of a page of `w` by `h`, which the picture covers. */
export function spotIn(section: number, w: number, h: number, cut: FilmCut = 'tall'): Spot | null {
  const s = SPOTS[cut][section];
  if (!s) return null;
  const wide = Math.max(w, h * SHAPE[cut]);
  const high = wide / SHAPE[cut];
  return {
    x: s.x * wide + (w - wide) / 2,
    y: s.y * high + (h - high) / 2,
    w: s.w * wide,
    h: s.h * high,
  };
}
