import { afterEach, describe, expect, it, vi } from 'vitest';
import * as counter from '@core/behaviors/counter';
import * as cursorLabel from '@core/behaviors/cursorLabel';
import { DEFAULT_BEHAVIORS, type BehaviorName } from '@core/behaviors';
import * as parallax from '@core/behaviors/parallax';
import * as sound from '@core/behaviors/sound';
import * as tilt from '@core/behaviors/tilt';
import { el, pointer, setupBehaviorTest } from '../../helpers/behavior';
import { stubIntersectionObserver } from '../../helpers/dom';
import { LOADER_DONE_EVENT, LOADER_LATE_CLASS } from '@core/motion/loaderSignal';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => ctx?.teardown());

describe('registry defaults', () => {
  it('registers all seventeen behaviors with unique names', () => {
    const names = DEFAULT_BEHAVIORS.map((b) => b.name);
    const expected: BehaviorName[] = [
      'magnetic',
      'ripple',
      'reveal',
      'scramble',
      'glitch',
      'tilt',
      'counter',
      'parallax',
      'cursorLabel',
      'sound',
      'soundToggle',
      'tooltip',
      'modal',
      'scrollTo',
      'sceneHighlight',
      'hscroll',
      'drawLine',
      'copyText',
      'filterGrid',
      'constellation',
      'contactForm',
    ];
    expect(names).toEqual(expected);
  });
});

describe('tilt', () => {
  it('sets tilt vars from the pointer and clears them on leave/cleanup', () => {
    ctx = setupBehaviorTest();
    const node = el('<article>c</article>', { left: 0, top: 0, width: 200, height: 100 });
    const cleanup = tilt.attach(node, { max: 10 });
    node.dispatchEvent(pointer('pointermove', { clientX: 200, clientY: 0 }));
    vi.advanceTimersToNextFrame();
    expect(node.style.getPropertyValue('--tilt-x')).toBe('10.00deg');
    expect(node.style.getPropertyValue('--tilt-y')).toBe('10.00deg');
    node.dispatchEvent(pointer('pointerleave'));
    expect(node.style.getPropertyValue('--tilt-x')).toBe('');
    cleanup();
    expect(node.hasAttribute(tilt.HOST_ATTR)).toBe(false);
    expect(ctx.listeners.count()).toBe(0);
  });

  it('is a no-op on touch or reduced motion', () => {
    ctx = setupBehaviorTest({ finePointer: false });
    tilt.attach(el('<div>x</div>'), {})();
    ctx.mm.set({ reduced: true, finePointer: true });
    const node = el('<div>x</div>');
    tilt.attach(node, {})();
    expect(node.hasAttribute(tilt.HOST_ATTR)).toBe(false);
    expect(ctx.listeners.count()).toBe(0);
  });
});

describe('counter', () => {
  it.each([
    ['20x', { prefix: '', value: 20, suffix: 'x' }, '10x'],
    ['190+', { prefix: '', value: 190, suffix: '+' }, '95+'],
    ['60%', { prefix: '', value: 60, suffix: '%' }, '30%'],
    ['~1,200 hrs', { prefix: '~', value: 1200, suffix: ' hrs' }, '~600 hrs'],
    ['3.5k', { prefix: '', value: 3.5, suffix: 'k' }, '1.8k'],
  ])('parses and formats %s', (text, expected, half) => {
    const parts = counter.parseCount(text)!;
    expect(parts).toMatchObject(expected);
    expect(counter.formatCount(parts, parts.value)).toBe(text);
    expect(counter.formatCount(parts, parts.value / 2)).toBe(half);
  });

  it('counts up on intersection, ends on the exact text, restores on cleanup', () => {
    ctx = setupBehaviorTest();
    const io = stubIntersectionObserver();
    const node = el('<span>190+</span>');
    const cleanup = counter.attach(node, { duration: 1000 });
    const visual = node.querySelector('[aria-hidden="true"]')!;
    expect(node.querySelector('.visually-hidden')!.textContent).toBe('190+');
    expect(visual.textContent).toBe('0+');
    io.trigger(node, true);
    vi.advanceTimersByTime(500);
    const mid = Number.parseInt(visual.textContent!, 10);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(190);
    vi.advanceTimersByTime(600);
    expect(visual.textContent).toBe('190+');
    cleanup();
    expect(node.innerHTML).toBe('190+');
    expect(io.active()).toBe(0);
  });

  it('afterLoader waits for the boot loader before watching the viewport', () => {
    ctx = setupBehaviorTest();
    const io = stubIntersectionObserver();
    const node = el('<span>20x</span>');
    const loader = document.body.appendChild(document.createElement('div'));
    loader.setAttribute('data-loader', '');
    const cleanup = counter.attach(node, { duration: 1000, afterLoader: true });
    const visual = node.querySelector('[aria-hidden="true"]')!;
    io.trigger(node, true);
    vi.advanceTimersByTime(1100);
    expect(visual.textContent).toBe('0x');
    loader.remove();
    document.dispatchEvent(new CustomEvent(LOADER_DONE_EVENT));
    io.trigger(node, true);
    vi.advanceTimersByTime(1100);
    expect(visual.textContent).toBe('20x');
    cleanup();
    expect(io.active()).toBe(0);
    expect(ctx.listeners.count()).toBe(0);
  });

  it('afterLoader leaves the value as is when the loader arrived late (slow network)', () => {
    ctx = setupBehaviorTest();
    stubIntersectionObserver();
    const node = el('<span>20x</span>');
    const loader = document.body.appendChild(document.createElement('div'));
    loader.setAttribute('data-loader', '');
    document.documentElement.classList.add(LOADER_LATE_CLASS);
    counter.attach(node, { afterLoader: true })();
    expect(node.innerHTML).toBe('20x');
    document.documentElement.classList.remove(LOADER_LATE_CLASS);
  });

  it('leaves the value untouched under reduced motion or without a number', () => {
    ctx = setupBehaviorTest({ reduced: true });
    stubIntersectionObserver();
    const node = el('<span>20x</span>');
    counter.attach(node, {})();
    expect(node.innerHTML).toBe('20x');
    expect(counter.parseCount('n/a')).toBeNull();
  });
});

