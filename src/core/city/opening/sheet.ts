/**
 * The opening (ADR-105): the city stands behind mist, the owner's name in it turns to clear glass, and the visitor
 * flies through the stem of an I. This is its timing alone, in ms from the moment it opens.
 */
export interface Moment {
  /** 1 while the letters are full of colour, 0 once they are clear */
  fill: number;
  /** how many times its size the name is */
  zoom: number;
  /** 0..1: how far the way in has come to the middle of the page */
  pan: number;
  mist: number;
  /** metres the camera still stands behind its place */
  back: number;
  over: boolean;
}

export const BACK = 190;
const CLEAR = 700;
const GO = 800;
export const OPENING_MS = 2700;
/** `wait`: ms the name stands at most, for the city to come; then it opens onto the picture of it. `length`: ms of the way through it. */
export interface Tempo {
  wait: number;
  length: number;
}
export const TEMPO: Tempo = { wait: 6500, length: OPENING_MS };
/** On a phone the city takes far longer than anyone would wait, so the name does not stand for it: the page comes first (ADR-110). */
export const TEMPO_TOUCH: Tempo = { wait: 200, length: 900 };
/** the camera comes forward from here, and arrives a little after the mist has gone */
const FORWARD = [500, 3200] as const;
/** the share of the way in which the mist goes */
const LIFTS = [0.52, 0.94] as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function openingAt(at: number, narrow: boolean, length = OPENING_MS): Moment {
  const ms = (at * OPENING_MS) / length;
  const way = clamp((ms - GO) / (OPENING_MS - GO));
  return {
    fill: 1 - smooth(0, CLEAR, ms),
    // slow while the name can be read, then ever faster
    zoom: Math.exp(way * way * Math.log(narrow ? 200 : 85)),
    pan: smooth(0, 1, way),
    mist: 1 - smooth(LIFTS[0], LIFTS[1], way),
    back: BACK * (1 - smooth(FORWARD[0], FORWARD[1], ms)),
    over: ms >= OPENING_MS,
  };
}
