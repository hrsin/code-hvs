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
  /** The rest of the city is being loaded for a flight or a photograph: how much of it is there, 0 to 1. */
  loading?: number;
  /** It could not be loaded. The page goes on as before, and asking again tries again. */
  failed?: boolean;
  /** The city was loaded, but this computer draws it too slowly to fly. */
  slow?: boolean;
  /** On coming back to the page: the stop it lands at, where that is another one. */
  stop?: number;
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
