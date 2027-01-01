// @vitest-environment jsdom
import { playAct } from '@core/city/type/acts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let el: HTMLElement;
const animate = vi.fn(() => ({ cancel: vi.fn() }));
const motion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: reduce, addEventListener() {} }));

beforeEach(() => {
  motion(false);
  el = document.createElement('span');
  el.animate = animate as unknown as HTMLElement['animate'];
  animate.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

it('counts up from 0 to the figure, and keeps what follows it', () => {
  let tick: FrameRequestCallback = () => {};
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => ((tick = f), 1));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  el.textContent = '190+';
  const now = performance.now();
  playAct(el, 'count');
  expect(el.textContent).toBe('0+');
  tick(now + 1200);
  expect(parseInt(el.textContent!)).toBeGreaterThan(0);
  expect(el.textContent).toMatch(/^\d+\+$/);
  tick(now + 5000);
  expect(el.textContent).toBe('190+');
});
it('shows the whole figure when it is stopped half-way', () => {
  el.textContent = '190+';
  playAct(el, 'count')();
  expect(el.textContent).toBe('190+');
});
it('takes from the height what the figure says it takes', () => {
  el.textContent = '40%';
  playAct(el, 'fewer');
  const [frames] = animate.mock.calls[0] as unknown as [Keyframe[]];
  expect(frames[0]!.transform).toBe('scaleY(1.67)');
});
it('moves the letters one after another', () => {
  el.innerHTML = '<i>a</i><i>b</i>';
  el.querySelectorAll('i').forEach((i) => (i.animate = el.animate));
  playAct(el, 'stack');
  const delays = animate.mock.calls.map((c) => (c as unknown as [0, { delay: number }])[1].delay);
  expect(delays).toEqual([260, 308]);
});
it('does nothing under reduced motion', () => {
  motion(true);
  el.textContent = '20x';
  playAct(el, 'fast');
  expect(animate).not.toHaveBeenCalled();
});
