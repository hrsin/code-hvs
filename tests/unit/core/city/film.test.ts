import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filmSources, wantsFilm, wantsTrial } from '@core/city/film/choose';
import { Hitches, judge } from '@core/city/film/speed';
import {
  filmAt,
  FLIGHTS,
  LENGTH,
  paceAt,
  restRange,
  spotIn,
  steer,
  TRAVEL,
} from '@core/city/film/timing';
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

  it('flies from Skills to Contact in half the time of its film, by playing it twice as fast', () => {
    expect([...TRAVEL]).toEqual([6, 10.4, 11.4, 11.8]);
    const middle = (i: number) => (holdRange(i)[1] + holdRange(i + 1)[0]) / 2;
    expect([0, 1, 2, 3].map((i) => paceAt(middle(i)))).toEqual([1, 1, 1, 2]);
    expect(paceAt(holdRest(3))).toBe(1);
    expect(paceAt(holdRest(4))).toBe(1);
    expect(filmAt(middle(3))[0]).toBeCloseTo(restRange(3)[1] + 11.8);
    expect(steer(50, [50.05, 50.05], true, 2)).toEqual({ do: 'play', rate: 2 });
    expect(steer(50, [50.5, 50.5], true, 2)).toEqual({ do: 'play', rate: 3 });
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

  it('has a wide cut for the trial on computers, which only its address turns on', () => {
    expect(filmSources('dusk', 'wide').map((f) => f.src)).toEqual([
      '/city-video/dusk-wide-hevc.mp4',
      '/city-video/dusk-wide-avc.mp4',
    ]);
    expect(wantsTrial('medium', '?film=trial')).toBe(true);
    expect(wantsTrial('medium', '')).toBe(false);
    expect(wantsTrial('phone', '?film=trial')).toBe(false);
  });

  it('is sent in the parts a phone asks for', () => {
    expect(rangeOf('bytes=0-1', 100)).toEqual([0, 1]);
    expect(rangeOf('bytes=90-', 100)).toEqual([90, 99]);
    expect(rangeOf('bytes=-10', 100)).toEqual([90, 99]);
    expect(rangeOf(undefined, 100)).toBeNull();
  });
});

describe('the timing of the city behind a film (ADR-136)', () => {
  it('goes by the heaviest view, not by the average', () => {
    const quick = [8, 9, 10, 9];
    expect(judge([quick, quick]).pass).toBe(true);
    expect(judge([quick, quick, [24, 25, 26, 25]])).toMatchObject({ typical: 25, pass: false });
  });

  it('fails a city that is quick but often stumbles', () => {
    const v = judge([[10, 10, 10, 80]]);
    expect(v.typical).toBe(10);
    expect(v.pass).toBe(false);
  });

  it('fails where nothing was timed', () => {
    expect(judge([]).pass).toBe(false);
  });

  it('counts the moments in which the page stood still', () => {
    const h = new Hitches();
    [16, 17, 120, 51, 16].forEach((ms) => h.add(ms));
    expect(h).toMatchObject({ frames: 5, long: 2, worst: 120 });
  });
});
