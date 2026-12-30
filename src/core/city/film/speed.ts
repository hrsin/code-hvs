/** Is a computer fast enough to fly through the live city? Judged from frames drawn out of sight (ADR-136). */

/** Milliseconds: a typical frame may take the first, and nineteen in twenty the second. */
export const TYPICAL = 20;
export const WORST = 33;

export interface Verdict {
  typical: number;
  /** Nineteen frames in twenty are at least this quick. */
  slow: number;
  pass: boolean;
}

const at = (sorted: readonly number[], share: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? Infinity;

/** `views`: the milliseconds of each view's frames. The heaviest view decides what is typical, not the average of all. */
export function judge(views: readonly (readonly number[])[]): Verdict {
  const middles = views.map((v) =>
    at(
      [...v].sort((a, b) => a - b),
      0.5,
    ),
  );
  const typical = middles.length ? Math.max(...middles) : Infinity;
  const slow = at(
    views.flat().sort((a, b) => a - b),
    0.95,
  );
  return { typical, slow, pass: typical <= TYPICAL && slow <= WORST };
}

/** Counts the moments in which the page stood still, from the times between its frames. */
export class Hitches {
  frames = 0;
  /** Gaps of more than 50 ms: three frames missed. */
  long = 0;
  worst = 0;
  add(ms: number): void {
    this.frames++;
    if (ms > 50) this.long++;
    this.worst = Math.max(this.worst, ms);
  }
}
