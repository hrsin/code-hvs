/** How long the page is and where its stops lie, in screens of scroll. Free of three.js, so that a page can lay itself out before the city has been downloaded. */
/** How many roles the thread at Experience carries: the newest this many. Everything that steps through them is worked out from here. */
export const ROLES = 3;
/** Screens given to one role while it stands in the middle, and to the turn that brings the next. */
const ROLE = 0.5;
const ROLL = 0.9;
/** Seconds the thread takes to turn from one role to the next. */
export const ROLL_TIME = 1.7;
/** Screens of page scroll given to each stop and to each flight after it. */
export const HOLD = [1.0, ROLES * ROLE + (ROLES - 1) * ROLL, 1.5, 1.3, 1.7] as const;
export const FLIGHT = [1.8, 2.2, 2.4, 2.6] as const;
/** How many times faster than its path was drawn each flight is flown. At 1 the way to Projects takes 9.2 s and the long one to Contact 23.6 s. */
export const PACE = [1, 1.75, 1, 2] as const;
/** Seconds the visitor spends on each flight, from the seconds of its path. */
export const travelTimes = (seconds: readonly number[]): number[] =>
  seconds.map((s, i) => s / PACE[i]!);
export const starts: number[] = [];
{
  let a = 0;
  HOLD.forEach((h, i) => {
    starts.push(a);
    a += h;
    if (i < FLIGHT.length) {
      starts.push(a);
      a += FLIGHT[i]!;
    }
  });
}
export const TOTAL = HOLD.reduce((a, b) => a + b, 0) + FLIGHT.reduce((a, b) => a + b, 0);
/** Seconds of an incoming flight that are played after a cut: enough to glide in and land. */
export const LANDING = 3.6;
/** The same for a flight of this many seconds: of a short one a part, or the cut would be followed by nearly all of it. */
export const landing = (seconds: number): number => Math.min(LANDING, seconds * 0.6);
/** Where section `i` begins and ends, in screens. */
export const holdRange = (i: number): [number, number] => [
  starts[i * 2]!,
  starts[i * 2]! + HOLD[i]!,
];

/** A place where the page comes to rest: a section, or one role of Experience. */
export interface Stand {
  section: number;
  /** Which role stands in the middle, the newest first; 0 at the other sections. */
  role: number;
  from: number;
  to: number;
  rest: number;
}
/** The section whose stop is made of several stands. */
const EXPERIENCE = 1;
export const STANDS: readonly Stand[] = HOLD.flatMap((_, section): Stand[] => {
  const [from, to] = holdRange(section);
  if (section !== EXPERIENCE)
    return [{ section, role: 0, from, to, rest: from + (section ? HOLD[section]! * 0.4 : 0) }];
  return Array.from({ length: ROLES }, (_, role) => {
    const a = from + role * (ROLE + ROLL);
    return { section, role, from: a, to: a + ROLE, rest: a + ROLE * 0.4 };
  });
});
/** The first stand of a section. */
export const standOf = (section: number): number =>
  Math.max(
    0,
    STANDS.findIndex((s) => s.section === section),
  );
export const holdRest = (i: number): number => STANDS[standOf(i)]!.rest;
/** The stand that a place on the scroll is in, or nearest to. */
export function standAt(T: number): number {
  let best = 0;
  let d = 1e9;
  STANDS.forEach((s, i) => {
    const e = Math.max(s.from - T, T - s.to, 0);
    if (e < d) {
      d = e;
      best = i;
    }
  });
  return best;
}
/** Does the way from stand `k` to the next stay within one section? Then the thread turns and nobody flies. */
export const isRoll = (k: number): boolean => STANDS[k]?.section === STANDS[k + 1]?.section;

/** Heavy: it gathers way slowly and is set down slowly. */
const ease = (u: number): number => u * u * u * (u * (6 * u - 15) + 10);
/** Which role stands in the middle at a place on the scroll, and between two of them how far the thread has turned. The city, its film and the recorder of that film all ask here. */
export function roleAt(T: number): number {
  const first = standOf(EXPERIENCE);
  const at = (T - STANDS[first]!.from) / (ROLE + ROLL);
  const whole = Math.min(ROLES - 1, Math.max(0, Math.floor(at)));
  const u = ((at - whole) * (ROLE + ROLL) - ROLE) / ROLL;
  return Math.min(ROLES - 1, whole + ease(Math.min(1, Math.max(0, u))));
}
/** The same place, but never between two roles: for people who asked for less motion, who see the nearer one. */
export function settled(T: number): number {
  const k = standAt(T);
  const s = STANDS[k]!;
  if (T < s.from && k && isRoll(k - 1)) return s.from;
  return T > s.to && isRoll(k) ? s.to : T;
}