describe('parallax', () => {
  it('offsets on scroll, stops under reduced motion, cleans up', () => {
    ctx = setupBehaviorTest();
    window.innerHeight = 800;
    const node = el('<div>p</div>', { left: 0, top: 800, width: 100, height: 200 });
    const cleanup = parallax.attach(node, { speed: -0.1, max: 40 });
    vi.advanceTimersToNextFrame();
    // centre 900 vs viewport centre 400 → 500 × -0.1 = -50 → clamped to -40
    expect(node.style.translate).toMatch(/-40px/);
    ctx.mm.set({ reduced: true });
    expect(node.style.translate).toBe('');
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersToNextFrame();
    expect(node.style.translate).toBe('');
    cleanup();
    expect(ctx.listeners.count()).toBe(0);
    expect(ctx.mm.listenerCount()).toBe(0);
  });
});

describe('cursorLabel', () => {
  it('announces the label on enter and clears it on leave', () => {
    ctx = setupBehaviorTest();
    const seen: (string | null)[] = [];
    const onLabel = (e: Event) =>
      seen.push((e as CustomEvent<cursorLabel.CursorLabelDetail>).detail.label);
    document.addEventListener(cursorLabel.CURSOR_LABEL_EVENT, onLabel);
    const node = el('<a href="#" data-cursor-label="OPEN">x</a>');
    const cleanup = cursorLabel.attach(node, {});
    node.dispatchEvent(pointer('pointerenter'));
    node.dispatchEvent(pointer('pointerleave'));
    node.dispatchEvent(pointer('pointerenter'));
    cleanup(); // clears a label that is still showing
    expect(seen).toEqual(['OPEN', null, 'OPEN', null]);
    document.removeEventListener(cursorLabel.CURSOR_LABEL_EVENT, onLabel);
    expect(ctx.listeners.count()).toBe(0);
  });

  it('is a no-op on touch', () => {
    ctx = setupBehaviorTest({ finePointer: false });
    cursorLabel.attach(el('<a data-cursor-label="X">x</a>'), {})();
    expect(ctx.listeners.count()).toBe(0);
  });
});

describe('sound', () => {
  function stubAudio() {
    const start = vi.fn();
    const param = () => ({
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    });
    const Ctor = vi.fn(function (this: Record<string, unknown>) {
      Object.assign(this, {
        state: 'running',
        currentTime: 0,
        destination: {},
        createOscillator: () => ({
          type: '',
          frequency: param(),
          connect: (n: unknown) => n,
          start,
          stop: vi.fn(),
        }),
        createGain: () => ({ gain: param(), connect: (n: unknown) => n }),
      });
    });
    vi.stubGlobal('AudioContext', Ctor);
    window.AudioContext = Ctor as unknown as typeof AudioContext;
    return { Ctor, start };
  }

  afterEach(() => {
    sound.resetSoundForTests();
    localStorage.clear();
  });

  it('is off by default: clicking creates no AudioContext', () => {
    ctx = setupBehaviorTest();
    const { Ctor } = stubAudio();
    const node = el('<button>b</button>');
    const cleanup = sound.attach(node, {});
    node.click();
    expect(sound.isSoundEnabled()).toBe(false);
    expect(Ctor).not.toHaveBeenCalled();
    cleanup();
    expect(ctx.listeners.count()).toBe(0);
  });

  it('plays after the global toggle is on, persisted in localStorage', () => {
    ctx = setupBehaviorTest();
    const { start } = stubAudio();
    sound.setSoundEnabled(true);
    expect(localStorage.getItem(sound.SOUND_STORAGE_KEY)).toBe('on');
    const node = el('<button>b</button>');
    const cleanup = sound.attach(node, { on: 'both' });
    node.click();
    node.dispatchEvent(pointer('pointerenter'));
    expect(start).toHaveBeenCalledTimes(2);
    cleanup();
    expect(ctx.listeners.count()).toBe(0);
  });

  it('survives storage that throws', () => {
    ctx = setupBehaviorTest();
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(sound.isSoundEnabled()).toBe(false);
    expect(() => sound.setSoundEnabled(true)).not.toThrow();
    expect(sound.isSoundEnabled()).toBe(true); // in-memory fallback
    get.mockRestore();
    set.mockRestore();
  });
});
