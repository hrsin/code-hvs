// @vitest-environment jsdom
/** The gates a first visit begins with (ADR-138): their lights, the way of the name, and how they open. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAIRS } from '@core/city/opening/fan';
import { runGates } from '@core/city/opening/gates';
import { HURRY, TEMPO, TEMPO_TOUCH, WAIT } from '@core/city/opening/tempo';
import { wordWay } from '@core/city/opening/way';
import measured from '@ui/city/nameplate.json';
import { cityContent } from '../../helpers/city';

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
    const city = { ready: false };
    const o = { parting: vi.fn(), over: vi.fn() };
    const gates = runGates(el, { ...o, tempo, ready: () => city.ready, home: () => null });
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

  it.each([
    ['a computer', TEMPO],
    ['a phone', TEMPO_TOUCH],
  ])('part as soon as there is a picture behind them, on %s', (_, tempo) => {
    const g = shut(tempo);
    g.draw(300);
    expect(g.el.dataset.state).toBe('shut');
    g.city.ready = true;
    g.draw(tempo.beat - 20);
    expect([g.el.dataset.state, g.lit()]).toEqual(['struck', PAIRS]); // a line of light first
    g.draw(60);
    expect(g.el.dataset.state).toBe('parting');
    expect(leaves().map((a) => a.ms)).toEqual([tempo.part, tempo.part]);
    expect(g.parting).toHaveBeenCalledOnce();
    expect(g.over).not.toHaveBeenCalled();
    g.arrive();
    expect(g.over).toHaveBeenCalledOnce();
  });

  it.each([
    ['a computer', TEMPO],
    ['a phone', TEMPO_TOUCH],
  ])('wait 1.2 s for it at the longest, on %s', (_, tempo) => {
    expect(WAIT).toBe(1200); // the owner's limit (ADR-146)
    const g = shut(tempo);
    g.draw(WAIT - 50);
    expect(g.parting).not.toHaveBeenCalled();
    g.draw(100);
    expect(g.parting).toHaveBeenCalledOnce();
  });

  it('light their fan meanwhile, pair after pair, and keep the last for the opening', () => {
    const g = shut();
    const seen = Array.from({ length: 10 }, () => (g.draw(100), g.lit()));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(new Set(seen).size).toBeGreaterThan(6);
    expect(seen.at(-1)).toBe(PAIRS - 1);
  });

  it('do not begin in a tab that nobody looks at', () => {
    const g = shut();
    vi.advanceTimersByTime(60_000); // no frame is drawn there
    g.draw(WAIT - 200);
    expect(g.parting).not.toHaveBeenCalled();
  });

  it.each([
    ['a computer', TEMPO, HURRY],
    ['a phone', TEMPO_TOUCH, HURRY],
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
