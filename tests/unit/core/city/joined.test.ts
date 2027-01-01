// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdRest, STANDS } from '@core/city/halcyon/camera/holds';
import type { EngineCallbacks, EngineOptions, PlayInfo } from '@core/city/engine/Engine';
import type { prepare } from '@core/city/film/ahead';
import type { DeviceSignals } from '@core/city/quality';

// The film and the 3D city are stand-ins here: what is tested is who shows when (film/joined.ts, ADR-137).

const STRONG = { webgl2: true, cores: 16, memory: 32, gpu: 'NVIDIA GeForce RTX 4080' };
const ROLE = STANDS[2]!.rest;
const film = {
  film: true as const,
  section: 1,
  rest: 0,
  resting: true,
  hold: vi.fn(),
  bringBack: vi.fn(),
  jumpTo: vi.fn(),
  setMood: vi.fn(),
  setCovered: vi.fn(),
  scrollToSection: vi.fn(),
  stats: vi.fn(),
  skills: {},
  lens: { set: vi.fn(), save: vi.fn() },
  step: vi.fn(),
  dispose: vi.fn(),
};
const city = {
  jumpTo: vi.fn(),
  setMood: vi.fn(),
  setCovered: vi.fn(),
  scrollToSection: vi.fn(),
  stats: vi.fn(),
  fly: vi.fn(),
  photo: vi.fn(),
  leave: vi.fn(),
  easiest: vi.fn(),
  step: vi.fn(),
  pilot: { view: vi.fn(), flip: vi.fn() },
  lens: { set: vi.fn(), save: vi.fn() },
  dispose: vi.fn(),
};
let filmCb: EngineCallbacks;
let cityCb: EngineCallbacks;
let build: (o: EngineOptions, s: AbortSignal) => Promise<unknown>;
let fast: boolean;
let builds: number;

vi.mock('@core/city/film/engine', () => ({
  createEngine: (_c: unknown, _o: unknown, cb: EngineCallbacks) => {
    filmCb = cb;
    return Promise.resolve(film);
  },
}));
vi.mock('@core/city/halcyon/port/live', () => ({
  createEngine: (_c: unknown, o: EngineOptions, cb: EngineCallbacks, s: AbortSignal) => {
    cityCb = cb;
    builds++;
    return build(o, s);
  },
}));
const fastEnough = vi.fn(() => Promise.resolve(fast));
vi.mock('@core/city/film/speed', () => ({ fastEnough }));
let signals: DeviceSignals;
vi.mock('@core/city/deviceSignals', () => ({ readSignals: () => signals }));
/** The files fetched beforehand (flyReady.test.ts). */
const ahead = { skyline: () => null, stop: vi.fn(), dispose: vi.fn() };
const prepared = vi.fn((_: Parameters<typeof prepare>[0]) => ahead);
let fetching: boolean;
vi.mock('@core/city/film/ahead', () => ({ prepare: prepared, fetching: () => fetching }));

const { createEngine } = await import('@core/city/film/joined');
const said: PlayInfo[] = [];
const make = async (more: Partial<EngineOptions> = {}) => {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const o = {
    ...{ tier: 'medium', auto: true, mood: 'dusk', content: { projects: [], skills: [] } },
    ...more,
  } as unknown as Parameters<typeof createEngine>[1];
  return createEngine(canvas, o, { play: (i) => said.push(i) });
};
/** The 3D city draws a frame whenever it is waited for. */
const settle = async () => {
  for (let i = 0; i < 20; i++) {
    await new Promise((f) => setTimeout(f));
    cityCb?.frame?.({ T: 0, opacities: [], active: 0, shift: 0 });
  }
};
const canvases = () => document.querySelectorAll('canvas').length;

