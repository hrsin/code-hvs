// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { complete, gsapStub, registry, type FakeTimeline } from '../../helpers/gsapMock';
import { stubMatchMedia } from '../../helpers/dom';

vi.mock('gsap', async () => (await import('../../helpers/gsapMock')).gsapModule());
vi.mock('gsap/CustomEase', async () => (await import('../../helpers/gsapMock')).customEaseModule());

const { loaderSequence } = await import('@core/motion/loaderSequence');

function manualSource() {
  let cb: ((p: number) => void) | null = null;
  const unsub = vi.fn(() => (cb = null));
  return {
    source: { subscribe: (f: (p: number) => void) => ((cb = f), unsub) },
    emit: (p: number) => cb?.(p),
    unsub,
  };
}

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

let root: HTMLElement;
beforeEach(() => {
  registry.reset();
  vi.clearAllMocks();
  document.body.innerHTML = `<div id="l">
    <div data-loader-shutter></div><div data-loader-shutter></div>
    <div data-loader-content><svg data-loader-mono><path/><path/></svg>
    <p data-loader-line>a</p><p data-loader-line>b</p>
    <span data-loader-bar></span><span data-loader-pct></span></div></div>`;
  root = document.getElementById('l')!;
});

describe('loaderSequence', () => {
  it('plays the intro, tracks progress, exits at 1 and resolves after the outro', async () => {
    stubMatchMedia({ reduced: false });
    const { source, emit, unsub } = manualSource();
    const h = loaderSequence(root, source);
    const intro = registry.timelines[0]!;
    expect(intro.calls.filter(([m]) => m === 'fromTo')).toHaveLength(2);

    emit(0.42);
    expect(root.querySelector('[data-loader-pct]')!.textContent).toBe('42%');
    expect(gsapStub.to).toHaveBeenCalledWith(
      root.querySelector('[data-loader-bar]'),
      expect.objectContaining({ scaleX: 0.42 }),
    );

    let done = false;
    void h.finished.then(() => (done = true));
    emit(1);
    expect(unsub).toHaveBeenCalled();
    expect(intro.progress()).toBe(1); // a skip/early finish completes the intro instantly
    const outro: FakeTimeline = registry.timelines[1]!;
    const shutterMoves = outro.calls.filter(
      ([m, , v]) => m === 'to' && (v as { yPercent?: number }).yPercent,
    );
    expect(shutterMoves).toHaveLength(2);
    await flush();
    expect(done).toBe(false);
    complete(outro);
    await flush();
    expect(done).toBe(true);
  });

  it('reduced motion: no intro animation, the exit is a fade only', () => {
    stubMatchMedia({ reduced: true });
    const { source, emit } = manualSource();
    loaderSequence(root, source);
    expect(registry.timelines[0]!.calls).toHaveLength(0);
    emit(1);
    const outro = registry.timelines[1]!;
    expect(outro.calls).toHaveLength(1);
    expect(outro.calls[0]![2]).toMatchObject({ autoAlpha: 0 });
  });

  it('short (repeat visit): no intro', () => {
    stubMatchMedia({ reduced: false });
    loaderSequence(root, manualSource().source, { short: true });
    expect(registry.timelines[0]!.calls).toHaveLength(0);
  });

  it('handles a source that reports 1 synchronously', () => {
    stubMatchMedia({ reduced: false });
    const unsub = vi.fn();
    loaderSequence(root, { subscribe: (cb) => (cb(1), unsub) });
    expect(unsub).toHaveBeenCalled();
    expect(registry.timelines).toHaveLength(2);
  });

  it('kill() hides the loader, unsubscribes and resolves', async () => {
    stubMatchMedia({ reduced: false });
    const { source, unsub } = manualSource();
    const h = loaderSequence(root, source);
    h.kill();
    expect(unsub).toHaveBeenCalled();
    expect(gsapStub.set).toHaveBeenCalledWith(root, { autoAlpha: 0 });
    let done = false;
    void h.finished.then(() => (done = true));
    await flush();
    expect(done).toBe(true);
  });
});
