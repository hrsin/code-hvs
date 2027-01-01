/** The factor of an eased approach that comes out the same however the seconds are cut into frames. */
export const ease = (k: number, dt: number): number => 1 - Math.exp(-k * dt);
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/**
 * A value that goes to where it is sent as quickly as it can without swinging past (a critically damped spring, solved
 * exactly, so that 30 and 144 frames a second agree). Nine tenths of the way take 3.9 / `w` seconds.
 */
export class Spring {
  v = 0;
  constructor(
    public x = 0,
    private w = 8,
  ) {}
  set(x: number): void {
    this.x = x;
    this.v = 0;
  }
  to(goal: number, dt: number, w = this.w): number {
    const off = this.x - goal;
    const k = this.v + w * off;
    const e = Math.exp(-w * dt);
    this.x = goal + (off + k * dt) * e;
    this.v = (this.v - w * k * dt) * e;
    return this.x;
  }
  /** The same for an angle, the shorter way round. */
  turn(goal: number, dt: number, w = this.w): number {
    this.x = wrap(goal) + wrap(this.x - goal);
    return this.to(wrap(goal), dt, w);
  }
}
