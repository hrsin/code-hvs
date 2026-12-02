/**
 * Pure maths behind the camera rig (Brief §7.2), kept free of three.js so it is unit-tested
 * directly. Look input is normalised: x right-positive, y up-positive, each in −1..1.
 */
import { clamp } from '@core/utils/math';

const DEG = Math.PI / 180;

export const LOOK = {
  yawMax: 12 * DEG,
  pitchMax: 6 * DEG,
  parallax: 0.3,
  /**
   * Damping rate. The brief's "lerp ≈ 0.06 per frame" at 60 fps, made frame-rate independent:
   * 1 − e^(−k/60) = 0.06  →  k = −60·ln(0.94) ≈ 3.71 per second.
   */
  damping: -60 * Math.log(0.94),
  /** Normalised look change per full-viewport touch drag. */
  dragGain: 1.6,
} as const;

export interface Look {
  x: number;
  y: number;
}

/** Viewport pixel → normalised look (y flipped so up is positive). Clamped. */
export function pointerToLook(clientX: number, clientY: number, w: number, h: number): Look {
  if (w <= 0 || h <= 0) return { x: 0, y: 0 };
  return {
    x: clamp((clientX / w) * 2 - 1, -1, 1),
    y: clamp(-((clientY / h) * 2 - 1), -1, 1),
  };
}

/**
 * Look → camera rotation offsets in radians. Pointer right turns the view right (negative yaw
 * about +Y in three's right-handed frame); pointer up tilts the view up.
 */
export function lookToAngles(look: Look): { yaw: number; pitch: number } {
  return {
    yaw: -clamp(look.x, -1, 1) * LOOK.yawMax,
    pitch: clamp(look.y, -1, 1) * LOOK.pitchMax,
  };
}

/** Positional parallax (camera-space x, y) in world units: the camera leans with the pointer. */
export function lookToParallax(look: Look, amount: number = LOOK.parallax): [number, number] {
  return [clamp(look.x, -1, 1) * amount, clamp(look.y, -1, 1) * amount];
}

/** Fraction to move toward a target this frame; identical motion at any frame rate. */
export function dampFactor(k: number, dt: number): number {
  if (dt <= 0 || k <= 0) return 0;
  return 1 - Math.exp(-k * dt);
}

export function damp(current: number, target: number, k: number, dt: number): number {
  return current + (target - current) * dampFactor(k, dt);
}

/** Touch drag (pixels) applied to a look, clamped. */
export function dragLook(look: Look, dx: number, dy: number, w: number, h: number): Look {
  if (w <= 0 || h <= 0) return look;
  return {
    x: clamp(look.x + (dx / w) * LOOK.dragGain, -1, 1),
    y: clamp(look.y - (dy / h) * LOOK.dragGain, -1, 1),
  };
}

/** Gentle idle drift for touch devices: a slow Lissajous well inside the look range. */
export function idleDrift(t: number): Look {
  return { x: Math.sin(t * 0.13) * 0.35, y: Math.sin(t * 0.21 + 1) * 0.2 };
}

/**
 * Device orientation → look, relative to the pose when gyro started. ±30° of roll (gamma)
 * and ±20° of pitch (beta) cover the full range.
 */
export function gyroToLook(beta: number, gamma: number, beta0: number, gamma0: number): Look {
  return { x: clamp((gamma - gamma0) / 30, -1, 1), y: clamp((beta - beta0) / 20, -1, 1) };
}
