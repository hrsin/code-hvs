import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filmFor, filmSources, staysStill } from '@core/city/film/choose';
import { fastEnough, judge, keepSlow, wasSlow } from '@core/city/film/speed';
import {
  filmAt,
  FLIGHTS,
  LENGTH,
  paceAt,
  restRange,
  scrollAt,
  spotIn,
  steer,
  TRAVEL,
} from '@core/city/film/timing';
import { holdRest, isRoll, ROLES, STANDS, standOf, TOTAL } from '@core/city/halcyon/camera/holds';
import { rangeOf } from '../../../../scripts/serve-build';
import { midFlight } from '../../helpers/way';

const PATHS = ['hero-experience', 'experience-projects', 'projects-skills', 'skills-contact'];

describe('the film of the city (ADR-123)', () => {
  it('is as long as the flights the engine plays', () => {
    const real = PATHS.map((name) => {
      const file = readFileSync(`public/halcyon/paths/${name}.json`, 'utf8');
      return (JSON.parse(file) as { keys: { t: number }[] }).keys.at(-1)!.t;
    });
    expect([...FLIGHTS]).toEqual(real);
    expect(LENGTH).toBeCloseTo(84.3);
  });

  it('gives a stop its whole part and a flight one moment', () => {
    STANDS.forEach((s, k) => expect(filmAt(s.rest), `stand ${k}`).toEqual(restRange(k)));
    expect(restRange(standOf(4))).toEqual([expect.closeTo(76.1), expect.closeTo(80.6)]);
    const [a, b] = filmAt(midFlight(0));
    expect(a).toBe(b);
    expect(a).toBeCloseTo(4 + 3);
  });

  it('plays through a stop and then stands', () => {
    expect(steer(11, [10, 13.5], false)).toEqual({ do: 'play', rate: 1 });
    expect(steer(13.5, [10, 13.5], false)).toEqual({ do: 'pause' });
    expect(steer(40, [10, 13.5], false)).toEqual({ do: 'seek', to: 10 });
  });

  it('keeps up with the scroll in a flight', () => {
    expect(steer(20, [20.05, 20.05], true)).toEqual({ do: 'play', rate: 1 });
    expect(steer(20, [21, 21], true)).toEqual({ do: 'play', rate: 3 });
    expect(steer(20, [25, 25], true)).toEqual({ do: 'seek', to: 25 });
    expect(steer(20, [18, 18], false)).toEqual({ do: 'seek', to: 18 });
    expect(steer(20, [20, 20], false)).toEqual({ do: 'pause' });
  });

  it('has every second of the visit at the place on the scroll it was recorded at', () => {
    const end = restRange(STANDS.length - 1)[1];
    for (let sec = 0; sec <= end; sec += 0.25) {
      const [from, to] = filmAt(scrollAt(sec));
      expect(from, `${sec} s`).toBeLessThanOrEqual(sec + 1e-6);
      expect(to, `${sec} s`).toBeGreaterThanOrEqual(sec - 1e-6);
    }
    // the turns of the thread once more, backwards, for a page on its way up
    for (let sec = end + 0.1; sec < LENGTH - 0.3; sec += 0.25) {
      const T = scrollAt(sec);
      expect(filmAt(T, true)[0], `${sec} s`).toBeCloseTo(sec);
      expect(filmAt(T)[0], `${sec} s`).toBeLessThan(end);
    }
  });

  it('goes forward with the scroll, and never outside itself', () => {
    let last = 0;
    for (let T = 0; T <= TOTAL; T += 0.05) {
      const [from, to] = filmAt(T);
      expect(from, `at ${T}`).toBeGreaterThanOrEqual(last - 1e-6);
      expect(to, `at ${T}`).toBeLessThan(LENGTH);
      last = from;
    }
  });

  it('turns back between two roles only, and flies the same way up as down', () => {
    STANDS.slice(0, -1).forEach((s, k) => {
      const T = (s.to + STANDS[k + 1]!.from) / 2;
      expect(filmAt(T, true)[0] !== filmAt(T)[0], `after stand ${k}`).toBe(isRoll(k));
    });
    expect(STANDS.filter((_, k) => isRoll(k))).toHaveLength(ROLES - 1);
  });

  it('flies to Projects and to Contact sooner than their films last, by playing them faster', () => {
    expect([...TRAVEL]).toEqual([6, expect.closeTo(9.2 / 1.75), 11.4, 11.8]);
    expect([0, 1, 2, 3].map((i) => paceAt(midFlight(i)))).toEqual([1, 1.75, 1, 2]);
    expect(paceAt(holdRest(3))).toBe(1);
    expect(paceAt(holdRest(4))).toBe(1);
    expect(filmAt(midFlight(3))[0]).toBeCloseTo(restRange(standOf(3))[1] + 11.8);
    expect(steer(50, [50.05, 50.05], true, 2)).toEqual({ do: 'play', rate: 2 });
    expect(steer(50, [50.5, 50.5], true, 2)).toEqual({ do: 'play', rate: 3 });
  });

  it('finds the panel in a picture that is cut off at the sides of a taller phone', () => {
    const whole = spotIn(2, 900, 1600)!; // as it was recorded
    const s = spotIn(2, 412, 915)!;
    const k = 915 / 1600;
    expect(s.y).toBeCloseTo(whole.y * k);
    expect(s.h).toBeCloseTo(whole.h * k);
    expect(s.w).toBeCloseTo(whole.w * k);
    expect(s.x).toBeCloseTo(whole.x * k - (900 * k - 412) / 2); // as much is lost on either side
    expect(spotIn(1, 412, 915)).toBeNull();
  });

  it('is for upright phones, unless it is turned off', () => {
    expect(filmFor('phone', '', 412, 915)).toBe('tall');
    expect(filmFor('phone', '?film=off', 412, 915)).toBeNull();
    expect(filmFor('phone', '', 915, 412)).toBeNull();
  });

  it('is for weaker computers too, and for a strong one that asks (ADR-137)', () => {
    expect(filmFor('medium', '', 1920, 1080)).toBe('wide');
    expect(filmFor('low', '', 1366, 768)).toBe('wide');
    expect(filmFor('low', '?film=off', 1366, 768)).toBeNull();
    expect(filmFor('low', '', 700, 1000)).toBeNull();
    expect(filmFor('high', '', 1920, 1080)).toBeNull();
    expect(filmFor('high', '?film=on', 1920, 1080)).toBe('wide');
    // a strong one that is at medium only for less motion
    expect(filmFor('medium', '', 1920, 1080, true)).toBeNull();
  });

  it('is not sent to a weaker computer that saves data or wants less motion', () => {
    const mid = { webgl2: true, cores: 8, memory: 8, gpu: 'Intel(R) Iris(R) Xe Graphics' };
    const strong = { ...mid, cores: 16, gpu: 'NVIDIA GeForce RTX 4080' };
    expect(staysStill(mid)).toBe(false);
    expect(staysStill({ ...mid, saveData: true })).toBe(true);
    expect(staysStill({ ...mid, reducedMotion: true })).toBe(true);
    expect(staysStill({ ...strong, reducedMotion: true })).toBe(false);
    expect(staysStill({ ...mid, touch: true, saveData: true })).toBe(false);
  });

  it('offers the smaller, cleaner kind first, and one that every phone can play', () => {
    const [first, last] = filmSources('dusk');
    expect(first!.src).toBe('/city-video/dusk-hevc.mp4');
    expect(first!.type).toContain('hvc1');
    expect(last!.src).toBe('/city-video/dusk-avc.mp4');
    expect(last!.type).toContain('avc1');
  });

  it('has a wide cut for computers', () => {
    expect(filmSources('dusk', 'wide').map((f) => f.src)).toEqual([
      '/city-video/dusk-wide-hevc.mp4',
      '/city-video/dusk-wide-avc.mp4',
    ]);
  });

  it('is sent in the parts a phone asks for', () => {
    expect(rangeOf('bytes=0-1', 100)).toEqual([0, 1]);
    expect(rangeOf('bytes=90-', 100)).toEqual([90, 99]);
    expect(rangeOf('bytes=-10', 100)).toEqual([90, 99]);
    expect(rangeOf(undefined, 100)).toBeNull();
  });
});

