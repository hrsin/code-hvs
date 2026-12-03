/**
 * Text-safe framing (Brief §7.2, phase 06 T9). Waypoints name a `focus` point (what the shot is
 * about); this module aims the camera so the focus lands where the DOM text is not:
 * - wide screens (aspect ≥ 1): text holds the left third, so the focus sits right of centre;
 * - portrait (aspect < 1): text sits on top, so the focus is centred lower, and the vertical fov
 *   widens (capped) so a phone still sees a useful slice of the city.
 * Pure (three's math only); the runtime re-frames on resize.
 */
import { MathUtils, Vector3 } from 'three';
import type { Waypoint } from './types';

export type FrameLayout = 'wide' | 'portrait';

/** Where the focus should land, in normalised device coordinates (−1…1, y up). */
export const FRAME_NDC: Readonly<Record<FrameLayout, readonly [number, number]>> = {
  wide: [0.33, -0.05],
  portrait: [0, -0.3],
};
/** Portrait fov: widen so the horizontal view is about `PORTRAIT_SPAN`× the height span. */
const PORTRAIT_SPAN = 0.75;
const MAX_PORTRAIT_FOV = 75;

export const layoutFor = (aspect: number): FrameLayout => (aspect >= 1 ? 'wide' : 'portrait');

export function framedFov(fov: number, aspect: number): number {
  if (layoutFor(aspect) === 'wide') return fov;
  const half = MathUtils.degToRad(fov / 2);
  const widened = MathUtils.radToDeg(2 * Math.atan(Math.tan(half) * (PORTRAIT_SPAN / aspect)));
  return Math.min(MAX_PORTRAIT_FOV, Math.max(fov, widened));
}

const UP = new Vector3(0, 1, 0);

/**
 * The waypoint with `target` and `fov` adjusted for this aspect. Waypoints without `focus`, or
 * with `frame: 'center'`, only get the portrait fov.
 */
export function frameWaypoint(wp: Waypoint, aspect: number): Waypoint {
  const layout = layoutFor(aspect);
  const fov = framedFov(wp.fov, aspect);
  if (!wp.focus || wp.frame === 'center') return { ...wp, fov };
  const [nx, ny] = wp.frame?.[layout] ?? FRAME_NDC[layout];
  const p = new Vector3(...wp.position);
  const f = new Vector3(...wp.focus);
  const dist = f.distanceTo(p);
  const tanV = Math.tan(MathUtils.degToRad(fov / 2));
  const tanH = tanV * aspect;
  // Turn the view so the focus appears at (nx, ny): aim at the focus, then step the aim point
  // the other way along the camera's right/up. Two passes absorb the basis change.
  const dir = f.clone().sub(p).normalize();
  const fwd = dir.clone();
  const right = new Vector3();
  const up = new Vector3();
  for (let i = 0; i < 2; i++) {
    right.crossVectors(fwd, UP).normalize();
    up.crossVectors(right, fwd).normalize();
    // In the current basis, where does the focus sit? Correct toward the wanted offset.
    const depth = dir.dot(fwd);
    const cx = dir.dot(right) / depth / tanH;
    const cy = dir.dot(up) / depth / tanV;
    fwd
      .addScaledVector(right, (cx - nx) * tanH)
      .addScaledVector(up, (cy - ny) * tanV)
      .normalize();
  }
  const target = p.clone().addScaledVector(fwd, dist);
  return { ...wp, fov, target: [target.x, target.y, target.z] };
}
