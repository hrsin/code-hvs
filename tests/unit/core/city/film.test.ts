/** The film of the city in clips (ADR-146): which one belongs to a place on the scroll, and how it keeps to it. */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { filmFor, staysStill } from '@core/city/film/choose';
import {
  after,
  CLIPS,
  clipUrl,
  cueAt,
  lasts,
  LOOP,
  loopOf,
  MELT,
  RUNGS,
  SHOTS,
  TAKE,
  TRAVEL,
} from '@core/city/film/clips';
import { fastEnough, judge } from '@core/city/film/speed';
import { spotIn, steer, wordsAt } from '@core/city/film/timing';
import { isRoll, ROLES, ROLL_TIME, STANDS, TOTAL } from '@core/city/halcyon/camera/holds';
import { rangeOf } from '../../../../scripts/serve-build';

const PATHS = ['hero-experience', 'experience-projects', 'projects-skills', 'skills-contact'];

describe('the clips', () => {
  it.each(PATHS)('%s shows how its path sets off and how it lands, in order', (name) => {
    const i = PATHS.indexOf(name);
    const file = readFileSync(`public/halcyon/paths/${name}.json`, 'utf8');
    const path = (JSON.parse(file) as { keys: { t: number }[] }).keys.at(-1)!.t;
    const shots = SHOTS[i]!;
    expect([shots[0]!.from, shots.at(-1)!.to]).toEqual([0, path]);
    shots.forEach((s, k) => {
      expect(s.to).toBeGreaterThan(s.from);
      expect(s.from).toBeGreaterThanOrEqual(shots[k - 1]?.to ?? 0);
      expect(s.lasts).toBeGreaterThan(2 * MELT); // or it would be melting all the time
    });
  });

  it('bring whoever scrolls there in three seconds at most', () =>
    expect(TRAVEL).toEqual([6, 5.26, 11.4, 11.8]));

  it('are a loop for every stand, and a way between any two, back only among the roles', () => {
    const of = (kind: string) => CLIPS.filter((c) => c.startsWith(kind));
    expect(of('stand')).toHaveLength(STANDS.length);
    expect(of('way')).toHaveLength(STANDS.length - 1);
    expect(of('back')).toHaveLength(ROLES - 1);
    expect(new Set(CLIPS).size).toBe(CLIPS.length);
    for (const c of of('stand')) expect(lasts(c)).toBe(LOOP);
    for (const c of of('back')) expect(lasts(c)).toBe(ROLL_TIME);
    expect(of('way').map(lasts)).toEqual([6, ROLL_TIME, ROLL_TIME, 5.26, 11.4, 11.8]);
  });

  it('belong to the scroll: the loop at a stand, and between two the second of the way', () => {
    STANDS.forEach((s, k) => {
      for (const T of [s.from, s.rest, s.to])
        for (const back of [false, true])
          expect(cueAt(T, back)).toEqual({ clip: `stand-${k}`, at: null });
      const next = STANDS[k + 1];
      if (!next) return;
      const way = lasts(`way-${k}`);
      const quarter = s.to + (next.from - s.to) / 4;
      expect(cueAt(quarter)).toEqual({ clip: `way-${k}`, at: expect.closeTo(way / 4) });
      // on the way up the thread turns by a clip of its own, from the other end
      expect(cueAt(quarter, true)).toEqual(
        isRoll(k) ? { clip: `back-${k}`, at: expect.closeTo((ROLL_TIME * 3) / 4) } : cueAt(quarter),
      );
    });
    expect(cueAt(-1).clip).toBe('stand-0');
    expect(cueAt(TOTAL + 1).clip).toBe(`stand-${STANDS.length - 1}`);
  });

  it.each([
    [0, ['way-0', 'stand-1']],
    [1, ['way-1', 'stand-2', 'stand-0']],
    [2, ['way-2', 'stand-3', 'back-1', 'stand-1']],
    [4, ['way-4', 'stand-5', 'stand-3']], // from Projects back to the roles there is no clip
    [6, ['stand-5']],
  ])('wanted after stand %d are %j', (stand, want) => expect(after(stand)).toEqual(want));

  it('have an address of their own for each recording, time of day and size', () => {
    expect([0, 1, 2, 4].map(loopOf)).toEqual(['stand-0', 'stand-1', 'stand-4', 'stand-6']);
    const wide = RUNGS.find((r) => r.cut === 'wide' && r.id === '1080-hevc')!;
    expect(clipUrl('dusk', wide, 'way-3')).toBe(
      `/city-video/${TAKE}/dusk-wide-1080-hevc/way-3.mp4`,
    );
    for (const r of RUNGS) {
      expect(r.w / r.h).toBeCloseTo(r.cut === 'wide' ? 16 / 9 : 9 / 16);
      expect([r.w % 2, r.h % 2]).toEqual([0, 0]); // no encoder takes odd ones
      expect(r.type).toContain(r.codec === 'avc' ? 'avc1.' : 'hvc1.');
    }
  });
});