describe('is the city fast enough to fly in (ADR-137)', () => {
  /** Frames of these lengths, the last one over and over. */
  const clock = (...ms: (number | null)[]) => {
    let n = 0;
    const next = () => Promise.resolve(ms[Math.min(n++, ms.length - 1)]!);
    return { next, asked: () => n };
  };

  it('takes 30 frames a second, and fails one that often stumbles', () => {
    expect(judge(Array<number>(40).fill(33.3)).pass).toBe(true);
    expect(judge([16, 16, 16, 80])).toMatchObject({ typical: 16, pass: false });
    expect(judge([]).pass).toBe(false);
  });

  it('lets a city that was just built settle, and leaves out frames that say nothing', async () => {
    expect(await fastEnough(clock(400, 200, 100, 90, 80, 70, null, 16).next)).toBe(true);
  });

  it('waits while the resolution comes down', async () => {
    const slow = Array<number>(60).fill(45);
    expect(await fastEnough(clock(...slow, 25).next)).toBe(true);
    expect(await fastEnough(clock(...slow, 25).next, 1)).toBe(false);
  });

  it('gives up at once on a hopeless one', async () => {
    const c = clock(120);
    expect(await fastEnough(c.next)).toBe(false);
    expect(c.asked()).toBeLessThan(20);
  });

  it('remembers for a month', () => {
    const kept = new Map<string, string>();
    const store = {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    };
    const now = Date.UTC(2027, 0, 1);
    expect(wasSlow(store, now)).toBe(false);
    keepSlow(store, now);
    expect(wasSlow(store, now + 29 * 864e5)).toBe(true);
    expect(wasSlow(store, now + 31 * 864e5)).toBe(false);
    expect(wasSlow(null)).toBe(false);
  });
});
