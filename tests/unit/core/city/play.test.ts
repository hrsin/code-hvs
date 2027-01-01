// @vitest-environment jsdom
/** The words and numbers of flying, photographing and arriving; the flight itself is the city's. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ARRIVED_FOR,
  ARRIVED_KEY,
  bootArrival,
  bootPicture,
} from '../../../../src/core/city/arrival';
import { edgeAdvice, kmh } from '../../../../src/core/city/flight';
import { DIALS, fromSlider, pictureName, reading, toSlider } from '../../../../src/core/city/lens';
import {
  keepSensor,
  readSensors,
  SENSORS_KEY,
  sensorNote,
} from '../../../../src/core/city/sensors';

describe('the flight panel', () => {
  it('gives the speed in steps of five, whichever way the car goes', () => {
    expect(kmh(0)).toBe(0);
    expect(kmh(80)).toBe(290);
    expect(kmh(-10)).toBe(35);
  });
  const limit = (turn: number, near = 0.5, high = false) => ({ near, turn, high });
  it('says nothing until the limit is near', () => {
    expect(edgeAdvice(undefined, false)).toBeNull();
    expect(edgeAdvice(limit(2, 0.01), false)).toBeNull();
  });
  it('points the shorter way home', () => {
    expect(edgeAdvice(limit(1), false)?.way).toBe('Turn right');
    expect(edgeAdvice(limit(-1), false)?.way).toBe('Turn left');
    expect(edgeAdvice(limit(3), false)?.way).toBe('Turn round');
    expect(edgeAdvice(limit(0.2), false)).toMatchObject({ good: true });
    expect(edgeAdvice(limit(1, 0.99), false)?.say).toBe('You have reached the edge');
  });
  it('names the key for coming down only where there are keys', () => {
    expect(edgeAdvice(limit(0, 0.5, true), false)?.way).toBe('Come down (Q)');
    expect(edgeAdvice(limit(0, 0.5, true), true)?.way).toBe('Come down');
  });
});

describe('the camera’s dials', () => {
  it('come back to the same value through the slider', () => {
    for (const d of DIALS)
      for (const v of [d.low, (d.low + d.high) / 2, d.high])
        expect(fromSlider(d, toSlider(d, v))).toBeCloseTo(v, 6);
  });
  it('read as a photographer would say it', () => {
    const lens = { mm: 35, focus: 900, blur: 0, roll: -4, rain: null, hold: true };
    expect(DIALS.map((d) => reading(d, lens))).toEqual([
      '35 mm',
      'far away',
      'off',
      '-4°',
      'as it is',
    ]);
  });
  it('name the picture after the light and the moment', () => {
    expect(pictureName('dusk', new Date('2026-12-25T14:03:20Z'))).toBe(
      'city-dusk-2026-12-25-14-03-20.png',
    );
  });
});

describe('the hidden sensors', () => {
  afterEach(() => localStorage.clear());
  it('are remembered once each, and nonsense is left out', () => {
    localStorage.setItem(SENSORS_KEY, '3,junk,9,3');
    expect(readSensors(localStorage)).toEqual([3]);
    keepSensor(localStorage, 1);
    keepSensor(localStorage, 1);
    expect(readSensors(localStorage)).toEqual([3, 1]);
  });
  it('can be found where storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readSensors(blocked)).toEqual([]);
    expect(() => keepSensor(blocked, 2)).not.toThrow();
    expect(readSensors(null)).toEqual([]);
  });
  it('count up to the show', () => {
    expect(sensorNote(2, 5)).toBe('Sensor 2 of 5');
    expect(sensorNote(5, 5)).toMatch(/Look up/);
  });
});

describe('a first visit', () => {
  const NOW = Date.parse('2026-12-25T12:00:00Z');
  const DAY = 24 * 60 * 60 * 1000;
  beforeEach(() => vi.useFakeTimers({ now: NOW }));
  afterEach(() => vi.useRealTimers());

  const visit = (path: string, o: { calm?: boolean; last?: string | null; blocked?: boolean }) => {
    const { pathname, hash } = new URL(path, 'https://x');
    const root = { dataset: {} as DOMStringMap };
    const win = {
      location: { pathname, hash },
      matchMedia: () => ({ matches: !!o.calm }),
      localStorage: {
        getItem: (k: string) => {
          if (o.blocked) throw new Error('blocked');
          return k === ARRIVED_KEY ? (o.last ?? null) : null;
        },
      },
      document: { documentElement: root },
    };
    bootArrival(win as never, ARRIVED_KEY, ARRIVED_FOR);
    return 'arrive' in root.dataset;
  };
  it.each([
    ['at the front door', '/', {}, true],
    ['not on the way to a page', '/about', {}, false],
    ['nor to a section', '/#skills', {}, false],
    ['nor where less motion is asked for', '/', { calm: true }, false],
    ['nor where nothing can be remembered', '/', { blocked: true }, false],
    ['not again within 30 days', '/', { last: String(NOW - 29 * DAY) }, false],
    ['but after them', '/', { last: String(NOW - 31 * DAY) }, true],
    ['and over what is no time', '/', { last: 'junk' }, true],
  ])('begins before the gates: %s', (_, path, o, shown) => expect(visit(path, o)).toBe(shown));

  /** What the page asks for, before the app has loaded. */
  const asks = (path: string, fine: boolean, mood: string, siteTheme?: Promise<void>) => {
    const { pathname, hash } = new URL(path, 'https://x');
    const doc = document.implementation.createHTMLDocument();
    doc.documentElement.dataset.mood = mood;
    const matchMedia = (q: string) => ({ matches: q === 'mouse' && fine });
    const win = { location: { pathname, hash }, matchMedia, document: doc };
    bootPicture({ ...win, ...(siteTheme ? { siteTheme } : {}) } as never, 'mouse');
    return {
      doc,
      links: () => [...doc.querySelectorAll('link')].map((l) => l.getAttribute('href')),
    };
  };
  it.each([
    ['/', true, 'dusk', ['/stills/hero-dusk-wide.webp']],
    ['/', false, 'day', ['/stills/hero-day-tall.webp']],
    ['/#skills', true, 'dusk', []], // another picture is seen first there
    ['/about', true, 'dusk', []],
  ])('at %s (mouse: %s) by %s asks at once for %j', (path, fine, mood, want) =>
    expect(asks(path, fine, mood).links()).toEqual(want),
  );
  it('waits with the picture until the time of day is known', async () => {
    let known = () => {};
    const a = asks('/', true, 'dusk', new Promise((ok) => (known = ok)));
    expect(a.links()).toEqual([]);
    a.doc.documentElement.dataset.mood = 'night';
    known();
    await Promise.resolve();
    expect(a.links()).toEqual(['/stills/hero-night-wide.webp']);
  });
});
