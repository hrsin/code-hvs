/**
 * Follows one load of the 3D city and decides what, if anything, is reported (ADR-120),
 * framework-free. At most one reading per full page load:
 * - the timings, once the frame rate is known, or when the visitor hides or leaves the page after
 *   the city appeared (then without a frame rate);
 * - `left`, when the visitor leaves while it is still being built;
 * - nothing, when the page was hidden before the city appeared (the browser slows hidden tabs),
 *   when it failed, or when it never began (no WebGL, the still picture, another page).
 */
import type { CityReading } from './cityEvent';

/** What the scene says of itself (`EngineTimings` in the 3D engine has this shape). */
export interface EngineTimes {
  /** On the page's clock: when the engine's code began to run, and when the city was on screen. */
  began: number;
  shown: number;
  files: number;
  renderer: number;
  build: number;
  sky: number;
  shaders: number;
  draw: number;
}

export function createCityLoad(firstPaint: () => number | undefined) {
  let state: 'idle' | 'loading' | 'shown' | 'over' = 'idle';
  let asked = 0;
  let reading: CityReading | null = null;
  let report: ((r: CityReading) => void) | null = null;

  const finish = (r: CityReading | null) => {
    state = 'over';
    reading = null;
    if (r) report?.(r);
  };

  return {
    /** Who is told; without anyone, nothing is kept. */
    listen(fn: (r: CityReading) => void): void {
      report = fn;
    },
    /** The page asks for the engine, at `now` on its own clock. */
    begin(now: number): void {
      if (state !== 'idle') return;
      state = 'loading';
      asked = now;
    },
    timed(t: EngineTimes): void {
      if (state !== 'loading') return;
      const paint = firstPaint();
      // A first paint after the app had started would overlap the stages behind it.
      const early = paint !== undefined && paint > 0 && paint <= asked;
      reading = {
        total: t.shown,
        stages: {
          ...(early ? { paint, app: asked - paint } : {}),
          engine: Math.max(0, t.began - asked) + t.renderer,
          files: t.files,
          build: t.build,
          sky: t.sky,
          shaders: t.shaders,
          draw: t.draw,
        },
      };
      state = 'shown';
    },
    paced(fps: number): void {
      if (state === 'shown' && reading) finish({ ...reading, fps });
    },
    /** The tab went to the background. */
    hidden(): void {
      if (state !== 'over') finish(state === 'shown' ? reading : null);
    },
    /** The page is going, and was in front until now. */
    leave(): void {
      if (state === 'loading') finish({ left: true });
      else if (state === 'shown') finish(reading);
    },
    /** The city could not be built, or stopped. */
    fail(): void {
      if (state !== 'over') finish(state === 'shown' ? reading : null);
    },
  };
}
export type CityLoad = ReturnType<typeof createCityLoad>;
