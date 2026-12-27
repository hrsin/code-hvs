import type { Vector3 } from 'three/webgpu';

/**
 * Builds one part of the city that the page's own route never shows, stopping at places to rest. It appears only once
 * it is whole, so a job that fails leaves nothing behind and can be done again.
 */
export type Job = () => Generator<void> | void;

interface Box {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}
/** Whether the camera, on the page's route, ever comes within `reach` metres of a box. */
export type Shown = (box: Box, reach: number) => boolean;

/** Metres the camera may be beside the points of its route: they lie 5 m apart, the hand sways and the camera glides on. */
const ASIDE = 40;

const apart = (v: number, min: number, max: number): number => Math.max(min - v, 0, v - max);

export const shownFrom =
  (route: readonly Pick<Vector3, 'x' | 'y' | 'z'>[]): Shown =>
  ({ min, max }, reach) =>
    route.some(
      (p) =>
        Math.hypot(apart(p.x, min.x, max.x), apart(p.y, min.y, max.y), apart(p.z, min.z, max.z)) <
        reach + ASIDE,
    );

/** Does a job now if the route shows the part, and keeps it for later otherwise. */
export function* nowOrLater(now: boolean, job: Job, later: Job[]): Generator<void> {
  if (now) yield* job() ?? [];
  else later.push(job);
}
