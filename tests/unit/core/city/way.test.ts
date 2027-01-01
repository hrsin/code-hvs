/** The camera's paths as one line of the visitor's seconds: what is recorded next is judged by it (ADR-132). */
import { PerspectiveCamera } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FLIGHT, LANDING, starts, travelTimes } from '@core/city/halcyon/camera/holds';
import type { Path } from '@core/city/halcyon/camera/path';
import type { Pose } from '@core/city/halcyon/camera/path-types';
import { Timeline } from '@core/city/halcyon/camera/timeline';
import { wayOf } from '@core/city/halcyon/camera/way';

/** A path along x, a metre for each of its own seconds, from `x`. */
const path = (x: number, duration: number): Path =>
  ({
    duration,
    at: (s: number, p: Pose) => {
      p.pos.set(x + s, 0, 0);
      p.turn.identity();
      return p;
    },
  }) as unknown as Path;

const DRAWN = [10, 12, 14, 20];
const flights = DRAWN.map((d, i) =>
  path(
    DRAWN.slice(0, i).reduce((a, b) => a + b, 0),
    d,
  ),
);
const line = Object.assign(Object.create(Timeline.prototype) as Timeline, {
  flights,
  seconds: travelTimes(DRAWN),
});
/** The page's place, a share of the way along flight `i`. */
const during = (i: number, u: number): number => starts[i * 2 + 1]! + FLIGHT[i]! * u;

describe('the way', () => {
  const way = wayOf(null, line, false);
  it('counts each flight at the pace it is flown', () => {
    const before = 10 + 12 / 1.75 + 14;
    expect(line.stop(4)).toBeCloseTo(before + 10);
    expect(way.to).toBe(line.stop(4));
    expect(line.along(during(3, 0.5))).toBeCloseTo(before + 5);
  });
  it('begins an approach after a cut where the page does', () => {
    expect(way.landings[4]).toBeCloseTo(way.to - LANDING);
  });
  it('has the camera where the page has it', () => {
    const cam = new PerspectiveCamera(50, 1.6);
    const pose = { pos: cam.position.clone(), turn: cam.quaternion.clone(), fov: 50, shift: 0 };
    for (const i of [0, 1, 2, 3]) {
      for (const u of [0.1, 0.5, 0.9]) {
        way.at(line.along(during(i, u)), cam);
        line.at(during(i, u), pose as unknown as Pose);
        expect(cam.position.x, `${i} at ${u}`).toBeCloseTo(pose.pos.x, 0);
      }
    }
  });
});
