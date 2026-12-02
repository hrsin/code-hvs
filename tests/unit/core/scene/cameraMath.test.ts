import {
  damp,
  dampFactor,
  dragLook,
  gyroToLook,
  idleDrift,
  LOOK,
  lookToAngles,
  lookToParallax,
  pointerToLook,
} from '@core/scene/cameraMath';
import { describe, expect, it } from 'vitest';

const DEG = Math.PI / 180;

describe('pointer mapping', () => {
  it('maps the viewport to −1..1 with y up', () => {
    expect(pointerToLook(0, 0, 200, 100)).toEqual({ x: -1, y: 1 });
    expect(pointerToLook(100, 50, 200, 100)).toEqual({ x: 0, y: -0 });
    expect(pointerToLook(200, 100, 200, 100)).toEqual({ x: 1, y: -1 });
  });

  it('clamps pointers outside the viewport and tolerates a zero size', () => {
    expect(pointerToLook(-50, 500, 200, 100)).toEqual({ x: -1, y: -1 });
    expect(pointerToLook(10, 10, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('turns ±12° yaw and ±6° pitch at the extremes, clamped beyond', () => {
    const right = lookToAngles({ x: 1, y: 1 });
    expect(right.yaw).toBeCloseTo(-12 * DEG);
    expect(right.pitch).toBeCloseTo(6 * DEG);
    const over = lookToAngles({ x: -5, y: -5 });
    expect(over.yaw).toBeCloseTo(12 * DEG);
    expect(over.pitch).toBeCloseTo(-6 * DEG);
  });

  it('parallax stays within ±0.3 units', () => {
    expect(lookToParallax({ x: 1, y: -1 })).toEqual([0.3, -0.3]);
    expect(lookToParallax({ x: 3, y: 0 })).toEqual([0.3, 0]);
  });
});

describe('damping', () => {
  it('matches a 0.06 lerp per frame at 60 fps', () => {
    expect(dampFactor(LOOK.damping, 1 / 60)).toBeCloseTo(0.06, 6);
  });

  it('is frame-rate independent: 120 fps for 1 s equals 30 fps for 1 s', () => {
    const run = (fps: number) => {
      let v = 0;
      for (let i = 0; i < fps; i++) v = damp(v, 1, LOOK.damping, 1 / fps);
      return v;
    };
    expect(run(120)).toBeCloseTo(run(30), 10);
    expect(run(60)).toBeCloseTo(1 - Math.exp(-LOOK.damping), 10);
  });

  it('never overshoots and ignores non-positive steps', () => {
    expect(damp(0, 1, LOOK.damping, 100)).toBeLessThanOrEqual(1);
    expect(damp(0.4, 1, LOOK.damping, 0)).toBe(0.4);
    expect(dampFactor(LOOK.damping, -1)).toBe(0);
  });
});

describe('touch and gyro', () => {
  it('drag accumulates and clamps', () => {
    let look = { x: 0, y: 0 };
    look = dragLook(look, 100, 0, 1000, 800);
    expect(look.x).toBeCloseTo(0.16);
    look = dragLook(look, 99_999, -99_999, 1000, 800);
    expect(look).toEqual({ x: 1, y: 1 });
  });

  it('idle drift stays well inside the range', () => {
    for (let t = 0; t < 200; t += 0.7) {
      const d = idleDrift(t);
      expect(Math.abs(d.x)).toBeLessThanOrEqual(0.35);
      expect(Math.abs(d.y)).toBeLessThanOrEqual(0.2);
    }
  });

  it('gyro is relative to the starting pose and clamped', () => {
    expect(gyroToLook(40, 10, 40, 10)).toEqual({ x: 0, y: 0 });
    expect(gyroToLook(50, 25, 40, 10)).toEqual({ x: 0.5, y: 0.5 });
    expect(gyroToLook(140, -90, 40, 10)).toEqual({ x: -1, y: 1 });
  });
});
