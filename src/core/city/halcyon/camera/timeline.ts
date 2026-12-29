import { loadPath, type Path } from './path';
import type { Finder, Pose } from './path-types';
import { travelTimes } from './holds';
import { locate, type Located, type Spot } from './locate';
export type { Spot };
export const FLIGHTS = [
  'hero-experience',
  'experience-projects',
  'projects-skills',
  'skills-contact',
] as const;
/** Turns page scroll into a camera. A stop is one still view; the rig adds the slow drift, so a flight can begin and end in it without a seam. */
export class Timeline {
  /** Seconds each flight takes the visitor. */
  readonly seconds: readonly number[];
  private constructor(readonly flights: readonly Path[]) {
    this.seconds = travelTimes(flights.map((f) => f.duration));
  }
  static async load(find?: Finder): Promise<Timeline> {
    return new Timeline(await Promise.all(FLIGHTS.map((f) => loadPath(f, find))));
  }
  locate(T: number): Located {
    return locate(T, this.seconds);
  }
  /** Where a place on the timeline lies when the flights follow one another without their stops, in the visitor's seconds. */
  along(T: number): number {
    const { index, u, moving } = this.locate(T);
    const before = this.stop(index);
    return moving ? before + u * this.seconds[index]! : before;
  }
  /** Where stop `i` lies on the same line. */
  stop(i: number): number {
    return this.seconds.slice(0, i).reduce((a, s) => a + s, 0);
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
