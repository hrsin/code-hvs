/**
 * The film, and the 3D city only for whoever asks to fly or to take a photograph (ADR-137, ADR-147). Until then nothing
 * of it runs, as building it would make the film stutter; its files are fetched ahead (ahead.ts). Where flying may run
 * badly the page asks first. The city is kept, and draws nothing, while the film shows.
 */
import { readSignals } from '../deviceSignals';
import { holdRest } from '../halcyon/camera/holds';
import type { Doubt } from '../halcyon/play-types';
import type { EngineCallbacks, EngineHandle, EngineOptions } from '../halcyon/port/live';
import { localStore } from '../sensors';
import { fetching, prepare } from './ahead';
import { buildCity, type City, clock, codeUrl, giveBack } from './beneath';
import { cannotFly, Consent, forgetOldBan, isModest, visitStore } from './doubt';
import { createEngine as createFilm, type FilmHandle, type FilmOptions } from './engine';
import { fastEnough } from './speed';

/** Shares of the waiting: building the city, then until it has been timed; the rest is what only flying shows (halcyon/beyond.ts). */
const BUILT = 0.7;
const TIMED = 0.78;
/** ms after which the film covers the city for certain (its fade is .9 s). */
const FADED = 1200;

export async function createEngine(
  canvas: HTMLCanvasElement,
  o: FilmOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  let mood = (typeof o.mood === 'function' ? o.mood() : o.mood) ?? 'night';
  const spacer = o.spacer ?? document.body.appendChild(document.createElement('div'));
  const found = new Set(o.found);
  const signals = readSignals(); // before the film runs: it may take a moment
  const grounded = cannotFly(signals, !o.auto);
  const consent = new Consent(visitStore());
  forgetOldBan(localStore());
  /** What speaks against flying here, if anything does. */
  let doubt: Doubt | null = consent.has('slow') ? 'slow' : isModest(signals) ? 'modest' : null;
  let city: City | null = null;
  /** The visitor waits to fly, or is being asked. */
  let asked: AbortController | null = null;
  /** The 3D city shows, not the film. */
  let front = false;
  let covered = false;
  let gone = false;
  let last: Promise<unknown> = Promise.resolve();
  let parking = 0;
  /** Resolves with the next frame the 3D city draws. */
  let drawn: (() => void) | null = null;

  const film: FilmHandle = await createFilm(
    canvas,
    { ...o, spacer, strained: () => !!asked },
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
  const ahead = grounded
    ? null
    : prepare({
        tier: o.tier,
        base: o.base ?? '/',
        code: codeUrl(),
        free: () => !asked && film.resting && !fetching(film),
      });

  const wait = (loading: number, stage: string): void =>
    cb.play?.({ mode: 'scroll', speed: 0, loading, stage });
  /** Lets the city draw nothing more, once the film covers it. */
  const park = (): void => {
    clearTimeout(parking);
    parking = window.setTimeout(() => {
      if (!front && !asked) city?.handle.setCovered(true);
    }, FADED);
  };
  /** Ends the waiting, whatever is being waited for. */
  const end = (why: string): void => {
    asked?.abort(new DOMException(why, 'AbortError'));
    asked = null;
  };
  function callOff(): void {
    if (!asked) return;
    end('The visitor left');
    city?.handle.leave();
    park();
    cb.play?.({ mode: 'scroll', speed: 0 });
  }
  const drop = (): void => {
    const c = city;
    city = null;
    giveBack(c);
  };
  const ask = (d: Doubt, stop: AbortSignal): Promise<void> =>
    consent.ask(d, stop, () => cb.play?.({ mode: 'scroll', speed: 0, ask: d }));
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
    progress: (p, stage) => asked && wait(p * BUILT, stage === 'ready' ? 'trial' : stage),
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
          cb.play?.({ ...i, loading: TIMED + i.loading * (1 - TIMED), stage: 'rest' });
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
      end('The graphics card was lost');
      if (front) back();
      drop();
      if (waited) cb.play?.({ mode: 'scroll', speed: 0, failed: true });
    },
  });

  const build = async (stop: AbortSignal): Promise<City> => {
    const state: { lost: Error | null } = { lost: null };
    const { tier, auto, content, base } = o;
    const options: EngineOptions = {
      ...{ tier, auto, content, mood, spacer, found: [...found] },
      ...(base ? { base } : {}),
      ...(ahead ? { skyline: ahead.skyline } : {}),
    };
    return buildCity(canvas, options, heard(state), () => state.lost, stop);
  };
  /** Finds out whether it is fast enough, and asks if it is not even at its lightest. */
  const time = async (c: City, stop: AbortSignal): Promise<void> => {
    // whoever chose a quality keeps it
    const easiest = o.auto ? () => c.handle.easiest?.() : undefined;
    if (doubt === 'slow')
      easiest?.(); // seen before, and wanted all the same
    else {
      const tell = (s: number): void => wait(BUILT + s * (TIMED - BUILT), 'trial');
      if (!(await fastEnough(clock(stop), easiest, tell))) {
        doubt = 'slow';
        c.handle.setCovered(true); // the film has the card to itself while the visitor reads
        await ask('slow', stop);
        c.handle.setCovered(false);
        wait(TIMED, 'trial');
      }
    }
    c.timed = true;
  };
  const start = async (what: 'fly' | 'photo'): Promise<void> => {
    if (front) return city?.handle[what]();
    if (grounded || asked || covered || !film.resting) return;
    const { signal: stop } = (asked = new AbortController());
    clearTimeout(parking);
    try {
      if (doubt && !city?.timed) await ask(doubt, stop);
      wait(0, 'start');
      if (!city) {
        // one that was called off may still be stopping, and two at once are too much
        await last.catch(() => {});
        stop.throwIfAborted();
        const made = build(stop);
        last = made;
        const c = await made;
        if (gone) return giveBack(c);
        city = c;
        ahead?.stop();
      }
      const c: City = city;
      if (stop.aborted) return park();
      c.handle.setMood(mood, true);
      c.handle.setCovered(false);
      c.handle.jumpTo(film.rest);
      if (!c.timed) await time(c, stop);
      // it sets off from the picture it has drawn last
      await new Promise<void>((f) => (drawn = f));
      if (stop.aborted || city !== c) return;
      c.handle[what]();
    } catch (e) {
      if (stop.aborted) {
        // too slow, and the visitor stays: the film gets the memory back
        if (doubt === 'slow' && !city?.timed && !asked) drop();
        return;
      }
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
    grounded,
    anyway: () => consent.yes(),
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
      end('The page is gone');
      ahead?.dispose();
      clearTimeout(parking);
      removeEventListener('keydown', key);
      drop();
      film.dispose();
      if (!o.spacer) spacer.remove();
    },
  };
}
