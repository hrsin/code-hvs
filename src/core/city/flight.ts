/** What the pilot reads: the speed, and at the limit of the city which way to turn. */
import type { Limit } from './halcyon/life/edge';
import type { ViewId } from './halcyon/play-types';

/** Metres per second as km/h, in steps of five so the last digit does not flicker. */
export const kmh = (speed: number): number => Math.round((Math.abs(speed) * 3.6) / 5) * 5;

/** What each view is called on screen. */
export const VIEW_NAMES: Record<ViewId, string> = {
  chase: 'Behind the car',
  seat: 'In the seat',
  above: 'From above',
  side: 'Alongside',
};

/** Whether the visitor wants the mouse turned round, up for down: kept in their own browser and never sent anywhere. */
export const FLIP_KEY = 'hvs:flight-flip';
export function readFlip(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(FLIP_KEY) === '1';
  } catch {
    return false; // storage blocked: as everybody starts
  }
}
export function keepFlip(storage: Pick<Storage, 'setItem'> | null, on: boolean): void {
  try {
    storage?.setItem(FLIP_KEY, on ? '1' : '0');
  } catch {
    // it holds for this flight
  }
}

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
  if (high) return { say, way: touch ? 'Come down' : 'Come down (Q)', good: false };
  if (home) return { say, way: 'Good, this way is home', good: true };
  if (Math.abs(deg) > 140) return { say, way: 'Turn round', good: false };
  return { say, way: deg > 0 ? 'Turn right' : 'Turn left', good: false };
}
