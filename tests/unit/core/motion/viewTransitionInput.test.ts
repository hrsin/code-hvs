// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createViewTransitionInput } from '@core/motion/viewTransitionInput';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A click that hit-testing sent to <html>, as Chrome does during a view transition. */
function clickHtml(x: number, y: number) {
  document.documentElement.dispatchEvent(
    new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }),
  );
}

/** A pointer event (jsdom has no PointerEvent constructor: a MouseEvent with a pointerId). */
function pointer(type: 'pointerdown' | 'pointerup', target: Element, x: number, y: number) {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(e, 'pointerId', { value: 1 });
  target.dispatchEvent(e);
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createViewTransitionInput', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('replays a click swallowed during a transition onto a persisted link', async () => {
    document.body.innerHTML =
      '<header data-astro-transition-persist="h"><a href="/skills">Skills</a></header>';
    const link = document.querySelector('a')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => link);
    const input = createViewTransitionInput();
    const finished = deferred();
    input.hold({ ready: Promise.resolve(), finished: finished.promise });
    clickHtml(10, 10);
    expect(clicked).not.toHaveBeenCalled();
    finished.resolve();
    await flush();
    expect(clicked).toHaveBeenCalledOnce();
    expect(document.elementFromPoint).toHaveBeenCalledWith(10, 10);
    input.dispose();
  });

  it('arm() catches a click before the transition object exists; it expires unheld', async () => {
    vi.useFakeTimers();
    document.body.innerHTML =
      '<header data-astro-transition-persist="h"><a href="/skills">Skills</a></header>';
    const link = document.querySelector('a')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => link);
    const input = createViewTransitionInput(document, undefined, 1000);
    input.arm();
    clickHtml(3, 3); // between startViewTransition and before-swap
    input.hold({ ready: Promise.resolve(), finished: Promise.resolve() });
    await vi.runAllTimersAsync();
    expect(clicked).toHaveBeenCalledOnce();
    // Armed but never held (no View Transition support): the click is dropped, not replayed.
    input.arm();
    clickHtml(3, 3);
    await vi.advanceTimersByTimeAsync(1001);
    input.hold({ ready: Promise.resolve(), finished: Promise.resolve() });
    await vi.runAllTimersAsync();
    expect(clicked).toHaveBeenCalledOnce();
    vi.useRealTimers();
    input.dispose();
  });

  it('replays a press split by the transition start (WebKit: down on the link, up on <html>, no click)', async () => {
    document.body.innerHTML =
      '<header data-astro-transition-persist="h"><a href="/projects">Projects</a></header>';
    const link = document.querySelector('a')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => link);
    const input = createViewTransitionInput();
    const finished = deferred();
    pointer('pointerdown', link, 20, 20); // just before the snapshot takes over hit-testing
    input.hold({ ready: Promise.resolve(), finished: finished.promise });
    pointer('pointerup', document.documentElement, 20, 20); // WebKit then fires no click at all
    finished.resolve();
    await flush();
    expect(clicked).toHaveBeenCalledOnce();
    input.dispose();
  });

  it('a split press replays once even when the browser also fires a click on <html>', async () => {
    document.body.innerHTML =
      '<header data-astro-transition-persist="h"><a href="/projects">Projects</a></header>';
    const link = document.querySelector('a')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => link);
    const input = createViewTransitionInput();
    const finished = deferred();
    input.hold({ ready: Promise.resolve(), finished: finished.promise });
    pointer('pointerdown', document.documentElement, 20, 20);
    pointer('pointerup', document.documentElement, 20, 20);
    clickHtml(20, 20);
    finished.resolve();
    await flush();
    expect(clicked).toHaveBeenCalledOnce();
    input.dispose();
  });

  it('a press on the snapshot released just after the transition ended still activates the link', async () => {
    document.body.innerHTML =
      '<header data-astro-transition-persist="h"><a href="/projects">Projects</a></header>';
    const link = document.querySelector('a')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => link);
    const input = createViewTransitionInput();
    const finished = deferred();
    input.hold({ ready: Promise.resolve(), finished: finished.promise });
    pointer('pointerdown', document.documentElement, 20, 20); // pressed on the snapshot
    finished.resolve();
    await flush(); // transition over, nothing recorded yet
    expect(clicked).not.toHaveBeenCalled();
    pointer('pointerup', link, 20, 20); // released on the live link: the browser clicks <html>
    clickHtml(20, 20);
    expect(clicked).toHaveBeenCalledOnce();
    input.dispose();
  });

  it('never turns a press that started elsewhere into a click on the link under the release', async () => {
    document.body.innerHTML =
      '<header data-astro-transition-persist="h"><a href="/a">A</a><a href="/b">B</a></header>';
    const [a, b] = [...document.querySelectorAll('a')];
    const clicked = vi.fn((e: Event) => e.preventDefault());
    b!.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => b!);
    const input = createViewTransitionInput();
    const finished = deferred();
    pointer('pointerdown', a!, 5, 5); // pressed on A, dragged, released over B
    input.hold({ ready: Promise.resolve(), finished: finished.promise });
    pointer('pointerup', document.documentElement, 40, 5);
    pointer('pointerdown', document.body, 60, 5); // pressed on plain content (text selection)
    pointer('pointerup', document.documentElement, 40, 5);
    finished.resolve();
    await flush();
    expect(clicked).not.toHaveBeenCalled();
    input.dispose();
  });

  it('never replays onto content the swap replaced', async () => {
    document.body.innerHTML = '<main><a href="/elsewhere">x</a></main>';
    const link = document.querySelector('a')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    document.elementFromPoint = vi.fn(() => link);
    const input = createViewTransitionInput();
    const finished = deferred();
    input.hold({ ready: Promise.resolve(), finished: finished.promise });
    clickHtml(5, 5);
    finished.resolve();
    await flush();
    expect(clicked).not.toHaveBeenCalled();
    input.dispose();
  });

  it('ignores clicks outside a transition, and handles rejected ready/finished', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    document.elementFromPoint = vi.fn(() => null);
    const input = createViewTransitionInput();
    clickHtml(1, 1); // no transition held
    const ready = deferred();
    const finished = deferred();
    input.hold({ ready: ready.promise, finished: finished.promise });
    ready.reject(new DOMException('DOM update timed out', 'TimeoutError'));
    finished.reject(new DOMException('DOM update timed out', 'TimeoutError'));
    await flush();
    await flush();
    expect(document.elementFromPoint).not.toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
    process.off('unhandledRejection', unhandled);
    input.dispose();
  });
});
