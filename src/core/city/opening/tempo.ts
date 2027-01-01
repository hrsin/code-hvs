/** The timing of the gates (ADR-138), in ms. */
export interface Tempo {
  /** the longest the gates stay shut: then they open onto the picture of the city */
  wait: number;
  /** from one light of the fan to the next, once there is nothing left to wait for */
  light: number;
  /** the line of light down the seam, before the leaves move */
  beat: number;
  /** the leaves' way */
  part: number;
}
export const TEMPO: Tempo = { wait: 7000, light: 45, beat: 300, part: 1250 };
/** On a phone the city takes far longer than anyone would wait, so the gates do not stand for it: the page comes first (ADR-110). */
export const TEMPO_TOUCH: Tempo = { wait: 0, light: 20, beat: 130, part: 720 };
/** For whoever asks to get on: no beat, and quicker leaves. */
export const HURRY = 750;
/** While the city is being built two lights never come on together. */
export const LIGHT_APART = 170;

/** metres the camera stands behind its place while the gates are shut; it comes forward as they part */
export const BACK = 60;
/** ms it takes: longer than the leaves, so that the city still moves when they have gone */
export const FORWARD = 2100;
export const backAt = (ms: number): number =>
  BACK * (1 - Math.min(1, Math.max(0, ms / FORWARD))) ** 3;

/** How many of the fan's lights are on. The first says that the page is at work; the last waits for the city itself. */
export function lightsAt(progress: number, ready: boolean, all: number): number {
  if (ready) return all;
  const p = Math.min(1, Math.max(0, progress));
  return 1 + Math.min(all - 2, Math.floor(p * (all - 1)));
}
