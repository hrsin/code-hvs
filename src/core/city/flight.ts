/** What the pilot reads: the speed, and at the limit of the city which way to turn. */
import type { Limit } from './halcyon/life/edge';

/** Metres per second as km/h, in steps of five so the last digit does not flicker. */
export const kmh = (speed: number): number => Math.round((Math.abs(speed) * 3.6) / 5) * 5;

export interface Advice {
  say: string;
  way: string;
  /** The car already heads home. */
  good: boolean;
}

/** Null while the limit is far away. */
export function edgeAdvice(limit: Limit | undefined, touch: boolean): Advice | null {
  if (!limit || limit.near <= 0.02) return null;
  const { near, high } = limit;
  const deg = (limit.turn * 180) / Math.PI;
  const home = Math.abs(deg) < 28;
  const say = near > 0.985 ? 'You have reached the edge' : high ? 'Too high' : 'Edge of the city';
  if (high) return { say, way: touch ? 'Come down' : 'Come down (Shift)', good: false };
  if (home) return { say, way: 'Good, this way is home', good: true };
  if (Math.abs(deg) > 140) return { say, way: 'Turn round', good: false };
  return { say, way: deg > 0 ? 'Turn right' : 'Turn left', good: false };
}
