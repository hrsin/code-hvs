/** Is a computer fast enough to fly through the live city? Judged from the frames it draws at the stop it stands at (ADR-137). */

/** Milliseconds: a typical frame may take the first (30 frames a second), and nineteen in twenty the second. */
export const TYPICAL = 34;
export const WORST = 51;
/** Slower than this, no lower resolution can save it. */
const HOPELESS = 90;
/** Frames left out first: a city that was just built still settles. */
const FIRST = 6;
const FRAMES = 40;
/** How often it is judged: meanwhile the governor lowers the resolution. */
const TRIES = 5;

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

/** `next` resolves with each frame's milliseconds, or null for one that says nothing (the tab was away). */
export async function fastEnough(
  next: () => Promise<number | null>,
  tries = TRIES,
): Promise<boolean> {
  for (let i = 0; i < FIRST; i++) await next();
  for (let t = 0; t < tries; t++) {
    const frames: number[] = [];
    while (frames.length < FRAMES) {
      const ms = await next();
      if (ms !== null) frames.push(ms);
      // far too slow is soon seen
      if (frames.length === 8 && judge(frames).typical > HOPELESS) return false;
    }
    if (judge(frames).pass) return true;
  }
  return false;
}

const KEY = 'hvs:too-slow-to-fly';
const DAYS = 30;
type Store = Pick<Storage, 'getItem' | 'setItem'> | null;

/** Flying was tried here and was too slow: for a month it is not offered again. */
export function keepSlow(store: Store, now = Date.now()): void {
  try {
    store?.setItem(KEY, String(now));
  } catch {
    /* not remembered */
  }
}
export function wasSlow(store: Store, now = Date.now()): boolean {
  try {
    const then = Number(store?.getItem(KEY) ?? 0);
    return then > 0 && now - then < DAYS * 864e5;
  } catch {
    return false;
  }
}
