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
