import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Scroller } from '@core/city/halcyon/camera/scroll';
import { holdRange } from '@core/city/halcyon/camera/holds';

let scroll: Scroller;
beforeEach(() => {
  vi.stubGlobal('scrollTo', (_: number, y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  });
  document.body.innerHTML = '<div id="space"></div><div id="dark"></div><p id="city"></p>';
  const $ = (id: string) => document.getElementById(id)!;
  scroll = new Scroller($('space'), $('dark'), [6, 10, 11, 23], vi.fn(), vi.fn());
});
afterEach(() => {
  scroll.dispose();
  vi.unstubAllGlobals();
});

const touch = (type: string, points: [number, number][], on: Element): Event => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) });
  on.dispatchEvent(e);
  return e;
};
/** Moves a finger; answers whether the browser was kept from scrolling at the first move. */
const swipe = (dx: number, dy: number, on = document.getElementById('city')!): boolean => {
  touch('touchstart', [[200, 600]], on);
  const first = touch('touchmove', [[200 + dx / 10, 600 + dy / 10]], on);
  touch('touchmove', [[200 + dx, 600 + dy]], on);
  touch('touchend', [], on);
  return first.defaultPrevented;
};
const fly = (s: number): void => {
  for (let t = 0; t < s; t += 0.1) scroll.update(0.1);
};

it('one swipe up flies to the next stop, and the browser does not scroll too', () => {
  expect(swipe(0, -200)).toBe(true);
  fly(7);
  expect(scroll.section).toBe(1);
  expect(scroll.T).toBeGreaterThanOrEqual(holdRange(1)[0]);
});

it('more swipes during a flight do not end it; one the other way turns back', () => {
  swipe(0, -200);
  fly(2);
  swipe(0, -200);
  fly(5);
  expect(scroll.section).toBe(1);
  swipe(0, -200);
  fly(3);
  swipe(0, 200);
  fly(7);
  expect(scroll.section).toBe(1);
});

it('a tap, a sideways swipe, a pinch and a pull at the very top are left alone', () => {
  expect(swipe(200, -30)).toBe(false);
  expect(swipe(0, 200)).toBe(false);
  swipe(0, -20);
  const on = document.getElementById('city')!;
  touch('touchstart', [[200, 600], [220, 500]], on); // prettier-ignore
  expect(touch('touchmove', [[200, 400], [220, 300]], on).defaultPrevented).toBe(false); // prettier-ignore
  fly(1);
  expect(scroll.T).toBe(0);
});

it('a card with more to show scrolls itself; one without passes the swipe on', () => {
  const card = document.body.appendChild(document.createElement('div'));
  card.style.overflowY = 'auto';
  Object.defineProperty(card, 'clientHeight', { value: 100 });
  Object.defineProperty(card, 'scrollHeight', { value: 300 });
  expect(swipe(0, -200, card)).toBe(false);
  card.scrollTop = 200;
  expect(swipe(0, -200, card)).toBe(true);
});

it('a dialog, and a page over the city, keep their swipes', () => {
  const box = document.body.appendChild(document.createElement('div'));
  box.setAttribute('role', 'dialog');
  expect(swipe(0, -200, box)).toBe(false);
  scroll.covered = true;
  expect(swipe(0, -200)).toBe(false);
  expect(scroll.T).toBe(0);
});
