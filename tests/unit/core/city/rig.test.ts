import { PerspectiveCamera } from 'three';
import { Rig } from '@core/city/halcyon/camera/rig';
import { makePose } from '@core/city/halcyon/camera/path-types';
import { expect, it } from 'vitest';

it('leans after the pointer, and not at all for less motion', () => {
  const rig = new Rig();
  const cam = new PerspectiveCamera(50, 1.6, 0.1, 5000);
  const pose = Object.assign(makePose(), { section: 1, flight: 0, within: 0 });
  rig.pointer(1, 0);
  for (let i = 0; i < 120; i++) rig.apply(cam, pose, i / 60, 1 / 60);
  expect(rig.lean).toBeGreaterThan(0.9);
  expect(rig.lean).toBeLessThanOrEqual(1);
  rig.calm = true;
  expect(rig.lean).toBe(0);
});

it('stands back from its place along its own gaze', () => {
  const rig = new Rig();
  rig.calm = true;
  const cam = new PerspectiveCamera(50, 1.6, 0.1, 5000);
  const pose = Object.assign(makePose(), { section: 0, flight: 0, within: 0 });
  pose.turn.set(0, Math.SQRT1_2, 0, Math.SQRT1_2); // looking along -x
  rig.apply(cam, pose, 0, 0);
  const here = cam.position.clone();
  rig.back = 190;
  rig.apply(cam, pose, 0, 0);
  expect(cam.position.x - here.x).toBeCloseTo(190, 0);
  expect(Math.abs(cam.position.y - here.y)).toBeLessThan(1);
});
