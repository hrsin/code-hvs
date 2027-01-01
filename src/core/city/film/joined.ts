/**
 * The film on weaker computers, and the 3D city only for whoever asks to fly or to take a photograph (ADR-137).
 * Building the city makes a weak computer stutter, so nothing of it is loaded before that. Once built it is timed: where
 * it is too slow, the film stays and flying is no longer offered. It is kept, and draws nothing, while the film shows.
 */
import { holdRest } from '../halcyon/camera/holds';
import type { EngineCallbacks, EngineHandle, EngineOptions } from '../halcyon/port/live';
import { localStore } from '../sensors';
import { createEngine as createFilm, type FilmHandle } from './engine';
import { fastEnough, keepSlow, wasSlow } from './speed';

/** Share of the waiting that is building the city; the rest is what only flying shows (halcyon/beyond.ts). */
const BUILT = 0.7;
/** ms after which the film covers the city for certain (its fade is .9 s). */
const FADED = 1200;
const breathe = (): Promise<void> => new Promise((f) => setTimeout(f));

interface City {
  handle: EngineHandle;
  canvas: HTMLCanvasElement;
  timed: boolean;
}

/** Milliseconds from one frame of the page to the next. */
function clock(signal: AbortSignal): () => Promise<number | null> {
  let last = 0;
  return () =>
    new Promise((ok, no) => {
      requestAnimationFrame(() => {
        if (signal.aborted) return no(signal.reason as Error);
        const now = performance.now();
        const ms = now - last;
        const says = last > 0 && !document.hidden && ms < 1000;
        last = now;
        ok(says ? ms : null);
      });
    });
}

