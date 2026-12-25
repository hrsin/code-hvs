import type { Stick } from './camera/flight';
import type { Limit } from './life/edge';

export type Mode = 'scroll' | 'flight' | 'photo';

export interface PlayInfo {
  mode: Mode;
  /** Metres per second. */
  speed: number;
  /** Flying backwards on purpose. */
  backing?: boolean;
  /** How close the limit of the flying area is, and which way home lies. */
  limit?: Limit;
  lens?: Lens;
}

/** Photo mode's dials: focal length in millimetres, metres to what is sharp, blur 0 to 1, tilt in degrees, rain 0 to 1 or null for the weather there is, and whether the city stands still. */
export interface Lens {
  mm: number;
  focus: number;
  blur: number;
  roll: number;
  rain: number | null;
  hold: boolean;
}

export const KEYS: Record<string, [keyof Stick, number]> = {
  KeyW: ['go', 1],
  ArrowUp: ['go', 1],
  KeyS: ['go', -1],
  ArrowDown: ['go', -1],
  KeyA: ['turn', -1],
  ArrowLeft: ['turn', -1],
  KeyD: ['turn', 1],
  ArrowRight: ['turn', 1],
  Space: ['climb', 1],
  KeyE: ['climb', 1],
  ShiftLeft: ['climb', -1],
  ShiftRight: ['climb', -1],
  KeyQ: ['climb', -1],
};
