// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CURSOR_TARGET_EVENT, createCursor, cursorStateFor } from '@core/cursor/cursor';
import { CURSOR_LABEL_EVENT } from '@core/behaviors/cursorLabel';
import { stubMatchMedia, trackListeners } from '../helpers/dom';

let root: HTMLElement;
let frames: FrameRequestCallback[];

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  document.body.innerHTML = `
    <div data-cursor-root><div data-cursor-ring><span data-cursor-label></span></div>
    <div data-cursor-dot></div></div>
    <a href="/x" id="link"><span id="inner">x</span></a><input id="field" /><p id="text">t</p>`;
  root = document.querySelector('[data-cursor-root]')!;
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.className = '';
});

const move = (x: number, y: number, target: Element = document.body) =>
  target.dispatchEvent(
    new PointerEvent('pointermove', {
      clientX: x,
      clientY: y,
      bubbles: true,
      pointerType: 'mouse',
    }),
  );
const over = (target: Element) =>
  target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));

describe('cursorStateFor', () => {
  it('maps elements to states', () => {
    expect(cursorStateFor(document.getElementById('inner'))).toBe('link');
    expect(cursorStateFor(document.getElementById('field'))).toBe('hidden');
    expect(cursorStateFor(document.getElementById('text'))).toBe('default');
    expect(cursorStateFor(null)).toBe('default');
  });
});

describe('createCursor', () => {
  it('stays off (system cursor untouched) for touch or reduced motion', () => {
    stubMatchMedia({ reduced: true });
    const c = createCursor(root);
    expect(c.enabled).toBe(false);
    expect(document.documentElement.classList.contains('has-cursor')).toBe(false);
    c.destroy();
    stubMatchMedia({ reduced: false, finePointer: false });
    const t = createCursor(root);
    expect(t.enabled).toBe(false);
    t.destroy();
  });

  it('tracks the pointer with one rAF loop: dot exact, ring lerps, loop sleeps when settled', () => {
    stubMatchMedia({ reduced: false, finePointer: true });
    const c = createCursor(root);
    expect(document.documentElement.classList.contains('has-cursor')).toBe(true);
    move(10, 10); // first move: jump
    move(110, 10);
    move(210, 10);
    expect(frames).toHaveLength(1); // never more than one pending frame
    const dot = root.querySelector<HTMLElement>('[data-cursor-dot]')!;
    expect(dot.style.transform).toMatch(/^translate3d\(210px, 10px, 0(px)?\)$/);
    frames.shift()!(0);
    const ring = root.querySelector<HTMLElement>('[data-cursor-ring]')!;
    const rx = Number(/translate3d\(([\d.]+)px/.exec(ring.style.transform)![1]);
    expect(rx).toBeGreaterThan(10);
    expect(rx).toBeLessThan(210);
    let guard = 0;
    while (frames.length && guard++ < 500) frames.shift()!(0);
    expect(frames).toHaveLength(0);
    expect(ring.style.transform).toMatch(/^translate3d\(210px, 10px, 0(px)?\)$/);
    c.destroy();
  });

  it('switches states: link, hidden over inputs, label, target', () => {
    stubMatchMedia({ reduced: false, finePointer: true });
    const c = createCursor(root);
    over(document.getElementById('inner')!);
    expect(root.dataset.state).toBe('link');
    over(document.getElementById('field')!);
    expect(root.dataset.state).toBe('hidden');
    over(document.getElementById('text')!);
    document.dispatchEvent(
      new CustomEvent(CURSOR_LABEL_EVENT, { detail: { label: 'OPEN', target: root } }),
    );
    expect(root.dataset.state).toBe('label');
    expect(root.querySelector('[data-cursor-label]')!.textContent).toBe('OPEN');
    document.dispatchEvent(new CustomEvent(CURSOR_TARGET_EVENT, { detail: { active: true } }));
    expect(root.dataset.state).toBe('target');
    document.dispatchEvent(new CustomEvent(CURSOR_TARGET_EVENT, { detail: { active: false } }));
    document.dispatchEvent(
      new CustomEvent(CURSOR_LABEL_EVENT, { detail: { label: null, target: root } }),
    );
    expect(root.dataset.state).toBe('default');
    c.destroy();
  });

  it('disabling (reduced motion turned on) restores the system cursor and removes listeners', () => {
    const media = stubMatchMedia({ reduced: false, finePointer: true });
    const listeners = trackListeners();
    const c = createCursor(root);
    expect(c.enabled).toBe(true);
    media.set({ reduced: true });
    expect(c.enabled).toBe(false);
    expect(document.documentElement.classList.contains('has-cursor')).toBe(false);
    c.destroy();
    expect(listeners.count()).toBe(0);
    listeners.restore();
  });
});
