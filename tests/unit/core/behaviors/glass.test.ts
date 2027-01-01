// @vitest-environment jsdom
/** ADR-079: the analytics stage's pointer light and its side swap. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as glassLight from '@core/behaviors/glassLight';
import * as modeSwap from '@core/behaviors/modeSwap';
import { durMs } from '@design/generated/tokens';
import { el, pointer, setupBehaviorTest } from '../../helpers/behavior';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => ctx?.teardown());

const rect = (left: number, top: number, width: number, height: number) => () =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect;

describe('glassLight', () => {
  it('tilts toward the pointer: top edge away at the top, right edge away on the right', () => {
    expect(glassLight.tiltFor(0.5, 0, 4)).toEqual([4, 0]);
    expect(glassLight.tiltFor(1, 0.5, 4)).toEqual([0, 4]);
  });

  it('lights the stage and the card under the pointer, and cleans up', () => {
    ctx = setupBehaviorTest({ finePointer: true });
    const stage = el('<div><article class="lab-card"></article></div>', {
      left: 0,
      top: 0,
      width: 400,
      height: 300,
    });
    const card = stage.querySelector<HTMLElement>('.lab-card')!;
    card.getBoundingClientRect = rect(0, 0, 200, 100);
    const cleanup = glassLight.attach(stage, {});
    stage.dispatchEvent(pointer('pointermove', { clientX: 50, clientY: 25 }));
    vi.advanceTimersByTime(20); // the frame runs on the faked rAF
    expect(stage.style.getPropertyValue('--mx')).toBe('50px');
    expect(card.style.getPropertyValue('--rx')).toBe('50px');
    expect(card.style.getPropertyValue('--tilt-x')).not.toBe('');
    cleanup();
    expect(card.style.getPropertyValue('--rx')).toBe('');
    expect(stage.style.getPropertyValue('--mx')).toBe('');
  });

  it('does nothing on touch screens', () => {
    ctx = setupBehaviorTest({ finePointer: false });
    const stage = el('<div></div>');
    expect(glassLight.attach(stage, {})).toBe(glassLight.attach(stage, {}));
  });
});

describe('modeSwap', () => {
  it('staggers by distance, nearest first', () => {
    expect(
      modeSwap.staggerByDistance(
        { x: 0, y: 0 },
        [
          { x: 100, y: 0 },
          { x: 0, y: 0 },
          { x: 50, y: 0 },
        ],
        200,
      ),
    ).toEqual([200, 0, 100]);
  });

  it('keeps every other query value and leaves the default side out', () => {
    expect(modeSwap.withView('?range=7d&pages=least', 'health')).toBe(
      '?range=7d&pages=least&view=health',
    );
    expect(modeSwap.withView('?range=7d&view=health', 'audience')).toBe('?range=7d');
  });

  const page = () =>
    el(
      `<div data-mode-root data-mode="audience">
        <div data-mode-switch data-at="audience">
          <a href="?range=7d" data-mode-link="audience" aria-current="true">Audience</a>
          <a href="?range=7d&view=health" data-mode-link="health">Site health</a>
        </div>
        <p data-mode-status></p>
        <div data-mode-panel="audience"><article>a</article></div>
        <div data-mode-panel="health" hidden><article>b</article><a href="?range=7d#pages">p</a></div>
      </div>`,
    );

  it('swaps in place under reduced motion, with the address and links following', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const root = page();
    const cleanup = modeSwap.attach(root);
    const health = root.querySelector<HTMLElement>('[data-mode-link="health"]')!;
    health.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(root.dataset.mode).toBe('health');
    expect(root.querySelector<HTMLElement>('[data-mode-panel="audience"]')!.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>('[data-mode-panel="health"]')!.hidden).toBe(false);
    expect(health.getAttribute('aria-current')).toBe('true');
    expect(root.querySelector('[data-mode-status]')!.textContent).toBe('Showing Site health');
    expect(location.search).toContain('view=health');
    expect(root.querySelector('a[href*="#pages"]')!.getAttribute('href')).toBe(
      '?range=7d&view=health#pages',
    );
    cleanup();
  });

  it('animates through leaving and entering, then settles', () => {
    ctx = setupBehaviorTest({ reduced: false });
    const root = page();
    modeSwap.attach(root);
    const out = root.querySelector<HTMLElement>('[data-mode-panel="audience"]')!;
    const inc = root.querySelector<HTMLElement>('[data-mode-panel="health"]')!;
    root
      .querySelector<HTMLElement>('[data-mode-link="health"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(out.classList.contains('is-leaving')).toBe(true);
    vi.advanceTimersByTime(durMs.base + durMs.slow + 1);
    expect(out.hidden).toBe(true);
    expect(inc.hidden).toBe(false);
    vi.advanceTimersByTime(durMs.base + durMs.slow + 20);
    expect(inc.classList.contains('is-entering')).toBe(false);
  });
});
