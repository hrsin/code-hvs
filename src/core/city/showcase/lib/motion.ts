import { BOT, TOP } from './geometry';

// The easing curves, the intro (the beam falling onto the first card) and the carousel's timing.

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** 0 → 1 as t goes from a to b, clamped */
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const easeOut = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
export const easeInQuad = (k: number) => k * k;
export const smooth = (a: number, b: number, x: number) => {
  const k = prog(x, a, b);
  return k * k * (3 - 2 * k);
};
export const mod = (v: number, n: number) => ((v % n) + n) % n;

/** s: how long each project holds the middle, and how long the carousel takes to move on */
export const HOLD = 4.2;
export const MOVE = 1.0;
/** s: when the beam reaches the first card and its edge starts to light */
export const FIRST_ARRIVAL = 0.62;
/** s of a card's own time by which everything on it has settled */
export const SETTLED = 3;
/** the moment reduced motion shows */
export const STILL_T = 6;

/** The intro, once: the beam falls, the glass cards come out of the dark, the light flows on below */
export const intro = (t: number) => ({
  front: -60 + (TOP + 70) * easeInQuad(prog(t, 0, 0.75)), // the falling beam's leading edge (y)
  bot: BOT + (1160 - BOT) * easeInQuad(prog(t, 1.25, 1.95)), // the beam leaving the bottom edge (y)
  lit: easeOut(prog(t, 0.55, 1.4)), // the backdrop's glow
  cards: easeOut(prog(t, 0.35, 1.3)), // the cards' opacity
  content: easeOut(prog(t, 0.9, 1.7)), // the cards' text and visuals
});
