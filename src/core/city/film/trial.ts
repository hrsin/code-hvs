/**
 * A trial for the owner (ADR-136), at `?film=trial` on a computer: the film in front, and behind it the 3D city is built
 * and timed. A panel tells how smooth the film stayed and what the timing found. The city itself is thrown away again.
 */
import type { EngineCallbacks, EngineHandle, EngineOptions } from '../halcyon/port/live';
import { createEngine as createFilm } from './engine';
import type { HiddenResult } from './hidden';
import { Hitches } from './speed';

/** Milliseconds the page must have stood at a stop before work goes on behind it. */
const SETTLED = 300;

/** Is the film standing still? Then the computer is free. */
class Quiet {
  private T = -1;
  private since = 0;
  constructor(private film: () => HTMLVideoElement | null) {}
  moved(T: number): void {
    if (Math.abs(T - this.T) < 1e-4) return;
    this.T = T;
    this.since = performance.now();
  }
  get now(): boolean {
    return performance.now() - this.since > SETTLED && (this.film()?.paused ?? false);
  }
}

function panel(signal: AbortSignal): (lines: readonly string[]) => void {
  const el = document.createElement('pre');
  el.className = 'film-trial';
  el.setAttribute('role', 'status');
  document.body.append(el);
  signal.addEventListener('abort', () => el.remove());
  return (lines) => {
    const text = lines.join('\n');
    if (el.textContent !== text) el.textContent = text;
  };
}

const say = (h: Hitches): string =>
  h.frames ? `longest pause ${Math.round(h.worst)} ms, ${h.long} over 50 ms` : 'not seen yet';

export async function createEngine(
  canvas: HTMLCanvasElement,
  asked: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  // the film is meant for weaker computers; a strong one stands in for them
  const o: EngineOptions = asked.tier === 'high' ? { ...asked, tier: 'medium' } : asked;
  const stop = new AbortController();
  const film = (): HTMLVideoElement | null =>
    canvas.parentElement?.querySelector<HTMLVideoElement>('video.film.is-on') ?? null;
  const quiet = new Quiet(film);
  const spacer = o.spacer ?? document.body.appendChild(document.createElement('div'));
  const handle = await createFilm(
    canvas,
    { ...o, spacer },
    {
      ...cb,
      frame: (f) => {
        quiet.moved(f.T);
        cb.frame?.(f);
      },
    },
    signal,
  );

  /** The film while it moves, before and after work began behind it; and the page while the film stands. */
  const seen = { alone: new Hitches(), busy: new Hitches(), standing: new Hitches() };
  let doing = 'waiting for the film to stand still';
  let found: string[] = [];
  let working = false;
  const show = panel(stop.signal);
  let last = performance.now();
  let told = 0;
  const watch = (now: number): void => {
    if (stop.signal.aborted) return;
    requestAnimationFrame(watch);
    const ms = now - last;
    last = now;
    const v = film();
    if (!document.hidden && v) {
      if (!v.paused) (working ? seen.busy : seen.alone).add(ms);
      else if (working) seen.standing.add(ms);
    }
    if (now - told < 500) return;
    told = now;
    const q = v?.getVideoPlaybackQuality();
    show([
      'Film trial',
      `Film: ${v?.videoWidth ?? 0} x ${v?.videoHeight ?? 0}, ${q?.droppedVideoFrames ?? 0} of ${q?.totalVideoFrames ?? 0} frames dropped`,
      `  before 3D: ${say(seen.alone)}`,
      `  with 3D behind it: ${say(seen.busy)}`,
      `Page at rest, with 3D: ${say(seen.standing)}`,
      `3D (${o.tier}): ${doing}`,
      ...found,
    ]);
  };
  requestAnimationFrame(watch);

  const turn = async (): Promise<void> => {
    do {
      await new Promise((f) => setTimeout(f, quiet.now ? 0 : 100));
      stop.signal.throwIfAborted();
    } while (!quiet.now);
  };
  // a canvas of its own under the film, and nothing for the pointer
  canvas.style.pointerEvents = 'none';
  void (async () => {
    await turn();
    working = true;
    const from = performance.now();
    const { tryCity } = await import('./hidden');
    const r: HiddenResult = await tryCity(
      canvas,
      { ...o, spacer },
      turn,
      (what) => (doing = what),
      stop.signal,
    );
    working = false;
    doing = `${r.pass ? 'fast enough' : 'TOO SLOW'} (${r.gpu}, ${Math.round((performance.now() - from) / 1000)} s with the waiting)`;
    found = r.tried.map(
      (t) => `  ${t.name}: ${t.typical.toFixed(1)} ms typical, ${t.slow.toFixed(1)} ms slow`,
    );
  })().catch((e: unknown) => {
    working = false;
    if (stop.signal.aborted) return;
    console.warn('[film trial]', e);
    doing = `failed: ${e instanceof Error ? e.message : String(e)}`;
  });

  return {
    ...handle,
    film: true,
    dispose: () => {
      stop.abort();
      handle.dispose();
      if (!o.spacer) spacer.remove();
    },
  };
}
