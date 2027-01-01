/** How the film of the city is laid out in time, against the page's scroll. It was recorded from the scene itself: each stop for some seconds, then the whole flight to the next. */
import type { Spot } from '../place';
import { HOLD, PACE, travelTimes } from '../halcyon/camera/holds';
import { locate } from '../halcyon/camera/locate';

/** Seconds of the film for each flight, as in public/halcyon/paths, and for each stop. A test compares them with the paths. */
export const FLIGHTS = [6, 10.4, 11.4, 23.6] as const;
export const RESTS = [4, 3.5, 4.5, 3.5, 4.5] as const;
/** Seconds each flight takes the visitor: a faster one is the same film, played faster. */
export const TRAVEL = travelTimes(FLIGHTS);
/** `tall`: for phones held upright. `wide`: for computers (a trial, ADR-136). The seconds are the same in both. */
export type FilmCut = 'tall' | 'wide';
/** Width over height of the picture. */
const SHAPE: Readonly<Record<FilmCut, number>> = { tall: 9 / 16, wide: 16 / 9 };

/** The first and last second of the film's stop `i`. */
export function restRange(i: number): [number, number] {
  let from = 0;
  for (let k = 0; k < i; k++) from += RESTS[k]! + FLIGHTS[k]!;
  return [from, from + RESTS[i]!];
}
export const LENGTH = restRange(HOLD.length - 1)[1];

/** Which part of the film belongs to a place on the scroll: one moment of a flight, or a whole stop, which plays by itself. */
export function filmAt(T: number): [number, number] {
  const p = locate(T, TRAVEL);
  if (!p.moving) return restRange(p.index);
  const at = restRange(p.index)[1] + p.u * FLIGHTS[p.index]!;
  return [at, at];
}

/** How fast the film runs at a place on the scroll. */
export function paceAt(T: number): number {
  const p = locate(T, TRAVEL);
  return p.moving ? PACE[p.index]! : 1;
}

/** What a film should do now to be where the scroll is. */
export type Order = { do: 'play'; rate: number } | { do: 'pause' } | { do: 'seek'; to: number };

/** Behind by more than this, playing faster would take too long. */
const LOST = 1.6;
/** Nobody sees a tenth of a second. */
const NEAR = 0.12;

/** `now`: the film's own time. `moving`: the scroll is on its way forward, so the film should run, at `pace`. */
export function steer(now: number, [from, to]: [number, number], moving: boolean, pace = 1): Order {
  if (to > from) {
    if (now > to + NEAR || now < from - LOST) return { do: 'seek', to: from };
    return now < to - 0.05 ? { do: 'play', rate: 1 } : { do: 'pause' };
  }
  const late = from - now;
  if (late > LOST || late < -0.4) return { do: 'seek', to: from };
  if (!moving) {
    if (Math.abs(late) < NEAR) return { do: 'pause' };
    return late < 0 ? { do: 'seek', to: from } : { do: 'play', rate: 2 };
  }
  return {
    do: 'play',
    rate: Math.abs(late) < NEAR ? pace : Math.min(4, Math.max(0.5, pace + late * 2)),
  };
}

/** Where the things stand in the picture that the page's plates go by (halcyon/engine/spots.ts), as shares of it. */
const SPOTS: Readonly<Record<FilmCut, Readonly<Record<number, Spot>>>> = {
  tall: {
    2: { x: 0.3474, y: 0.3609, w: 0.3056, h: 0.2925 },
    4: { x: -0.7208, y: -0.207, w: 0.5625, h: 0.7654 },
  },
  wide: {
    2: { x: 0.6087, y: 0.467, w: 0.1454, h: 0.4558 },
    4: { x: 0.0505, y: -0.1765, w: 0.262, h: 0.9863 },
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
