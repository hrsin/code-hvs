import { SECTIONS, type SectionId } from '../sections';
import { loadPath, type Path } from './path';
import type { Finder, Pose } from './path-types';
import { FLIGHT, HOLD, starts, TOTAL } from './holds';
export const FLIGHTS = [
  'hero-experience',
  'experience-projects',
  'projects-skills',
  'skills-contact',
] as const;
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

/** Turns page scroll into a camera. A stop is one still view; the rig adds the slow drift, so a flight can begin and end in it without a seam. */
export class Timeline {
  private constructor(readonly flights: readonly Path[]) {}
  static async load(find?: Finder): Promise<Timeline> {
    return new Timeline(await Promise.all(FLIGHTS.map((f) => loadPath(f, find))));
  }
  locate(T: number): Spot & { index: number; u: number; moving: boolean } {
    T = Math.min(TOTAL, Math.max(0, T));
    let k = starts.length - 1;
    while (k > 0 && T < starts[k]!) k--;
    const index = k >> 1;
    const hold = k % 2 === 0;
    const u = (T - starts[k]!) / (hold ? HOLD[index]! : FLIGHT[index]!);
    const section = hold ? index : index + (u > 0.5 ? 1 : 0);
    // text leaves in the first second and is back while the camera is still gliding in
    const sec = hold ? 0 : this.flights[index]!.duration;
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
  /** Where a place on the timeline lies when the flights follow one another without their stops, in seconds. */
  seconds(T: number): number {
    const { index, u, moving } = this.locate(T);
    const before = this.stop(index);
    return moving ? before + u * this.flights[index]!.duration : before;
  }
  /** Where stop `i` lies on the same line. */
  stop(i: number): number {
    return this.flights.slice(0, i).reduce((a, f) => a + f.duration, 0);
  }
  at(T: number, out: Pose): Pose & Spot {
    const p = this.locate(T);
    if (p.moving) this.flights[p.index]!.at(p.u * this.flights[p.index]!.duration, out);
    else this.rest(p.index, out);
    return Object.assign(out, {
      section: p.section,
      id: p.id,
      flight: p.flight,
      reading: p.reading,
      within: p.within,
    });
  }
  /** The exact pose of a stop: the end of the flight before it, or the start of the one after. */
  rest(i: number, out: Pose): Pose {
    return i === 0
      ? this.flights[0]!.at(0, out)
      : this.flights[i - 1]!.at(this.flights[i - 1]!.duration, out);
  }
}
