// @vitest-environment jsdom
/** The gates a first visit begins with (ADR-138): their lights, the way of the name, and how they open. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAIRS } from '@core/city/opening/fan';
import { runGates } from '@core/city/opening/gates';
import {
  BACK,
  backAt,
  FORWARD,
  HURRY,
  lightsAt,
  TEMPO,
  TEMPO_TOUCH,
} from '@core/city/opening/tempo';
import { wordWay } from '@core/city/opening/way';
import measured from '@ui/city/nameplate.json';
import { cityContent } from '../../helpers/city';

describe('the lights of the fan', () => {
  it.each([
    [-1, false, 1],
    [0, false, 1], // the page is at work
    [0.5, false, 5],
    [1, false, 8], // the last waits for the city itself
    [0, true, 9],
  ])('at %d of the city, ready %s: %d of 9', (progress, ready, lit) =>
    expect(lightsAt(progress, ready, 9)).toBe(lit),
  );
});

describe('the camera behind its place', () => {
  it('comes forward all the way, and never back', () => {
    expect([backAt(-50), backAt(0), backAt(FORWARD), backAt(1e5)]).toEqual([BACK, BACK, 0, 0]);
    for (let ms = 50; ms <= FORWARD; ms += 50) expect(backAt(ms)).toBeLessThan(backAt(ms - 50));
  });
  it('is still on its way when the leaves have gone', () =>
    expect(FORWARD).toBeGreaterThan(TEMPO.part));
});

it('keeps a phone little more than a second, and nobody much longer than the city needs', () => {
  const least = (t: typeof TEMPO) => t.wait + PAIRS * t.light + t.beat + t.part;
  expect(least(TEMPO_TOUCH)).toBeLessThan(1200);
  expect(least(TEMPO)).toBeLessThan(9000);
});

describe('the name', () => {
  const words = cityContent.identity.name.toUpperCase().split(' ');

  it('has every word measured (npm run nameplate)', () =>
    expect(measured.map((m) => m.word)).toEqual(expect.arrayContaining(words)));

  /** A word as it is set (gates-light.css, headline.css): `width` across, its letters 0.84 of their size high. */
  const box = (i: number, left: number, top: number, width: number) => {
    const size = (width / (measured[i]!.width - 3.5 * words[i]!.length)) * 100;
    return { left, top, width, high: 0.84 * size };
  };
  const wide = [box(0, 116, 86, 861), box(1, 1001, 86, 322)];
  it.each([
    ['side by side on a computer', wide, [box(0, 58, 300, 660), box(1, 58, 360, 420)]],
    ['to a small headline', wide, [box(0, 58, 420, 430), box(1, 58, 460, 280)]],
    [
      'one under another on a phone',
      [box(0, 30, 110, 330), box(1, 30, 138, 330)],
      [box(0, 24, 420, 342), box(1, 24, 448, 342)],
    ],
  ])('goes to the headline without its words crossing: %s', (_, from, to) => {
    const ways = from.map((b, i) =>
      wordWay(b, to[i]!, i === 0).map(({ transform }) => {
        const [x, y, k] = String(transform).match(/-?[\d.]+/g)!.map(Number) as [number, number, number]; // prettier-ignore
        return { x: b.left + x, y: b.top + y, w: b.width * k, h: b.high * k };
      }),
    );
    ways.forEach((way, i) => {
      expect(way[0]).toMatchObject({ x: from[i]!.left, y: from[i]!.top, w: from[i]!.width });
      expect(way.at(-1)!.x).toBeCloseTo(to[i]!.left, 1);
      expect(way.at(-1)!.y).toBeCloseTo(to[i]!.top, 1);
      expect(way.at(-1)!.w).toBeCloseTo(to[i]!.width, 0);
    });
    const [first, second] = ways as [(typeof ways)[0], (typeof ways)[0]];
    first.forEach((a, t) => {
      const b = second[t]!;
      const apart = a.x + a.w <= b.x + 1 || a.y + a.h <= b.y + 1;
      expect(apart, `step ${t}: ${JSON.stringify([a, b])}`).toBe(true);
    });
  });
});

