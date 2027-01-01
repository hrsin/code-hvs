import { clamp } from './spring';

/** Half the shorter side of the window, times this, is a full deflection of the mouse; within REST of it nothing happens. */
const FULL = 0.8;
const REST = 0.09;
/** Above 1 it answers finely near the middle and strongly further out. */
const CURVE = 1.55;
/** Seconds in which the mouse takes hold. */
const GRIP = 0.9;

/** What a stick tipped this far asks for, with a dead middle and a gentle start, in the direction it is tipped. */
export function bend(x: number, y: number, rest = REST): [number, number] {
  const l = Math.hypot(x, y);
  if (l <= rest) return [0, 0];
  const k = clamp((l - rest) / (1 - rest), 0, 1) ** CURVE / l;
  return [x * k, y * k];
}

/** What the page draws of it: where the pointer is from the middle of the window in pixels, the dead middle's radius, and how firmly the mouse holds the car, 0 to 1. */
export interface Aim {
  x: number;
  y: number;
  rest: number;
  grip: number;
}

/**
 * The mouse as a stick about the middle of the window: where it points, the nose goes. The pointer stays an ordinary one
 * (no pointer lock), so the buttons can be reached and Escape leaves at once. It steers only while it is over the city,
 * and takes hold slowly, so that a pointer coming back from a button doesn't throw the car about.
 */
export class Mouse {
  readonly aim: Aim = { x: 0, y: 0, rest: 0, grip: 0 };
  private held = 0;
  private over = false;
  move(x: number, y: number, over: boolean): void {
    this.aim.x = x - innerWidth / 2;
    this.aim.y = y - innerHeight / 2;
    this.over = over;
  }
  /** It left the window, or went over a button. */
  away(): void {
    this.over = false;
  }
  drop(): void {
    this.over = false;
    this.held = this.aim.grip = 0;
  }
  /** Right and up, each -1 to 1. */
  read(dt: number): [number, number] {
    this.held = clamp(this.held + (this.over ? dt / GRIP : -dt / 0.15), 0, 1);
    const { aim } = this;
    aim.grip = this.held * this.held * (3 - 2 * this.held);
    const full = (Math.min(innerWidth, innerHeight) / 2) * FULL;
    aim.rest = full * REST;
    const [x, y] = bend(aim.x / full, aim.y / full);
    return [x * aim.grip, -y * aim.grip];
  }
}
