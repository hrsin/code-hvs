import type { Look } from '@core/scene/cameraMath';
import { createLookInput } from '@core/scene/cameraInput';
import { createCameraRig } from '@core/scene/cameraRig';
import type { Waypoint } from '@core/scene/types';
import gsap from 'gsap';
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';

const A: Waypoint = { name: 'hero', position: [0, 2, 10], target: [0, 2, 0], fov: 50 };
const B: Waypoint = { name: 'projects', position: [10, 4, 0], target: [10, 4, -10], fov: 40 };
const C: Waypoint = { name: 'experience', position: [20, 2, 10], target: [20, 0, 0], fov: 60 };

function rigWith(look: Look, reducedMotion = false) {
  const camera = new PerspectiveCamera();
  const input = { target: () => look, dispose: vi.fn() };
  const rig = createCameraRig(camera, { start: A, reducedMotion, input });
  return { camera, rig, input };
}

const forward = (cam: PerspectiveCamera) => cam.getWorldDirection(new Vector3());

describe('camera rig', () => {
  it('starts on the waypoint, looking at its target', () => {
    const { camera, rig } = rigWith({ x: 0, y: 0 });
    rig.update(1 / 60, 0);
    expect(camera.position.toArray()).toEqual([0, 2, 10]);
    expect(forward(camera).z).toBeCloseTo(-1);
    expect(camera.fov).toBe(50);
  });

  it('pointer at the right edge settles at −12° yaw and +0.3 parallax', () => {
    const { camera, rig } = rigWith({ x: 1, y: 0 });
    for (let i = 0; i < 600; i++) rig.update(1 / 60, i / 60);
    const yaw = Math.atan2(-forward(camera).x, -forward(camera).z);
    expect(yaw).toBeCloseTo(-12 * (Math.PI / 180), 3);
    expect(camera.position.x).toBeCloseTo(0.3, 3);
  });

  it('pitch is clamped to ±6° even for out-of-range input', () => {
    const { camera, rig } = rigWith({ x: 0, y: 9 });
    for (let i = 0; i < 600; i++) rig.update(1 / 60, i / 60);
    const pitch = Math.asin(forward(camera).y);
    expect(pitch).toBeCloseTo(6 * (Math.PI / 180), 3);
  });

  it('flyTo tweens the pose and resolves on completion', async () => {
    const { rig } = rigWith({ x: 0, y: 0 });
    const done = rig.flyTo(B, { duration: 900 });
    const [tween] = gsap.getTweensOf(rig.pose());
    expect(tween).toBeDefined();
    tween!.progress(1);
    await done;
    expect(rig.pose()).toMatchObject({ px: 10, pz: 0, tz: -10, fov: 40 });
  });

  it('flight progress follows real time from the flyTo call, not a stale GSAP clock', async () => {
    let t = 1000;
    const rig = createCameraRig(new PerspectiveCamera(), {
      start: A,
      reducedMotion: false,
      input: { target: () => ({ x: 0, y: 0 }), dispose: () => {} },
      now: () => t,
    });
    const done = rig.flyTo(B, { duration: 900 });
    rig.update(0.016, 0);
    expect(rig.pose().px).toBe(A.position[0]); // no time has passed yet
    t += 450;
    rig.update(0.016, 0);
    const mid = rig.pose().px;
    expect(mid).toBeGreaterThan(A.position[0]);
    expect(mid).toBeLessThan(10);
    t += 450;
    rig.update(0.016, 0);
    await done;
    expect(rig.pose()).toMatchObject({ px: 10, fov: 40 });
  });

  it('a superseded flight resolves instead of hanging', async () => {
    const { rig } = rigWith({ x: 0, y: 0 });
    const first = rig.flyTo(B);
    void rig.flyTo(C, { instant: true });
    await expect(first).resolves.toBeUndefined();
    expect(rig.pose().px).toBe(20);
  });

  it('reduced motion: flyTo is an instant cut and the look stays centred', async () => {
    const camera = new PerspectiveCamera();
    const input = createLookInput({ reducedMotion: true, gyro: true });
    const rig = createCameraRig(camera, { start: A, reducedMotion: true, input });
    await rig.flyTo(B);
    expect(gsap.getTweensOf(rig.pose())).toHaveLength(0);
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0 }));
    rig.update(1 / 60, 1);
    expect(camera.position.toArray()).toEqual([10, 4, 0]);
  });

  it('scrubPath passes through every waypoint and interpolates fov', () => {
    const { rig } = rigWith({ x: 0, y: 0 });
    const path = [A, B, C];
    rig.scrubPath(0, path);
    expect(rig.pose()).toMatchObject({ px: 0, pz: 10, fov: 50 });
    rig.scrubPath(0.5, path);
    expect(rig.pose().px).toBeCloseTo(10);
    expect(rig.pose().tz).toBeCloseTo(-10);
    rig.scrubPath(0.25, path);
    expect(rig.pose().fov).toBeCloseTo(45);
    rig.scrubPath(2, path);
    expect(rig.pose().px).toBeCloseTo(20);
  });

  it('reduced motion: scrubPath snaps to the nearest waypoint', () => {
    const { rig } = rigWith({ x: 0, y: 0 }, true);
    rig.scrubPath(0.3, [A, B, C]);
    expect(rig.pose()).toMatchObject({ px: 10, fov: 40 });
  });

  it('dispose releases the input', () => {
    const { rig, input } = rigWith({ x: 0, y: 0 });
    rig.dispose();
    expect(input.dispose).toHaveBeenCalled();
  });
});

describe('look input', () => {
  it('follows the mouse and removes every listener on dispose', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    vi.stubGlobal('matchMedia', () => ({ matches: true })); // fine pointer
    const input = createLookInput({ reducedMotion: false, gyro: false });
    window.dispatchEvent(
      new PointerEvent('pointermove', { clientX: innerWidth, clientY: 0, pointerType: 'mouse' }),
    );
    expect(input.target(0)).toEqual({ x: 1, y: 1 });
    input.dispose();
    expect(remove.mock.calls.length).toBe(add.mock.calls.length);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('touch devices drift when idle and follow drags', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false })); // coarse pointer
    const input = createLookInput({ reducedMotion: false, gyro: false });
    expect(input.target(10)).not.toEqual({ x: 0, y: 0 }); // idle drift
    const touch = (type: string, x: number) =>
      window.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: 0, pointerType: 'touch' }),
      );
    touch('pointerdown', 0);
    touch('pointermove', innerWidth / 4);
    expect(input.target(11).x).toBeCloseTo(0.4);
    touch('pointerup', 0);
    expect(input.target(12).x).toBeCloseTo(0.4); // within the idle window: holds the drag
    expect(input.target(20)).toEqual(expect.objectContaining({ x: expect.any(Number) }));
    input.dispose();
    vi.unstubAllGlobals();
  });
});