describe('how they open', () => {
  let tick: FrameRequestCallback | null;
  let moved: { el: Element; ms: number; cancel(): void; onfinish?: () => void }[];
  beforeEach(() => {
    tick = null;
    moved = [];
    vi.useFakeTimers({ toFake: ['performance'] });
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => ((tick = f), 1));
    vi.stubGlobal('cancelAnimationFrame', () => (tick = null));
    Element.prototype.animate = function (_, how) {
      const a = { el: this, ms: (how as KeyframeAnimationOptions).duration as number, cancel() {} };
      moved.push(a);
      return a as unknown as Animation;
    };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).animate;
    document.body.replaceChildren();
  });

  const shut = (tempo = TEMPO) => {
    const leaf = (side: string) =>
      `<div class="gates__leaf--${side}"><i class="gates__halo"></i>${'<i class="gates__light"></i>'.repeat(PAIRS)}</div>`;
    document.body.innerHTML = `<div id="gates">${leaf('left')}${leaf('right')}<p class="gates__name"></p></div>`;
    const el = document.getElementById('gates')!;
    const city = { progress: 0, ready: false };
    const o = { back: vi.fn(), parting: vi.fn(), over: vi.fn() };
    const gates = runGates(el, { ...o, tempo, read: () => city, home: () => null });
    return {
      ...{ el, city, gates, ...o },
      lit: () => el.querySelectorAll('[data-lit="on"]').length / 2,
      /** The page draws for so long, at 60 frames a second. */
      draw(ms: number) {
        for (let t = 0; t < ms; t += 1000 / 60) {
          vi.advanceTimersByTime(1000 / 60);
          tick?.(performance.now());
        }
      },
      /** The leaves come to the end of their way. */
      arrive: () => moved.forEach((a) => a.onfinish?.()),
    };
  };
  const leaves = () => moved.filter((a) => a.el.className.startsWith('gates__leaf'));

  it('light up with the city, and part once it is there', () => {
    const g = shut();
    g.city.progress = 0.5;
    g.draw(3000);
    expect([g.el.dataset.state, g.lit()]).toEqual(['shut', 5]);
    g.city.ready = true;
    g.draw(1000);
    expect([g.el.dataset.state, g.lit()]).toEqual(['parting', PAIRS]);
    expect(leaves().map((a) => a.ms)).toEqual([TEMPO.part, TEMPO.part]);
    expect(g.parting).toHaveBeenCalledOnce();
    expect(g.over).not.toHaveBeenCalled();
    g.arrive();
    expect(g.over).toHaveBeenCalledOnce();
    g.draw(FORWARD);
    expect(g.back).toHaveBeenLastCalledWith(0);
  });

  it('do not wait for ever, nor on a phone at all', () => {
    const slow = shut();
    slow.draw(TEMPO.wait - 200);
    expect(slow.parting).not.toHaveBeenCalled();
    slow.draw(1500);
    expect(slow.parting).toHaveBeenCalledOnce();
    const phone = shut(TEMPO_TOUCH);
    phone.draw(600);
    expect(phone.parting).toHaveBeenCalledOnce();
  });

  it.each([
    ['a computer', TEMPO, HURRY],
    ['a phone', TEMPO_TOUCH, TEMPO_TOUCH.part],
  ])('open at once for whoever asks, and only once, on %s', (_, tempo, ms) => {
    const g = shut(tempo);
    g.draw(50);
    g.gates.open();
    g.gates.open();
    expect(g.el.dataset.state).toBe('parting');
    expect(leaves().map((a) => a.ms)).toEqual([ms, ms]);
    g.arrive();
    expect(g.parting).toHaveBeenCalledOnce();
    expect(g.over).toHaveBeenCalledOnce();
    g.gates.dispose();
    expect(document.getElementById('gates')).toBeNull();
  });

  it('do nothing more once a page was opened over them', () => {
    const g = shut();
    g.gates.dispose();
    g.gates.open();
    expect(tick).toBeNull();
    expect(g.parting).not.toHaveBeenCalled();
    expect(document.getElementById('gates')).toBeNull();
  });
});
