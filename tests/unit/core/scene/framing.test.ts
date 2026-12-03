import { FRAME_NDC, frameWaypoint, framedFov, layoutFor } from '@core/scene/framing';
import { WAYPOINTS } from '@core/scene/waypoints';
import type { Waypoint } from '@core/scene/types';
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

/** Where `point` lands on screen for a camera placed at this (framed) waypoint. */
function project(wp: Waypoint, aspect: number, point: readonly number[]) {
  const cam = new PerspectiveCamera(wp.fov, aspect, 0.1, 5000);
  cam.position.set(...wp.position);
  cam.lookAt(...wp.target);
  cam.updateMatrixWorld();
  return new Vector3(point[0], point[1], point[2]).project(cam);
}

const shot: Waypoint = {
  name: 'hero',
  position: [0, 2, 8],
  target: [0, 2, -40],
  focus: [6, 3, -30],
  fov: 50,
};

describe('framing', () => {
  it('classifies layouts and widens the fov only on portrait (capped)', () => {
    expect(layoutFor(16 / 9)).toBe('wide');
    expect(layoutFor(390 / 844)).toBe('portrait');
    expect(framedFov(50, 1.6)).toBe(50);
    expect(framedFov(50, 0.46)).toBeGreaterThan(60);
    expect(framedFov(50, 0.2)).toBe(75);
  });

  it.each([
    ['wide', 1440 / 900],
    ['portrait', 390 / 844],
  ] as const)('puts the focus on its %s screen spot', (layout, aspect) => {
    const framed = frameWaypoint(shot, aspect);
    const ndc = project(framed, aspect, shot.focus!);
    expect(ndc.x).toBeCloseTo(FRAME_NDC[layout][0], 1);
    expect(ndc.y).toBeCloseTo(FRAME_NDC[layout][1], 1);
    expect(ndc.z).toBeLessThan(1); // in front of the camera
  });

  it('honours per-waypoint overrides and center', () => {
    const custom = frameWaypoint({ ...shot, frame: { wide: [-0.2, 0.1] } }, 1.6);
    const ndc = project(custom, 1.6, shot.focus!);
    expect(ndc.x).toBeCloseTo(-0.2, 1);
    expect(ndc.y).toBeCloseTo(0.1, 1);
    expect(frameWaypoint({ ...shot, frame: 'center' }, 1.6).target).toEqual(shot.target);
  });

  it('every shipped waypoint keeps its focus on screen at desktop and phone sizes', () => {
    for (const wp of Object.values(WAYPOINTS)) {
      if (!wp.focus) continue;
      for (const aspect of [1440 / 900, 390 / 844]) {
        const ndc = project(frameWaypoint(wp, aspect), aspect, wp.focus);
        expect(Math.abs(ndc.x), `${wp.name} @${aspect.toFixed(2)}`).toBeLessThan(0.8);
        expect(Math.abs(ndc.y), `${wp.name} @${aspect.toFixed(2)}`).toBeLessThan(0.8);
        expect(ndc.z).toBeLessThan(1);
      }
    }
  });
});