beforeEach(() => {
  vi.clearAllMocks();
  said.length = 0;
  document.body.replaceChildren();
  film.resting = true;
  film.section = 1;
  film.rest = ROLE; // the second role, not where the section begins
  fast = true;
  fetching = false;
  signals = STRONG;
  sessionStorage.clear();
  builds = 0;
  build = () => Promise.resolve(city);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('the film, and the 3D city for flying (ADR-137)', () => {
  it('builds nothing before it is asked to fly', async () => {
    await make();
    await settle();
    expect(builds).toBe(0);
    expect(canvases()).toBe(1);
  });

  it('builds the city, sets off at the same stop, and only then takes the film away', async () => {
    const e = await make();
    e.fly();
    await settle();
    expect(city.jumpTo).toHaveBeenLastCalledWith(ROLE);
    expect(city.fly).toHaveBeenCalledOnce();
    expect(film.hold).not.toHaveBeenCalled();
    cityCb.play!({ mode: 'scroll', speed: 0, loading: 0.5 });
    expect(said.at(-1)!.loading).toBeCloseTo(0.89);
    cityCb.play!({ mode: 'flight', speed: 3 });
    expect(film.hold).toHaveBeenLastCalledWith(true);
    expect(said.at(-1)).toMatchObject({ mode: 'flight', speed: 3 });
  });

  it('hands the keys to whichever shows, and the pilot to the city alone', async () => {
    const e = await make();
    e.step(1);
    e.pilot.view(); // no city yet: nothing to do
    expect(film.step).toHaveBeenLastCalledWith(1);
    e.fly();
    await settle();
    cityCb.play!({ mode: 'flight', speed: 3 });
    e.step(-1);
    e.pilot.flip(true);
    expect(film.step).toHaveBeenCalledOnce();
    expect(city.step).toHaveBeenLastCalledWith(-1);
    expect(city.pilot.flip).toHaveBeenLastCalledWith(true);
  });

  it('gives the page back at the stop flown to, and keeps the city for next time', async () => {
    const e = await make();
    e.fly();
    await settle();
    cityCb.play!({ mode: 'flight', speed: 3 });
    e.leave();
    expect(city.leave).toHaveBeenCalled();
    cityCb.play!({ mode: 'scroll', speed: 0, stop: 3 });
    expect(film.hold).toHaveBeenLastCalledWith(false);
    expect(film.jumpTo).toHaveBeenCalledWith(holdRest(3));
    expect(film.bringBack).toHaveBeenCalled();
    e.fly();
    await settle();
    expect(builds).toBe(1);
    expect(city.fly).toHaveBeenCalledTimes(2);
  });

  it('is called off by Escape and by scrolling on, and can be asked again at once', async () => {
    build = (_o, s) =>
      new Promise((_ok, no) =>
        s.addEventListener('abort', () => setTimeout(() => no(s.reason as Error), 5)),
      );
    const e = await make();
    e.fly();
    await settle();
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(said.at(-1)).toEqual({ mode: 'scroll', speed: 0 });
    e.fly();
    expect(said.at(-1)!.loading).toBe(0);
    await new Promise((f) => setTimeout(f, 20));
    expect(builds).toBe(2);
    film.resting = false;
    filmCb.frame!({ T: 1, opacities: [], active: 1, shift: 0 });
    expect(said.at(-1)).toEqual({ mode: 'scroll', speed: 0 });
    await new Promise((f) => setTimeout(f, 20));
    expect(canvases()).toBe(1);
    expect(city.fly).not.toHaveBeenCalled();
  });

  it('goes back to the film when the graphics card is lost in flight', async () => {
    const e = await make();
    e.fly();
    await settle();
    cityCb.play!({ mode: 'flight', speed: 3 });
    cityCb.error!(new Error('lost'));
    expect(film.bringBack).toHaveBeenCalled();
    expect(city.dispose).toHaveBeenCalledOnce();
    expect(said.at(-1)).toMatchObject({ mode: 'scroll', failed: true });
  });

  it('says when the city could not be built, and can try again', async () => {
    build = () => Promise.reject(new Error('no'));
    const e = await make();
    e.fly();
    await settle();
    expect(said.at(-1)!.failed).toBe(true);
    build = () => Promise.resolve(city);
    e.fly();
    await settle();
    expect(city.fly).toHaveBeenCalledOnce();
  });
});

describe('where flying may run badly (ADR-147)', () => {
  const question = () => said.at(-1)!.ask;

  it('asks before anything is loaded, each time until the answer is yes, and then not for the visit', async () => {
    signals = { ...STRONG, gpu: 'Intel(R) UHD Graphics 620', cores: 4, memory: 4 };
    const e = await make();
    e.fly();
    await settle();
    expect(question()).toBe('modest');
    e.leave();
    await settle();
    expect(said.at(-1)).toEqual({ mode: 'scroll', speed: 0 });
    expect(builds).toBe(0);
    e.photo();
    expect(question()).toBe('modest');
    e.anyway!();
    await settle();
    expect(city.photo).toHaveBeenCalledOnce();
    // the next page of this visit
    said.length = 0;
    (await make()).fly();
    await settle();
    expect(city.fly).toHaveBeenCalledOnce();
    expect(said.some((i) => i.ask)).toBe(false);
  });

  it('asks when the city turns out slow, draws nothing meanwhile, and flies if it is wanted', async () => {
    fast = false;
    const e = await make();
    e.fly();
    await settle();
    expect(question()).toBe('slow');
    expect(city.setCovered).toHaveBeenLastCalledWith(true);
    expect(city.fly).not.toHaveBeenCalled();
    e.anyway!();
    await settle();
    expect(city.setCovered).toHaveBeenLastCalledWith(false);
    expect(city.fly).toHaveBeenCalledOnce();
    expect(builds).toBe(1);
  });

  it('gives the city back to whoever stays, and bans nobody: they are asked again, and it is not timed twice', async () => {
    fast = false;
    const e = await make();
    e.fly();
    await settle();
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await settle();
    expect(city.dispose).toHaveBeenCalledOnce();
    expect(canvases()).toBe(1);
    expect(e.grounded).toBe(false);
    e.fly();
    await settle();
    expect([question(), builds]).toEqual(['slow', 1]);
    e.anyway!();
    await settle();
    expect(builds).toBe(2);
    expect(city.easiest).toHaveBeenCalledOnce(); // at its lightest from the start
    expect(fastEnough).toHaveBeenCalledOnce();
    expect(city.fly).toHaveBeenCalledOnce();
  });

  it('offers nothing without graphics, and everything to whoever chose a quality', async () => {
    signals = { webgl2: true, cores: 16, gpu: 'Google SwiftShader' };
    const e = await make();
    expect(e.grounded).toBe(true);
    expect(prepared).not.toHaveBeenCalled();
    e.fly();
    await settle();
    expect(builds).toBe(0);
    expect((await make({ auto: false })).grounded).toBe(false);
  });

  it('forgets the ban of earlier versions', async () => {
    localStorage.setItem('hvs:too-slow-to-fly', String(Date.now()));
    await make();
    expect(localStorage.getItem('hvs:too-slow-to-fly')).toBeNull();
  });
});

describe('getting ready behind the film (ADR-147)', () => {
  it('only while the film rests, has its clips, and nobody waits to fly; and no longer than it is needed', async () => {
    const e = await make();
    const { free } = prepared.mock.lastCall![0];
    expect(free()).toBe(true);
    film.resting = false;
    expect(free()).toBe(false);
    film.resting = true;
    fetching = true;
    expect(free()).toBe(false);
    fetching = false;
    e.fly();
    expect(free()).toBe(false);
    expect(ahead.stop).not.toHaveBeenCalled();
    await settle();
    expect(ahead.stop).toHaveBeenCalledOnce();
    e.dispose();
    expect(ahead.dispose).toHaveBeenCalledOnce();
  });
});