describe('keeping to the scroll', () => {
  it.each([
    ['in step', 1, 1.03, { rate: 1 }],
    ['a little late: faster', 1, 1.2, { rate: expect.closeTo(1.3) }],
    ['a little early: slower', 1, 0.8, { rate: expect.closeTo(0.7) }],
    ['never so fast that it is seen', 1, 1.6, { rate: 1.5 }],
    ['nor so slow', 1, 0.5, { rate: 0.6 }],
    ['lost: it goes there', 0.2, 1.5, { to: 1.5 }],
    ['too far on: it goes back', 2, 1, { to: 1 }],
  ])('%s', (_, now, at, want) => expect(steer(now, at)).toEqual(want));

  it('the words do not wait for the pictures of a flight either', () => {
    expect(wordsAt(0, 12, 0.3).next).toBe(false);
    expect(wordsAt(0, 12, 1.1)).toEqual({ next: true, reading: 1 });
  });

  it.each(TRAVEL)('the words do not wait for the end of a flight of %d s', (seconds) => {
    const at = (s: number) => wordsAt(s / seconds, seconds);
    expect(at(0)).toEqual({ next: false, reading: 1 });
    expect(at(0.5)).toEqual({ next: false, reading: 0 }); // the old ones have gone first
    expect(at(0.6)).toEqual({ next: true, reading: expect.closeTo(0) });
    expect(at(1.11)).toEqual({ next: true, reading: 1 });
    expect(at(seconds)).toEqual({ next: true, reading: 1 });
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
});

describe('who gets it', () => {
  it.each([
    ['a phone', '', 412, 915, false, 'tall'],
    ['a phone on its side', '', 915, 412, false, 'wide'],
    ['a computer', '', 1920, 1080, false, 'wide'],
    ['a narrow window', '', 700, 1000, false, 'tall'],
    ['not who asks for the live city', '?quality=high&film=off', 1920, 1080, false, null],
    ['nor who wants less motion, and the 3D city all the same', '', 1920, 1080, true, null],
  ] as const)('%s', (_, search, w, h, calm, cut) => expect(filmFor(search, w, h, calm)).toBe(cut));

  it('is nobody who saves data or wants less motion, however strong the device', () => {
    const strong = { webgl2: true, cores: 16, memory: 32, gpu: 'NVIDIA GeForce RTX 4080' };
    for (const touch of [false, true]) {
      expect(staysStill({ ...strong, touch })).toBe(false);
      expect(staysStill({ ...strong, touch, saveData: true })).toBe(true);
      expect(staysStill({ ...strong, touch, reducedMotion: true })).toBe(true);
    }
  });

  it('is sent in the parts a phone asks for', () => {
    expect(rangeOf('bytes=0-1', 100)).toEqual([0, 1]);
    expect(rangeOf('bytes=90-', 100)).toEqual([90, 99]);
    expect(rangeOf('bytes=-10', 100)).toEqual([90, 99]);
    expect(rangeOf(undefined, 100)).toBeNull();
  });
});

describe('is the city fast enough to fly in (ADR-137, ADR-147)', () => {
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

  it('waits while the resolution comes down, unless the visitor chose it', async () => {
    const slow = Array<number>(60).fill(45);
    const easiest = vi.fn();
    expect(await fastEnough(clock(...slow, 25).next, easiest)).toBe(true);
    expect(easiest).not.toHaveBeenCalled();
    expect(await fastEnough(clock(...slow, 25).next)).toBe(false);
  });

  it.each([
    [25, true],
    [45, false],
  ])('tries the lowest settings last: with %d ms a frame there, %s', async (then, fast) => {
    let ms = 45;
    const told: number[] = [];
    const easiest = vi.fn(() => void (ms = then));
    const next = () => Promise.resolve(ms);
    expect(await fastEnough(next, easiest, (s) => told.push(s))).toBe(fast);
    expect(easiest).toHaveBeenCalledOnce();
    expect(told).toEqual([...told].sort((a, b) => a - b));
    expect(told.at(-1)).toBeCloseTo(fast ? 5 / 7 : 1);
  });

  it('gives up soon on a hopeless one', async () => {
    const c = clock(120);
    expect(await fastEnough(c.next, () => {})).toBe(false);
    expect(c.asked()).toBeLessThan(40);
  });
});
