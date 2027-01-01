// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as glitch from '@core/behaviors/glitch';
import * as magnetic from '@core/behaviors/magnetic';
import * as reveal from '@core/behaviors/reveal';
import * as ripple from '@core/behaviors/ripple';
import * as scramble from '@core/behaviors/scramble';
import { durMs } from '@design/generated/tokens';
import { el, pointer, setupBehaviorTest } from '../../helpers/behavior';
import { stubIntersectionObserver } from '../../helpers/dom';
import { LOADER_DONE_EVENT, LOADER_LATE_CLASS } from '@core/motion/loaderSignal';

let ctx: ReturnType<typeof setupBehaviorTest>;
const addLoader = () => {
  const loader = document.createElement('div');
  loader.setAttribute('data-loader', '');
  return document.body.appendChild(loader);
};
afterEach(() => ctx?.teardown());

describe('magnetic', () => {
  it('follows the pointer within max, resets on leave, cleans up', () => {
    ctx = setupBehaviorTest();
    const node = el('<button>b</button>');
    const cleanup = magnetic.attach(node, { strength: 0.5, max: 10 });
    expect(ctx.listeners.count()).toBe(2);
    node.dispatchEvent(pointer('pointermove', { clientX: 90, clientY: 20 }));
    vi.advanceTimersToNextFrame();
    // (90-50)*0.5 = 20, clamped to 10; y = 0 (jsdom serialises "10px 0px" as "10px").
    expect(node.style.translate).toMatch(/^10px/);
    node.dispatchEvent(pointer('pointerleave'));
    expect(node.style.translate).toBe('');
    cleanup();
    expect(ctx.listeners.count()).toBe(0);
  });

  it('is a no-op on touch and inert under reduced motion', () => {
    ctx = setupBehaviorTest({ finePointer: false });
    const node = el('<button>b</button>');
    magnetic.attach(node, {})();
    expect(ctx.listeners.count()).toBe(0);
    ctx.teardown();

    ctx = setupBehaviorTest({ reduced: true });
    const n2 = el('<button>b</button>');
    const c2 = magnetic.attach(n2, {});
    n2.dispatchEvent(pointer('pointermove', { clientX: 90, clientY: 20 }));
    vi.advanceTimersToNextFrame();
    expect(n2.style.translate).toBe('');
    c2();
    expect(ctx.listeners.count()).toBe(0);
  });
});

describe('ripple', () => {
  it('adds an ink span at the pointer and removes it after the animation', () => {
    ctx = setupBehaviorTest();
    const node = el('<button>b</button>');
    const cleanup = ripple.attach(node);
    expect(node.hasAttribute(ripple.HOST_ATTR)).toBe(true);
    node.dispatchEvent(pointer('pointerdown', { clientX: 10, clientY: 10 }));
    const ink = node.querySelector<HTMLElement>(`.${ripple.INK_CLASS}`)!;
    expect(ink.getAttribute('aria-hidden')).toBe('true');
    expect(ink.style.width).toBe('200px');
    vi.advanceTimersByTime(durMs.slow + durMs.instant);
    expect(node.querySelector(`.${ripple.INK_CLASS}`)).toBeNull();
    node.dispatchEvent(pointer('pointerdown'));
    cleanup();
    expect(node.querySelector(`.${ripple.INK_CLASS}`)).toBeNull();
    expect(node.hasAttribute(ripple.HOST_ATTR)).toBe(false);
    expect(ctx.listeners.count()).toBe(0);
  });

  it('does nothing when disabled or under reduced motion', () => {
    ctx = setupBehaviorTest();
    const node = el('<button disabled>b</button>');
    const c = ripple.attach(node);
    node.dispatchEvent(pointer('pointerdown'));
    expect(node.querySelector(`.${ripple.INK_CLASS}`)).toBeNull();
    c();
    ctx.mm.set({ reduced: true });
    const n2 = el('<button>b</button>');
    const c2 = ripple.attach(n2);
    n2.dispatchEvent(pointer('pointerdown'));
    expect(n2.querySelector(`.${ripple.INK_CLASS}`)).toBeNull();
    c2();
  });
});

describe('reveal', () => {
  it('hides until intersecting, then shows once and disconnects', () => {
    ctx = setupBehaviorTest();
    const io = stubIntersectionObserver();
    const node = el('<section>s</section>');
    const cleanup = reveal.attach(node, { delay: 120 });
    expect(node.getAttribute(reveal.STATE_ATTR)).toBe('hidden');
    expect(node.style.getPropertyValue('--reveal-delay')).toBe('120ms');
    io.trigger(node, true);
    expect(node.getAttribute(reveal.STATE_ATTR)).toBe('shown');
    cleanup();
    expect(node.hasAttribute(reveal.STATE_ATTR)).toBe(false);
    expect(io.active()).toBe(0);
    expect(ctx.mm.listenerCount()).toBe(0);
  });

  it('never hides content under reduced motion, and reveals if it switches on', () => {
    ctx = setupBehaviorTest({ reduced: true });
    stubIntersectionObserver();
    const node = el('<section>s</section>');
    reveal.attach(node, {})();
    expect(node.hasAttribute(reveal.STATE_ATTR)).toBe(false);

    ctx.mm.set({ reduced: false });
    const n2 = el('<section>s</section>');
    const c2 = reveal.attach(n2, {});
    ctx.mm.set({ reduced: true });
    expect(n2.getAttribute(reveal.STATE_ATTR)).toBe('shown');
    c2();
  });
});

