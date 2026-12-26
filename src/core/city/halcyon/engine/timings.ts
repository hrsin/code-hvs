/**
 * How long each stage of building the city took (ADR-120), read from the marks the scene keeps
 * anyway: clock readings only, so measuring costs nothing. The stages run one after another and
 * never overlap: each begins where the one before it ends.
 */
export interface EngineTimings {
  /** On the page's clock (`performance.now()`): when the engine's code had arrived and began. */
  began: number;
  /** On the same clock: when the graphics card had finished the first picture. */
  shown: number;
  /** The camera's paths, and later the surfaces, models, screens and lettering. */
  files: number;
  /** Starting the renderer, between those two downloads. */
  renderer: number;
  /** Towers, signs, streets, landmarks and vehicles. */
  build: number;
  /** The sky, the sun's shadow of the whole city, and the lighting passes. */
  sky: number;
  /** Every shader the visit needs, with the hidden frames that use them. */
  shaders: number;
  /** The first picture drawn for the visitor, until the graphics card is done with it. */
  draw: number;
}

/** The marks this reads, in the order they are made. */
export const MARKS = [
  'began',
  'paths',
  'renderer',
  'files',
  'built',
  'lit',
  'shaders',
  'on screen',
] as const;

/** Null when a mark is missing or out of order: a wrong figure is worse than none. */
export function timingsOf(marks: Readonly<Record<string, number>>): EngineTimings | null {
  const at = MARKS.map((m) => marks[m] ?? NaN);
  if (!at.every((t, i) => Number.isFinite(t) && (i === 0 || t >= at[i - 1]!))) return null;
  const [began, paths, renderer, files, built, lit, shaders, shown] = at as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  return {
    began,
    shown,
    files: paths - began + (files - renderer),
    renderer: renderer - paths,
    build: built - files,
    sky: lit - built,
    shaders: shaders - lit,
    draw: shown - shaders,
  };
}

/** After the city shows, the opening's flight and the sharper surfaces settle for this long… */
export const SETTLE_MS = 4000;
/** …and then frames are counted for this long. */
export const WINDOW_MS = 4000;

/**
 * The frame rate over one short, steady window (ADR-120). Told of every tick of the display and
 * whether the city was drawn in it. A tick without drawing (a page lies over the city) begins
 * again, so a city at rest never passes for a fast one.
 */
export class Steady {
  private from: number | null = null;
  private counting = false;
  private frames = 0;
  private over = false;
  constructor(private done: (fps: number) => void) {}
  tick(now: number, drawn: boolean): void {
    if (this.over) return;
    if (!drawn) {
      this.from = null;
      this.counting = false;
      return;
    }
    this.from ??= now;
    if (!this.counting) {
      if (now - this.from < SETTLE_MS) return;
      this.counting = true;
      this.from = now;
      this.frames = 0;
      return;
    }
    this.frames++;
    const ms = now - this.from;
    if (ms < WINDOW_MS) return;
    this.over = true;
    this.done((this.frames * 1000) / ms);
  }
}
