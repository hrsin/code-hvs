import type { DeviceSignals } from '../quality';
import type { FilmCut } from './clips';
import { cutFor } from './size';

/** `?film=off` shows the live city, to compare. */
export const filmAsked = (search: string): boolean =>
  new URLSearchParams(search).get('film') !== 'off';

/**
 * Which film a window of this shape gets, whatever the device (ADR-146). `calm`: the visitor wants less motion, and has
 * chosen the 3D city all the same (`?quality=`): then it is that one, which stands still.
 */
export const filmFor = (search: string, w: number, h: number, calm = false): FilmCut | null =>
  filmAsked(search) && !calm ? cutFor(w, h) : null;

/** Whoever saves data or wants less motion gets the still pictures instead of a film. */
export const staysStill = (s: DeviceSignals): boolean => !!(s.saveData || s.reducedMotion);
