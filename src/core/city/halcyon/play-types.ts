import type { Aim } from './camera/aim';
import type { Limit } from './life/edge';

export type Mode = 'scroll' | 'flight' | 'photo';

/** Where the camera stands in flight: behind the car, in its seat, above and aside, or low beside it. */
export type ViewId = 'chase' | 'seat' | 'above' | 'side';

export type Doubt = 'modest' | 'slow';

export interface PlayInfo {
  mode: Mode;
  /** Metres per second. */
  speed: number;
  /** Flying backwards on purpose. */
  backing?: boolean;
  /** The boost is lit. */
  boost?: boolean;
  view?: ViewId;
  /** Where the mouse points; the same object each time. */
  aim?: Aim;
  /** How close the limit of the flying area is, and which way home lies. */
  limit?: Limit;
  lens?: Lens;
  /** The rest of the city is being loaded for a flight or a photograph: how much of it is there, 0 to 1. */
  loading?: number;
  /** It could not be loaded. The page goes on as before, and asking again tries again. */
  failed?: boolean;
  /** What is being done meanwhile: a key of `gates.stages` or `flying.stages` in content.yaml. */
  stage?: string;
  /**
   * The page asks before it goes on: this computer's graphics are modest, or the city was tried and runs slowly even at
   * its lightest. `EngineHandle.anyway` goes on, `leave` stays.
   */
  ask?: Doubt;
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

/** The keys that steer. Q and E rise and sink as in photo mode: they lie beside the others, and no browser wants them for itself. */
export const KEYS: Record<string, ['go' | 'turn' | 'lift', number]> = {
  KeyW: ['go', 1],
  ArrowUp: ['go', 1],
  KeyS: ['go', -1],
  ArrowDown: ['go', -1],
  KeyA: ['turn', -1],
  ArrowLeft: ['turn', -1],
  KeyD: ['turn', 1],
  ArrowRight: ['turn', 1],
  KeyE: ['lift', 1],
  KeyQ: ['lift', -1],
};
/** Every key that flying or photographing keeps from the page: those, the boost, and the next view (up, for the camera in hand). */
export const HELD: ReadonlySet<string> = new Set([
  ...Object.keys(KEYS),
  'ShiftLeft',
  'ShiftRight',
  'Space',
]);
