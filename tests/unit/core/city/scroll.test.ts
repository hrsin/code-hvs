// @vitest-environment jsdom
/** The page's scroll is the city's place: by finger, key and wheel, one stand at a time (ADR-139). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roleAt, ROLES, STANDS, standAt } from '@core/city/halcyon/camera/holds';
import { Scroller } from '@core/city/halcyon/camera/scroll';

const SECONDS = [6, 9.2, 11.4, 23.6];
const to = vi.fn((_: number, y: number) => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
});
let scroll: Scroller;
const cut = vi.fn();
const city = () => document.getElementById('city')!;
const spacer = () => document.getElementById('space')!;
const make = (leads?: boolean) => {
  scroll?.dispose();
  document.body.innerHTML = '<div id="space"></div><div id="dark"></div><p id="city"></p>';
  scroll = new Scroller(spacer(), document.getElementById('dark')!, SECONDS, vi.fn(), cut, leads);
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('scrollTo', to);
  vi.clearAllMocks();
  make();
});
afterEach(() => {
  scroll.dispose();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const fly = (s: number): void => {
  for (let t = 0; t < s; t += 0.1) scroll.update(0.1);
};
/** Where the page rests, as section.role; "on the way" between two stands. */
const at = (): string => {
  const { section, role } = STANDS[standAt(scroll.T)]!;
  return scroll.resting ? `${section}.${role}` : 'on the way';
};
const ROLE = Array.from({ length: ROLES }, (_, i) => `1.${i}`);

describe('a stand at a time', () => {
  it('goes through the roles by key, there and back, and rests at each', async () => {
    const seen = [at()];
    for (let i = 0; i <= ROLES; i++) {
      scroll.step(1);
      expect(at()).toBe('on the way');
      fly(12);
      seen.push(at());
    }
    expect(seen).toEqual(['0.0', ...ROLE, '2.0']);
    expect(roleAt(scroll.T)).toBe(ROLES - 1);

    scroll.step(-1); // back from Projects is a cut, to the oldest role standing there
    expect(at()).toBe('on the way');
    await vi.advanceTimersByTimeAsync(320);
    expect([at(), cut.mock.calls]).toEqual([ROLE.at(-1), [[1]]]);
    for (const role of [...ROLE].reverse().slice(1)) {
      scroll.step(-1);
      fly(3);
      expect(at()).toBe(role);
    }
    expect(cut).toHaveBeenCalledOnce(); // among the roles nothing is cut
  });

  it('takes a second key during a flight as the next step, and one the other way as a return', () => {
    scroll.step(1);
    fly(3);
    scroll.step(1);
    scroll.step(1); // one step is kept, not a queue of them
    fly(9);
    expect(at()).toBe('1.1');
    scroll.step(1);
    fly(0.5);
    scroll.step(-1);
    fly(3);
    expect(at()).toBe('1.1');
  });

  it('goes to the newest role by link and by number', async () => {
    scroll.jump(STANDS.find((s) => s.section === 1 && s.role === ROLES - 1)!.rest);
    scroll.fly(1, true);
    expect(at()).toBe('1.0');
    scroll.fly(4, true);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
    await vi.advanceTimersByTimeAsync(320);
    fly(5);
    expect(at()).toBe('1.0');
  });

  it('never turns the thread for whoever asked for less motion', async () => {
    scroll.still = true;
    scroll.fly(1, true);
    scroll.step(1);
    expect(roleAt(scroll.T)).toBe(0);
    await vi.advanceTimersByTimeAsync(320);
    expect([at(), roleAt(scroll.T)]).toEqual(['1.1', 1]);
  });
});

describe('a finger', () => {
  const touch = (type: string, points: [number, number][], on: Element): Event => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(e, { touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) });
    on.dispatchEvent(e);
    return e;
  };
  /** Moves a finger; answers whether the browser was kept from scrolling at the first move. */
  const swipe = (dx: number, dy: number, on: Element = city()): boolean => {
    touch('touchstart', [[200, 600]], on);
    const first = touch('touchmove', [[200 + dx / 10, 600 + dy / 10]], on);
    touch('touchmove', [[200 + dx, 600 + dy]], on);
    touch('touchend', [], on);
    return first.defaultPrevented;
  };

  it('one swipe up flies to the next stop, and the browser does not scroll too', () => {
    expect(swipe(0, -200)).toBe(true);
    fly(7);
    expect(at()).toBe('1.0');
    swipe(0, -200);
    fly(3);
    expect(at()).toBe('1.1'); // one role, not the whole section
  });

  it('more swipes during a flight do not end it; one the other way turns back', () => {
    swipe(0, -200);
    fly(2);
    swipe(0, -200);
    fly(5);
    expect(at()).toBe('1.0');
    swipe(0, -200);
    fly(0.5);
    swipe(0, 200);
    fly(3);
    expect(at()).toBe('1.0');
  });

  it('in a film another swipe on the way lands at once, but not a turn between two roles', () => {
    scroll.flies = () => true;
    swipe(0, -200);
    fly(1);
    swipe(0, -200); // going on with it is not asking for the end
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 2000);
    swipe(0, -200); // nor is a push before anything of the way was seen
    expect(at()).toBe('on the way');
    fly(1.5);
    swipe(0, -200);
    expect(at()).toBe('1.0');
    scroll.step(1);
    fly(0.8);
    scroll.step(1);
    expect(at()).toBe('on the way');
    fly(6);
    expect(at()).toBe('1.2'); // both steps, one after the other
    scroll.step(1);
    fly(1);
    scroll.step(1);
    expect(at()).toBe('2.0');
  });

  it('a tap, a sideways swipe, a pinch and a pull at the very top are left alone', () => {
    expect(swipe(200, -30)).toBe(false);
    expect(swipe(0, 200)).toBe(false);
    swipe(0, -20);
    touch('touchstart', [[200, 600], [220, 500]], city()); // prettier-ignore
    expect(touch('touchmove', [[200, 400], [220, 300]], city()).defaultPrevented).toBe(false); // prettier-ignore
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
});

it.each([
  ['moves the page when the city is what shows', undefined, true],
  ['leaves page and wheel alone behind a film, but knows its own place (ADR-136)', false, false],
])('%s', (_, leads, moves) => {
  make(leads);
  scroll.fly(1, true);
  expect(scroll.section).toBe(1);
  expect(to.mock.calls.length > 0).toBe(moves);
  expect(spacer().style.height !== '').toBe(moves);
  const wheel = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
  dispatchEvent(wheel);
  expect(wheel.defaultPrevented).toBe(moves);
});
