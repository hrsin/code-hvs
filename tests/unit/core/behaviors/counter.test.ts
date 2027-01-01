// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as counter from '@core/behaviors/counter';
import { el, setupBehaviorTest } from '../../helpers/behavior';
import { stubIntersectionObserver } from '../../helpers/dom';
import { LOADER_DONE_EVENT, LOADER_LATE_CLASS } from '@core/motion/loaderSignal';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => ctx?.teardown());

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
