// Places on the page's scroll that tests of the camera, the film and the page all ask for.
import { holdRange } from '@core/city/halcyon/camera/holds';

/** Halfway between stop `i` and the next, where the visitor flies. */
export const midFlight = (i: number): number => (holdRange(i)[1] + holdRange(i + 1)[0]) / 2;
