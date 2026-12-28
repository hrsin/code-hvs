import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filmSources, wantsFilm } from '@core/city/film/choose';
import { filmAt, FLIGHTS, LENGTH, restRange, spotIn, steer } from '@core/city/film/timing';
import { holdRange, holdRest } from '@core/city/halcyon/camera/holds';
import { rangeOf } from '../../../../scripts/serve-build';

const PATHS = ['hero-experience', 'experience-projects', 'projects-skills', 'skills-contact'];

describe('the film of the city (ADR-123)', () => {
  it('is as long as the flights the engine plays', () => {
    const real = PATHS.map((name) => {
      const file = readFileSync(`public/halcyon/paths/${name}.json`, 'utf8');
      return (JSON.parse(file) as { keys: { t: number }[] }).keys.at(-1)!.t;
    });
    expect([...FLIGHTS]).toEqual(real);
    expect(LENGTH).toBeCloseTo(71.4);
  });

  it('gives a stop its whole part and a flight one moment', () => {
    expect(filmAt(holdRest(1))).toEqual(restRange(1));
    const from = holdRange(0)[1];
    const to = holdRange(1)[0];
    const [a, b] = filmAt((from + to) / 2);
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

  it('finds the panel where the live scene has it on a taller phone', () => {
    // measured in the 3D scene at 412 by 915
    const s = spotIn(2, 412, 915)!;
    expect(s.x / 412).toBeCloseTo(0.305, 1);
    expect(s.y / 915).toBeCloseTo(0.358, 1);
    expect(spotIn(1, 412, 915)).toBeNull();
  });

  it('is for upright phones, unless it is turned off', () => {
    expect(wantsFilm('phone', '', 412, 915)).toBe(true);
    expect(wantsFilm('phone', '?film=off', 412, 915)).toBe(false);
    expect(wantsFilm('phone', '', 915, 412)).toBe(false);
    expect(wantsFilm('high', '', 412, 915)).toBe(false);
  });

  it('offers the smaller, cleaner kind first, and one that every phone can play', () => {
    const [first, last] = filmSources('dusk');
    expect(first!.src).toBe('/city-video/dusk-hevc.mp4');
    expect(first!.type).toContain('hvc1');
    expect(last!.src).toBe('/city-video/dusk-avc.mp4');
    expect(last!.type).toContain('avc1');
  });

  it('is sent in the parts a phone asks for', () => {
    expect(rangeOf('bytes=0-1', 100)).toEqual([0, 1]);
    expect(rangeOf('bytes=90-', 100)).toEqual([90, 99]);
    expect(rangeOf('bytes=-10', 100)).toEqual([90, 99]);
    expect(rangeOf(undefined, 100)).toBeNull();
  });
});
