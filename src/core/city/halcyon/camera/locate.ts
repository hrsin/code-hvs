/** Where a place on the page's scroll lies among the stops and flights. Free of three.js, so that the film of the city (../../film) can ask the same. */
import { SECTIONS, type SectionId } from '../sections';
import { FLIGHT, HOLD, starts, TOTAL } from './holds';

export interface Spot {
  /** Nearest section. */
  section: number;
  id: SectionId;
  /** 0 in a stop, 0..1 along a flight. */
  flight: number;
  /** 1 while text for `section` should be readable. */
  reading: number;
  /** 0..1 through a stop. */
  within: number;
}
export type Located = Spot & { index: number; u: number; moving: boolean };

/** `seconds`: how long each flight takes the visitor (`travelTimes`). */
export function locate(T: number, seconds: readonly number[]): Located {
  T = Math.min(TOTAL, Math.max(0, T));
  let k = starts.length - 1;
  while (k > 0 && T < starts[k]!) k--;
  const index = k >> 1;
  const hold = k % 2 === 0;
  const u = (T - starts[k]!) / (hold ? HOLD[index]! : FLIGHT[index]!);
  const section = hold ? index : index + (u > 0.5 ? 1 : 0);
  // text leaves in the first second and is back while the camera is still gliding in
  const sec = hold ? 0 : seconds[index]!;
  const reading = hold
    ? 1
    : u < 0.5
      ? 1 - Math.min(1, (u * sec) / 0.9)
      : Math.min(1, Math.max(0, 1 - ((1 - u) * sec - 0.5) / 1.1));
  return {
    index,
    u,
    moving: !hold,
    section,
    id: SECTIONS[section]!,
    flight: hold ? 0 : Math.max(1e-6, u),
    reading,
    within: hold ? u : 0,
  };
}
