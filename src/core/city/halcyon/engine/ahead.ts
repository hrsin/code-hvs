/**
 * What the camera will see next. Free of three.js, so that it can be tested without a city.
 *
 * All the camera's paths are laid end to end on one line of seconds, the way: the arrival before 0, then the flights one
 * after another, with each stop a single point between two of them.
 */

/** Something is in the picture from one second of the way to another. */
export interface Span {
  item: number;
  from: number;
  to: number;
}

/** A place on the way where the camera is, or may soon be, and which way it goes on from there. */
export interface Start {
  at: number;
  dir: 1 | -1;
  /** Seconds before it could be there at the earliest: what is less likely waits longer. */
  wait: number;
}

/** What the camera is doing. */
export interface Course {
  at: number;
  dir: 1 | -1;
  /** The stop it is being cut to, through a dark moment, or -1. */
  cut: number;
  /** It rests at a stop, so any of them may be asked for next. */
  resting: boolean;
}

/** Seconds it takes to turn round in flight, and to ask for another stop. */
const TURN = 1;
const ASK = 4;

/**
 * Every place the camera may be flying from, the surest first. `stops` is where each stop lies on the way and `landings`
 * where its approach begins after a cut.
 */
export function startsOf(c: Course, landings: readonly number[]): Start[] {
  const cut = landings[c.cut];
  const out: Start[] =
    cut === undefined
      ? [
          { at: c.at, dir: c.dir, wait: 0 },
          { at: c.at, dir: c.dir === 1 ? -1 : 1, wait: TURN },
        ]
      : [{ at: cut, dir: 1, wait: 0 }];
  // while it flies, a jump is as likely as it was, but there is less time for what is not on this flight
  const ask = c.resting ? ASK : 2 * ASK;
  landings.forEach((at, i) => {
    if (i !== c.cut) out.push({ at, dir: 1, wait: ask });
  });
  return out;
}

/** Seconds until a span can be in the picture, at the earliest; Infinity if it is behind. */
export function until(s: Span, { at, dir, wait }: Start): number {
  const behind = dir === 1 ? s.to < at : s.from > at;
  if (behind) return Infinity;
  return wait + Math.max(0, dir === 1 ? s.from - at : at - s.to);
}

/** The items that can come into the picture, the soonest first. `done` leaves out what is ready. */
export function soonest(
  spans: readonly Span[],
  starts: readonly Start[],
  done: (item: number) => boolean,
): number[] {
  const best = new Map<number, number>();
  for (const s of spans) {
    if (done(s.item)) continue;
    for (const f of starts) {
      const t = until(s, f);
      if (t < (best.get(s.item) ?? Infinity)) best.set(s.item, t);
    }
  }
  return [...best].sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([i]) => i);
}

/** Joins what was seen at single moments into spans, each reaching one moment further at both ends. */
export class Spans {
  readonly list: Span[] = [];
  private open = new Map<number, Span>();
  constructor(private step: number) {}
  /** `seen` are the items in the picture at `at`. The moments must come in order. */
  add(at: number, seen: Iterable<number>): void {
    const next = new Map<number, Span>();
    for (const item of seen) {
      let s = this.open.get(item);
      if (!s) this.list.push((s = { item, from: at - this.step, to: at }));
      s.to = at + this.step;
      next.set(item, s);
    }
    this.open = next;
  }
}

/**
 * How much may be prepared in one frame: a number of meshes, or some milliseconds of that work on a slow machine,
 * whichever comes first. One piece may run over, or a large one would never have its turn.
 */
export class Budget {
  private meshes = 0;
  private ms = 0;
  constructor(private now: () => number = () => performance.now()) {}
  open(meshes: number, ms: number): void {
    this.meshes = meshes;
    this.ms = ms;
  }
  /** Does a piece of this many meshes, if there is room for it. Only the work itself is timed, not the frame round it. */
  spend(meshes: number, work: () => void): boolean {
    if (this.meshes <= 0 || this.ms <= 0) return false;
    const from = this.now();
    work();
    this.meshes -= meshes;
    this.ms -= this.now() - from;
    return true;
  }
}

/** Cuts a list into pieces of at most `most`, as even as they can be and in the same order. */
export function pieces<X>(list: readonly X[], most: number): X[][] {
  const n = Math.max(1, Math.ceil(list.length / most));
  const size = list.length / n;
  return Array.from({ length: n }, (_, i) =>
    list.slice(Math.round(i * size), Math.round((i + 1) * size)),
  );
}
