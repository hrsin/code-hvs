// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { complete, gsapStub, registry } from '../../helpers/gsapMock';
import { stubMatchMedia } from '../../helpers/dom';

vi.mock('gsap', async () => (await import('../../helpers/gsapMock')).gsapModule());
vi.mock('gsap/CustomEase', async () => (await import('../../helpers/gsapMock')).customEaseModule());

const { createTransitionController, focusHeading } = await import('@core/motion/transitions');

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const completeAll = () => registry.timelines.forEach((t) => complete(t));

let overlay: HTMLElement;
let main: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers();
  registry.reset();
  vi.clearAllMocks();
  stubMatchMedia({ reduced: false });
  document.body.innerHTML = '<div id="o"></div><main id="m"><h1>Title</h1><p>x</p></main>';
  overlay = document.getElementById('o')!;
  main = document.getElementById('m')!;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const make = () => createTransitionController({ overlay, main: () => main, watchdogMs: 1000 });

describe('transition controller', () => {
  it('leave → covered → enter → idle, focusing the h1 and resetting styles', async () => {
    const t = make();
    const left = t.leave();
    expect(t.state).toBe('leaving');
    completeAll();
    await left;
    expect(t.state).toBe('covered');

    registry.reset();
    const entered = t.enter();
    expect(t.state).toBe('entering');
    expect(document.activeElement?.tagName).toBe('H1');
    completeAll();
    await entered;
    expect(t.state).toBe('idle');
    expect(gsapStub.set).toHaveBeenCalledWith(overlay, expect.objectContaining({ autoAlpha: 0 }));
  });

  it('a second leave while leaving reuses the running motion (no restart, no flash)', () => {
    const t = make();
    const a = t.leave();
    const count = registry.timelines.length;
    const b = t.leave({ reverse: true });
    expect(b).toBe(a);
    expect(registry.timelines.length).toBe(count);
    expect(registry.timelines.some((tl) => tl.killed)).toBe(false);
  });

  it('a leave during an enter kills the enter; the stale enter does not reset the new leave', async () => {
    const t = make();
    const entered = t.enter();
    const enterTimelines = [...registry.timelines];
    void t.leave();
    expect(enterTimelines.every((tl) => tl.killed)).toBe(true);
    expect(t.state).toBe('leaving');
    await entered;
    await flush();
    expect(t.state).toBe('leaving');
  });

  it('the watchdog resets a leave that is never followed by an enter', () => {
    const t = make();
    void t.leave();
    vi.advanceTimersByTime(1000);
    expect(t.state).toBe('idle');
    expect(gsapStub.set).toHaveBeenCalledWith(overlay, expect.objectContaining({ autoAlpha: 0 }));
    expect(gsapStub.set).toHaveBeenCalledWith(
      main,
      expect.objectContaining({ clearProps: expect.any(String) }),
    );
  });

  it('the watchdog also resets an enter whose motion never finishes', async () => {
    const t = make();
    const entered = t.enter();
    expect(t.state).toBe('entering');
    vi.advanceTimersByTime(1000);
    await entered; // killed handles settle, so the awaiting navigation never hangs
    expect(t.state).toBe('idle');
    expect(gsapStub.set).toHaveBeenCalledWith(overlay, expect.objectContaining({ autoAlpha: 0 }));
  });

  it('a finished enter disarms its watchdog', async () => {
    const t = make();
    const entered = t.enter();
    completeAll();
    await entered;
    const left = t.leave();
    vi.advanceTimersByTime(999); // the old enter's timer must not cut the new leave short
    expect(t.state).toBe('leaving');
    void left;
  });

  it('enter({focus:false}) leaves focus alone; focusHeading copes with no h1', () => {
    const t = make();
    void t.enter({ focus: false });
    expect(document.activeElement).toBe(document.body);
    expect(focusHeading(document.createElement('div'))).toBe(false);
    expect(focusHeading(main)).toBe(true);
    expect(main.querySelector('h1')!.getAttribute('tabindex')).toBe('-1');
  });
});