export async function createEngine(
  canvas: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  let mood = (typeof o.mood === 'function' ? o.mood() : o.mood) ?? 'night';
  const spacer = o.spacer ?? document.body.appendChild(document.createElement('div'));
  const found = new Set(o.found);
  let city: City | null = null;
  /** The visitor waits to fly. */
  let asked: AbortController | null = null;
  /** The 3D city shows, not the film. */
  let front = false;
  let covered = false;
  let gone = false;
  let slow = wasSlow(localStore());
  let last: Promise<unknown> = Promise.resolve();
  let parking = 0;
  /** Resolves with the next frame the 3D city draws. */
  let drawn: (() => void) | null = null;

  const film: FilmHandle = await createFilm(
    canvas,
    { ...o, spacer },
    {
      ...cb,
      frame: (f) => {
        // who scrolls on has changed their mind
        if (asked && !film.resting) callOff();
        cb.frame?.(f);
      },
    },
    signal,
  );

  /** Lets the city draw nothing more, once the film covers it. */
  const park = (): void => {
    clearTimeout(parking);
    parking = window.setTimeout(() => {
      if (!front && !asked) city?.handle.setCovered(true);
    }, FADED);
  };
  function callOff(): void {
    if (!asked) return;
    asked.abort(new DOMException('The visitor left', 'AbortError'));
    asked = null;
    city?.handle.leave();
    park();
    cb.play?.({ mode: 'scroll', speed: 0 });
  }
  const drop = (): void => {
    const c = city;
    city = null;
    c?.handle.dispose();
    c?.canvas.remove();
  };
  /** The film takes over again, at the stop the visitor comes back to. */
  const back = (stop = -1): void => {
    front = false;
    if (city) city.canvas.style.pointerEvents = 'none';
    film.hold(false);
    if (stop >= 0) film.jumpTo(holdRest(stop));
    film.bringBack();
    park();
  };
  const heard = (c: { lost: Error | null }): EngineCallbacks => ({
    progress: (p) => asked && cb.play?.({ mode: 'scroll', speed: 0, loading: p * BUILT }),
    frame: () => {
      drawn?.();
      drawn = null;
    },
    found: (n, i, all) => {
      found.add(i);
      cb.found?.(n, i, all);
    },
    play: (i) => {
      if (i.mode !== 'scroll') {
        if (!front) {
          front = true;
          asked = null;
          film.hold(true);
          if (city) city.canvas.style.pointerEvents = '';
        }
        cb.play?.(i);
      } else if (front) {
        back(i.stop);
        cb.play?.({ mode: 'scroll', speed: 0 });
      } else if (asked) {
        if (i.loading !== undefined) {
          cb.play?.({ ...i, loading: BUILT + i.loading * (1 - BUILT) });
          return;
        }
        asked = null;
        park();
        cb.play?.(i);
      }
    },
    error: (e) => {
      console.warn('The 3D city stopped; the film goes on.', e);
      c.lost = e;
      if (!city) return; // still being built: whoever builds it sees to it
      const waited = front || asked;
      asked = null;
      if (front) back();
      drop();
      if (waited) cb.play?.({ mode: 'scroll', speed: 0, failed: true });
    },
  });

  const build = async (stop: AbortSignal): Promise<City> => {
    const { createEngine: createCity } = await import('../halcyon/port/live');
    stop.throwIfAborted();
    const state: { lost: Error | null } = { lost: null };
    // a canvas of its own each time: one that was given up cannot be drawn on again
    const own = canvas.cloneNode() as HTMLCanvasElement;
    own.style.pointerEvents = 'none';
    canvas.after(own);
    try {
      const { tier, auto, content, base } = o;
      const handle = await createCity(
        own,
        {
          ...{ tier, auto, content, mood, spacer, found: [...found], behind: breathe },
          ...(base ? { base } : {}),
        },
        heard(state),
        stop,
      );
      if (state.lost) {
        handle.dispose();
        throw state.lost;
      }
      return { handle, canvas: own, timed: false };
    } catch (e) {
      own.remove();
      throw e;
    }
  };
  const start = async (what: 'fly' | 'photo'): Promise<void> => {
    if (front) return city?.handle[what]();
    if (asked || covered || slow || !film.resting) return;
    const stop = (asked = new AbortController());
    clearTimeout(parking);
    cb.play?.({ mode: 'scroll', speed: 0, loading: 0 });
    try {
      if (!city) {
        // one that was called off may still be stopping, and two at once are too much
        await last.catch(() => {});
        stop.signal.throwIfAborted();
        const made = build(stop.signal);
        last = made;
        const c = await made;
        if (gone) {
          c.handle.dispose();
          c.canvas.remove();
          return;
        }
        city = c;
      }
      const c: City = city;
      if (stop.signal.aborted) return park();
      c.handle.setMood(mood, true);
      c.handle.setCovered(false);
      c.handle.jumpTo(film.rest);
      if (!c.timed) {
        const fast = await fastEnough(clock(stop.signal), o.auto ? undefined : 1);
        if (city !== c) return;
        if (!fast) {
          slow = true;
          keepSlow(localStore());
          asked = null;
          drop();
          cb.play?.({ mode: 'scroll', speed: 0, slow: true });
          return;
        }
        c.timed = true;
      }
      // it sets off from the picture it has drawn last
      await new Promise<void>((f) => (drawn = f));
      if (stop.signal.aborted || city !== c) return;
      c.handle[what]();
    } catch (e) {
      if (stop.signal.aborted) return;
      console.error(e);
      asked = null;
      cb.play?.({ mode: 'scroll', speed: 0, failed: true });
    }
  };
  const key = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') callOff();
  };
  addEventListener('keydown', key);

  const { setMood } = film;
  const change: EngineHandle['setMood'] = (m, instant) => {
    mood = m;
    setMood(m, instant);
    city?.handle.setMood(m, front ? instant : true);
  };
  return {
    ...film,
    skills: film.skills,
    get grounded() {
      return slow;
    },
    scrollToSection: (id) => (front && city ? city.handle : film).scrollToSection(id),
    step: (by) => (front && city ? city.handle : film).step(by),
    setMood: change,
    setDay: (d, instant) => change(d >= 0.5 ? 'day' : 'night', instant),
    setCovered: (v) => {
      covered = v;
      if (v) callOff();
      film.setCovered(v);
      if (front) city?.handle.setCovered(v);
    },
    stats: () => (front && city ? city.handle : film).stats(),
    fly: () => void start('fly'),
    photo: () => void start('photo'),
    leave: () => (front ? city?.handle.leave() : callOff()),
    pilot: {
      view: () => city?.handle.pilot.view(),
      flip: (on) => city?.handle.pilot.flip(on),
    },
    lens: {
      set: (s) => city?.handle.lens.set(s),
      save: () => (city?.handle ?? film).lens.save(),
    },
    dispose: () => {
      gone = true;
      asked?.abort(new DOMException('The page is gone', 'AbortError'));
      asked = null;
      clearTimeout(parking);
      removeEventListener('keydown', key);
      drop();
      film.dispose();
      if (!o.spacer) spacer.remove();
    },
  };
}
