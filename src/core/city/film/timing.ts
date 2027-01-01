/** How the film of the city is laid out in time, against the page's scroll. It was recorded from the scene itself: each stop for some seconds, then the whole flight to the next. */
import type { Spot } from '../place';
import {
  isRoll,
  PACE,
  ROLES,
  ROLL_TIME,
  settled,
  standAt,
  standOf,
  STANDS,
  travelTimes,
} from '../halcyon/camera/holds';
import { locate } from '../halcyon/camera/locate';

/** Seconds of the film for each flight, as in public/halcyon/paths. A test compares them with the paths. */
export const FLIGHTS = [6, 9.2, 11.4, 23.6] as const;
/** Seconds for a role at Experience, standing still. */
const ROLE = 3.5;
/** Seconds for each place where the page rests (STANDS in holds.ts): Arrival, every role, Projects, Skills, Contact. */
export const RESTS: readonly number[] = [
  4,
  ...Array.from({ length: ROLES }, () => ROLE),
  ...[4.5, 3.5, 4.5],
];
/** Seconds of the film between stand `k` and the next: a turn of the thread, or a flight. */
export const LEGS: readonly number[] = RESTS.slice(1).map((_, k) =>
  isRoll(k) ? ROLL_TIME : FLIGHTS[STANDS[k]!.section]!,
);
/** Seconds each flight takes the visitor: a faster one is the same film, played faster. */
export const TRAVEL = travelTimes(FLIGHTS);
/** `tall`: for phones held upright. `wide`: for computers (a trial, ADR-136). The seconds are the same in both. */
export type FilmCut = 'tall' | 'wide';
/** Width over height of the picture. */
const SHAPE: Readonly<Record<FilmCut, number>> = { tall: 9 / 16, wide: 16 / 9 };

/** The first and last second of the film's stand `k`. */
export function restRange(k: number): [number, number] {
  let from = 0;
  for (let i = 0; i < k; i++) from += RESTS[i]! + LEGS[i]!;
  return [from, from + RESTS[k]!];
}
/** Where the visit ends. After it come the turns of the thread once more, backwards, because a video cannot be played backwards: from the oldest role to the one before it, and so on up. */
const END = restRange(STANDS.length - 1)[1];
const FIRST = standOf(1);
/** The second at which the thread begins to turn back from stand `k + 1` to stand `k`. */
const backFrom = (k: number): number => END + (FIRST + ROLES - 2 - k) * ROLL_TIME;
/** A moment more after the last turn: a video that has ended starts again from the beginning when it is asked to play. */
const TAIL = 0.3;
export const LENGTH = END + (ROLES - 1) * ROLL_TIME + TAIL;

/** How far along the scroll lies between stand `k` and the next, 0 to 1. */
const between = (T: number, k: number): number =>
  (T - STANDS[k]!.to) / (STANDS[k + 1]!.from - STANDS[k]!.to);

/** Which part of the film belongs to a place on the scroll: one moment of a flight or a turn, or a whole stand, which plays by itself. `back`: the page is on its way up. */
export function filmAt(T: number, back = false): [number, number] {
  const near = standAt(T);
  const s = STANDS[near]!;
  if (T >= s.from && T <= s.to) return restRange(near);
  const k = T > s.to ? near : near - 1;
  if (!STANDS[k] || !STANDS[k + 1]) return restRange(near);
  const u = between(T, k);
  const at = back && isRoll(k) ? backFrom(k) + (1 - u) * ROLL_TIME : restRange(k)[1] + u * LEGS[k]!;
  return [at, at];
}

/** Is the thread between two roles at this place? */
export const isTurning = (T: number): boolean => settled(T) !== T;

/** Where the scroll stood when a second of the film was recorded: `filmAt`, the other way round. */
export function scrollAt(sec: number): number {
  const way = (k: number, u: number): number =>
    STANDS[k]!.to + (STANDS[k + 1]!.from - STANDS[k]!.to) * u;
  if (sec >= END) {
    const n = Math.min(ROLES - 2, Math.floor((sec - END) / ROLL_TIME));
    if (n < 0) return STANDS[STANDS.length - 1]!.rest; // a single role never turns
    return way(FIRST + ROLES - 2 - n, 1 - Math.min(1, (sec - END) / ROLL_TIME - n));
  }
  for (let k = 0; ; k++) {
    const end = restRange(k)[1];
    if (sec < end || k === STANDS.length - 1) return STANDS[k]!.rest;
    const u = (sec - end) / LEGS[k]!;
    if (u < 1) return way(k, u);
  }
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
    2: { x: 0.3528, y: 0.3637, w: 0.3057, h: 0.2931 },
    4: { x: -0.7118, y: -0.2069, w: 0.5577, h: 0.7615 },
  },
  wide: {
    2: { x: 0.6082, y: 0.4646, w: 0.1454, h: 0.4538 },
    4: { x: 0.0485, y: -0.1779, w: 0.2625, h: 0.9869 },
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