describe('scramble', () => {
  it('keeps the real text for screen readers and settles back to it', () => {
    ctx = setupBehaviorTest();
    const node = el('<button><span data-scramble-target>Launch</span></button>');
    const cleanup = scramble.attach(node, { duration: 300 });
    const label = node.querySelector('[data-scramble-target]')!;
    expect(label.querySelector('.visually-hidden')!.textContent).toBe('Launch');
    const visual = label.querySelector('[aria-hidden="true"]')!;
    const glyphs = visual.firstChild;
    node.dispatchEvent(pointer('pointerenter'));
    vi.advanceTimersByTime(50);
    expect(visual.textContent).toHaveLength(6);
    vi.advanceTimersByTime(400);
    expect(visual.textContent).toBe('Launch');
    // Same Text node throughout: WebKit drops a click whose mousedown node was replaced (T5).
    expect(visual.firstChild).toBe(glyphs);
    expect(visual.childNodes).toHaveLength(1);
    cleanup();
    expect(label.textContent).toBe('Launch');
    expect(label.children).toHaveLength(0);
    expect(ctx.listeners.count()).toBe(0);
  });

  it("'loader' trigger waits for the boot loader to exit", () => {
    ctx = setupBehaviorTest();
    const node = el('<h1>Harsh</h1>');
    const loader = addLoader();
    const cleanup = scramble.attach(node, { trigger: 'loader', duration: 300 });
    const visual = node.querySelector('[aria-hidden="true"]')!;
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0);
    vi.advanceTimersByTime(100);
    expect(visual.textContent).toBe('Harsh');
    loader.remove();
    document.dispatchEvent(new CustomEvent(LOADER_DONE_EVENT));
    vi.advanceTimersByTime(50);
    expect(visual.textContent).not.toBe('Harsh');
    expect(node.style.height).not.toBe('');
    vi.advanceTimersByTime(400);
    expect(visual.textContent).toBe('Harsh');
    expect(node.style.height).toBe('');
    spy.mockRestore();
    cleanup();
    expect(ctx.listeners.count()).toBe(0);
  });

  it("'loader' trigger does not scramble when the loader arrived late (slow network)", () => {
    ctx = setupBehaviorTest();
    const node = el('<h1>Harsh</h1>');
    const loader = addLoader();
    document.documentElement.classList.add(LOADER_LATE_CLASS);
    const cleanup = scramble.attach(node, { trigger: 'loader', duration: 300 });
    loader.remove();
    document.dispatchEvent(new CustomEvent(LOADER_DONE_EVENT));
    vi.advanceTimersByTime(50);
    expect(node.querySelector('[aria-hidden="true"]')!.textContent).toBe('Harsh');
    cleanup();
    document.documentElement.classList.remove(LOADER_LATE_CLASS);
  });

  it("'loader' trigger runs at once without a loader and cancels cleanly", async () => {
    ctx = setupBehaviorTest();
    const node = el('<h1>Singh</h1>');
    scramble.attach(node, { trigger: 'loader', duration: 300 })();
    await Promise.resolve();
    expect(node.textContent).toBe('Singh');
    expect(ctx.listeners.count()).toBe(0);

    const n2 = el('<h1>Singh</h1>');
    const loader = addLoader();
    scramble.attach(n2, { trigger: 'loader' })();
    expect(ctx.listeners.count()).toBe(0);
    loader.remove();
  });

  it('frame function preserves length and whitespace', () => {
    expect(scramble.scrambleFrame('A B', 0, '#', () => 0)).toBe('# #');
    expect(scramble.scrambleFrame('A B', 1, '#')).toBe('A B');
  });

  it('is disabled under reduced motion', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const node = el('<span>hi</span>');
    scramble.attach(node, {})();
    expect(node.innerHTML).toBe('hi');
    expect(ctx.listeners.count()).toBe(0);
  });
});

describe('glitch', () => {
  it('flashes at most 3 times per second under constant hovering', () => {
    ctx = setupBehaviorTest();
    const node = el('<button>b</button>');
    let flashes = 0;
    const cleanup = glitch.attach(node, { gap: 0 }); // gap is clamped to MIN_GAP_MS
    const orig = node.setAttribute.bind(node);
    node.setAttribute = (n: string, v: string) => {
      if (n === glitch.ACTIVE_ATTR) flashes++;
      orig(n, v);
    };
    for (let t = 0; t < 1000; t += 20) {
      node.dispatchEvent(pointer('pointerenter'));
      vi.advanceTimersByTime(20);
    }
    expect(flashes).toBeLessThanOrEqual(3);
    expect(flashes).toBeGreaterThan(0);
    cleanup();
    expect(node.hasAttribute(glitch.ACTIVE_ATTR)).toBe(false);
    expect(ctx.listeners.count()).toBe(0);
  });

  it('does nothing under reduced motion', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const node = el('<button>b</button>');
    const c = glitch.attach(node, {});
    node.dispatchEvent(pointer('pointerenter'));
    expect(node.hasAttribute(glitch.ACTIVE_ATTR)).toBe(false);
    c();
  });
});
