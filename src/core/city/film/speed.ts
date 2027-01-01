/** Is a computer fast enough to fly through the live city? Judged from the frames it draws at the stop it stands at (ADR-137, ADR-147). */

/** Milliseconds: a typical frame may take the first (30 frames a second), and nineteen in twenty the second. */
export const TYPICAL = 34;
export const WORST = 51;
/** Slower than this, one lower step of resolution after another would take too long to save it. */
const HOPELESS = 90;
/** Frames left out first: a city that was just built still settles. */
const FIRST = 6;
const FRAMES = 40;
/** How often it is judged: meanwhile the governor lowers the resolution. */
const TRIES = 5;
/** And how often at its lowest settings. */
const LAST = 2;

export interface Verdict {
  typical: number;
  /** Nineteen frames in twenty are at least this quick. */
  slow: number;
  pass: boolean;
}

const at = (sorted: readonly number[], share: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? Infinity;

/** `frames`: the milliseconds each one took. */
export function judge(frames: readonly number[]): Verdict {
  const sorted = [...frames].sort((a, b) => a - b);
  const typical = at(sorted, 0.5);
  const slow = at(sorted, 0.95);
  return { typical, slow, pass: typical <= TYPICAL && slow <= WORST };
}

/** Milliseconds of each frame, or null for one that says nothing (the tab was away). */
export type Clock = () => Promise<number | null>;

/** Fast enough within so many tries? One that is far too slow is soon seen. `tell` hears of each try. */
async function passes(next: Clock, tries: number, tell: () => void): Promise<boolean> {
  for (let i = 0; i < FIRST; i++) await next();
  for (let t = 0; t < tries; t++) {
    const frames: number[] = [];
    while (frames.length < FRAMES) {
      const ms = await next();
      if (ms !== null) frames.push(ms);
      if (frames.length === 8 && judge(frames).typical > HOPELESS) return false;
    }
    if (judge(frames).pass) return true;
    tell();
  }
  return false;
}

/**
 * `easiest` takes the city down to its lowest settings at once, and is asked for only when it was too slow so far: what
 * counts is whether it is fast enough there. Without it the city is judged as it is, once. `tell`: how much of the trial
 * is over, 0 to 1.
 */
export async function fastEnough(
  next: Clock,
  easiest?: () => void,
  tell: (share: number) => void = () => {},
): Promise<boolean> {
  const all = easiest ? TRIES + LAST : 1;
  let n = 0;
  const step = (): void => tell(++n / all);
  if (await passes(next, easiest ? TRIES : 1, step)) return true;
  if (!easiest) return false;
  easiest();
  n = TRIES;
  return passes(next, LAST, step);
}
