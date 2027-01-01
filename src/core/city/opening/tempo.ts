/** The timing of the gates (ADR-138, ADR-146), in ms. */
export interface Tempo {
  /** the line of light down the seam, before the leaves move */
  beat: number;
  /** the leaves' way */
  part: number;
}
/** The gates stay shut until there is something behind them, a still picture or the film, but never longer than this. */
export const WAIT = 1200;
export const TEMPO: Tempo = { beat: 120, part: 900 };
export const TEMPO_TOUCH: Tempo = { beat: 60, part: 600 };
/** For whoever asks to get on: no beat, and quicker leaves. */
export const HURRY = 500;
/** While they wait the fan's lights come on, one and then the next. */
export const LIGHT_APART = 110;

/** Metres the camera can be stood behind its first place (`setBack`): the 3D city is built so that it holds from there too. */
export const BACK = 60;
