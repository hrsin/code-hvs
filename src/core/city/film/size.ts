/** Which size of the film a device plays. Pure: what the browser says about itself is read in device.ts. */
import type { FilmCut, Rung } from './clips';
import { SHAPE } from './timing';

/** A size that is there, and what the browser says of playing it (`mediaCapabilities.decodingInfo`). */
export interface Playable {
  rung: Rung;
  smooth: boolean;
  /** Decoded by the graphics chip, and not by the processor. */
  efficient: boolean;
}
/** `navigator.connection`, where there is one. */
export interface Link {
  saveData?: boolean | undefined;
  effectiveType?: string | undefined;
  /** Megabits a second. */
  downlink?: number | undefined;
}
/** The window, in CSS pixels, and device pixels to each of them. */
export interface View {
  w: number;
  h: number;
  dpr: number;
}

/** Chrome says this of every line that is as fast or faster. */
const SAYS_AT_MOST = 10;
/** A line needs this much more than the film, or it stalls whenever the line has a weak moment. */
const SPARE = 1.3;
/** A picture with this share of the pixels it is shown at looks as sharp as one with all of them. */
const ENOUGH = 0.9;
/** The processor can decode a larger one, but not beside a page that moves. */
const BY_PROCESSOR = 1080;

const short = (r: Rung): number => Math.min(r.w, r.h);

export const cutFor = (w: number, h: number): FilmCut => (w / h < 0.8 ? 'tall' : 'wide');

/** The short side, in device pixels, of a picture of this cut that covers the window. */
export function needed(cut: FilmCut, { w, h, dpr }: View): number {
  const wide = Math.max(w, h * SHAPE[cut]);
  return Math.min(wide, wide / SHAPE[cut]) * dpr;
}

/** What plays smoothly, fewest pixels first, and of two alike the one with fewer bits. */
const smooth = (all: readonly Playable[], cut: FilmCut): Rung[] =>
  all
    .filter((p) => p.rung.cut === cut && p.smooth && (p.efficient || short(p.rung) <= BY_PROCESSOR))
    .map((p) => p.rung)
    .sort((a, b) => a.w * a.h - b.w * b.h || a.mbps - b.mbps);

/** The one to begin with, so that there is a picture at once. Null: the device gets the still pictures. */
export function lightest(all: readonly Playable[], cut: FilmCut, link: Link = {}): Rung | null {
  if (link.saveData || /2g$/.test(link.effectiveType ?? '')) return null;
  return smooth(all, cut)[0] ?? null;
}

/**
 * The right one: the smallest that is as sharp as this window can show, or the sharpest there is below that, as far as the
 * line carries it. `under`: pixels it must stay below, after a larger one stuttered.
 */
export function sizeFor(
  all: readonly Playable[],
  cut: FilmCut,
  view: View,
  link: Link = {},
  under = Infinity,
): Rung | null {
  const first = lightest(all, cut, link);
  if (!first) return null;
  const { downlink, effectiveType } = link;
  if (effectiveType === '3g') return first;
  const carries = (r: Rung): boolean =>
    downlink === undefined || downlink === SAYS_AT_MOST || r.mbps * SPARE <= downlink;
  const fit = smooth(all, cut).filter((r) => r.w * r.h < under && carries(r));
  const want = needed(cut, view) * ENOUGH;
  // of the sharpest there are, too, the one with fewer bits
  return fit.find((r) => short(r) >= Math.min(want, short(fit.at(-1)!))) ?? first;
}

/** Does a device that left out `dropped` of its last `total` pictures need a smaller film? */
export const struggles = (dropped: number, total: number): boolean =>
  total >= 40 && dropped / total > 0.12;
