// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { complete, registry } from '../../helpers/gsapMock';
import { stubMatchMedia } from '../../helpers/dom';
import { isScrollLocked } from '@core/utils/scrollLock';

vi.mock('gsap', async () => (await import('../../helpers/gsapMock')).gsapModule());
vi.mock('gsap/CustomEase', async () => (await import('../../helpers/gsapMock')).customEaseModule());

const {
  gateProgress,
  runLoader,
  hasBootedThisSession,
  windowLoadSource,
  LOADER_DONE_EVENT,
  LOADER_TIMING,
  LOADER_LATE_CLASS,
} = await import('@core/motion/loaderController');

function manual() {
  let cb: (p: number) => void = () => {};
  return {
    source: { subscribe: (f: (p: number) => void) => ((cb = f), () => {}) },
    emit: (p: number) => cb(p),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  registry.reset();
  sessionStorage.clear();
  stubMatchMedia({ reduced: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('gateProgress', () => {
  it('holds at 0.99 until loaded AND the minimum time passed', () => {
    const real = manual();
    const gate = gateProgress(real.source, { minMs: 1200, maxMs: 6000 });
    const seen: number[] = [];
    gate.source.subscribe((p) => seen.push(p));
    real.emit(1);
    expect(seen.at(-1)).toBe(0.99);
    vi.advanceTimersByTime(1200);
    expect(seen.at(-1)).toBe(1);
    gate.dispose();
  });

  it('forces 1 at the maximum time even if loading never finishes', () => {
    const real = manual();
    const gate = gateProgress(real.source, { minMs: 1200, maxMs: 6000 });
    const seen: number[] = [];
    gate.source.subscribe((p) => seen.push(p));
    real.emit(0.3);
    vi.advanceTimersByTime(5999);
    expect(seen.at(-1)).toBe(0.3);
    vi.advanceTimersByTime(1);
    expect(seen.at(-1)).toBe(1);
    gate.dispose();
  });

  it('skip forces 1 immediately; progress never goes backwards', () => {
    const real = manual();
    const gate = gateProgress(real.source, { minMs: 1200, maxMs: 6000 });
    const seen: number[] = [];
    gate.source.subscribe((p) => seen.push(p));
    real.emit(0.5);
    real.emit(0.2);
    expect(seen.at(-1)).toBe(0.5);
    gate.skip();
    expect(seen.at(-1)).toBe(1);
    gate.dispose();
  });
});

describe('runLoader', () => {
  function mount() {
    document.body.innerHTML = `<main id="main"></main><div data-loader>
      <div data-loader-content><button data-loader-skip>Skip</button></div></div>`;
    return {
      el: document.querySelector<HTMLElement>('[data-loader]')!,
      main: document.getElementById('main')!,
    };
  }

  it('busy + scroll-locked while running; removed, unlocked and remembered afterwards', async () => {
    const { el, main } = mount();
    const real = manual();
    const done = vi.fn();
    document.addEventListener(LOADER_DONE_EVENT, done);
    const run = runLoader({ el, main, source: real.source, elapsedMs: 0 });
    expect(el.dataset.loaderState).toBe('full');
    expect(main.getAttribute('aria-busy')).toBe('true');
    expect(isScrollLocked()).toBe(true);

    real.emit(1);
    vi.advanceTimersByTime(LOADER_TIMING.minMs);
    complete(registry.timelines.at(-1)!); // the exit timeline
    await run.finished;
    expect(document.querySelector('[data-loader]')).toBeNull();
    expect(main.hasAttribute('aria-busy')).toBe(false);
    expect(isScrollLocked()).toBe(false);
    expect(hasBootedThisSession()).toBe(true);
    expect(done).toHaveBeenCalledTimes(1);
    document.removeEventListener(LOADER_DONE_EVENT, done);
  });

  it('the Skip button ends it early; a repeat visit is short', async () => {
    sessionStorage.setItem('hvs:booted', '1');
    const { el, main } = mount();
    const run = runLoader({ el, main, source: manual().source, elapsedMs: 0 });
    expect(el.dataset.loaderState).toBe('short');
    el.querySelector<HTMLButtonElement>('[data-loader-skip]')!.click();
    complete(registry.timelines.at(-1)!);
    await run.finished;
    expect(document.querySelector('[data-loader]')).toBeNull();
  });

  it('the 6s cap counts from navigation start: a late script shortens or skips the loader', async () => {
    const done = vi.fn();
    document.addEventListener(LOADER_DONE_EVENT, done);
    let { el, main } = mount();
    let run = runLoader({ el, main, source: manual().source, elapsedMs: 5000 });
    vi.advanceTimersByTime(1000); // only the remaining second, not another 6s
    complete(registry.timelines.at(-1)!);
    await run.finished;
    expect(document.querySelector('[data-loader]')).toBeNull();
    expect(done).toHaveBeenCalledTimes(1);

    ({ el, main } = mount());
    run = runLoader({ el, main, source: manual().source, elapsedMs: 12_000 });
    await run.finished; // no motion, no busy state, gone at once
    expect(document.querySelector('[data-loader]')).toBeNull();
    expect(main.hasAttribute('aria-busy')).toBe(false);
    expect(isScrollLocked()).toBe(false);
    expect(done).toHaveBeenCalledTimes(2);

    ({ el, main } = mount());
    document.documentElement.classList.add(LOADER_LATE_CLASS); // the inline timer already fired
    await runLoader({ el, main, source: manual().source, elapsedMs: 0 }).finished;
    expect(document.querySelector('[data-loader]')).toBeNull();
    document.documentElement.classList.remove(LOADER_LATE_CLASS);
    document.removeEventListener(LOADER_DONE_EVENT, done);
  });

  it('a stalled motion is force-finished after max + 2s', async () => {
    const { el, main } = mount();
    const run = runLoader({ el, main, source: manual().source, elapsedMs: 0 });
    vi.advanceTimersByTime(LOADER_TIMING.maxMs + 2000);
    await run.finished;
    expect(document.querySelector('[data-loader]')).toBeNull();
  });
});

describe('windowLoadSource', () => {
  it('reports readiness and 1 on load', () => {
    const seen: number[] = [];
    const off = windowLoadSource().subscribe((p) => seen.push(p));
    window.dispatchEvent(new Event('load'));
    expect(seen.at(-1)).toBe(1);
    off();
  });
});
