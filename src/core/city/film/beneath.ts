/** The 3D city on a canvas of its own under the film (joined.ts): how it is built there. */
import type { EngineCallbacks, EngineHandle, EngineOptions } from '../halcyon/port/live';

/** The city's own code, which brings three.js. */
const load = () => import('../halcyon/port/live');

/**
 * Where that code is served from, to fetch it without running it. Bundlers have no word for the address of a chunk, so it
 * is read from the import they wrote; if that ever looks different, the code is simply fetched at the click.
 */
export function codeUrl(): string | null {
  const at = /\bimport\(\s*["'`]([^"'`]+)["'`]/.exec(String(load))?.[1];
  return at ? new URL(at, import.meta.url).href : null;
}

export interface City {
  handle: EngineHandle;
  canvas: HTMLCanvasElement;
  /** Its speed has been looked at, or the visitor wants to fly whatever it is. */
  timed: boolean;
}
export function giveBack(c: City | null): void {
  c?.handle.dispose();
  c?.canvas.remove();
}

const breathe = (): Promise<void> => new Promise((f) => setTimeout(f));

/** `over`: the canvas of the page, which it lies on. `lost`: says whether the graphics card went away meanwhile. */
export async function buildCity(
  over: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks,
  lost: () => Error | null,
  stop: AbortSignal,
): Promise<City> {
  const { createEngine } = await load();
  stop.throwIfAborted();
  // a canvas of its own each time: one that was given up cannot be drawn on again
  const canvas = over.cloneNode() as HTMLCanvasElement;
  canvas.style.pointerEvents = 'none';
  over.after(canvas);
  try {
    const handle = await createEngine(canvas, { ...o, behind: breathe }, cb, stop);
    const error = lost();
    if (error) {
      handle.dispose();
      throw error;
    }
    return { handle, canvas, timed: false };
  } catch (e) {
    canvas.remove();
    throw e;
  }
}

/** Milliseconds from one frame of the page to the next; null for one during which the tab was away. */
export function clock(signal: AbortSignal): () => Promise<number | null> {
  let last = 0;
  // not told by the length of the frame: where the city is hopeless, every one of them takes over a second
  let away = true;
  document.addEventListener('visibilitychange', () => void (away = true), { signal });
  return () =>
    new Promise((ok, no) => {
      requestAnimationFrame(() => {
        if (signal.aborted) return no(signal.reason as Error);
        const now = performance.now();
        const ms = now - last;
        last = now;
        ok(away ? null : ms);
        away = false;
      });
    });
}
