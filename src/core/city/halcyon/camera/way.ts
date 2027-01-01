import type { PerspectiveCamera } from 'three/webgpu';
import type { Way } from '../engine/prepare';
import { landing } from './holds';
import type { Path } from './path';
import { makePose } from './path-types';
import { Rig } from './rig';
import type { Timeline } from './timeline';

/** The arrival, which ends at 0, and the flights after it, as one line of the visitor's seconds. `still`: every stop is reached by a cut straight to it. */
export function wayOf(arrival: Path | null, line: Timeline, still: boolean): Way {
  const rig = new Rig();
  rig.calm = true;
  const pose = Object.assign(makePose(), { section: 0, flight: 0, within: 0 });
  const stops = [...line.flights, null].map((_, i) => line.stop(i));
  return {
    from: arrival ? -arrival.duration : 0,
    to: stops[stops.length - 1]!,
    landings: stops.map((s, i) =>
      still || !i ? s : Math.max(stops[i - 1]!, s - landing(line.seconds[i - 1]!)),
    ),
    at(s: number, cam: PerspectiveCamera): void {
      if (s < 0 && arrival) {
        arrival.at(s + arrival.duration, pose);
        pose.section = pose.flight = 0;
      } else {
        let i = 0;
        while (i < line.flights.length - 1 && s > stops[i + 1]!) i++;
        const u = (s - stops[i]!) / line.seconds[i]!;
        line.flights[i]!.at(u * line.flights[i]!.duration, pose);
        pose.flight = Math.max(1e-6, u);
        pose.section = u > 0.5 ? i + 1 : i;
      }
      rig.cut(pose.section);
      rig.apply(cam, pose, 0, 0);
    },
  };
}
