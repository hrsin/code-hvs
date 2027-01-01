// @vitest-environment jsdom
/** ADR-120: how the 3D city's loading times are checked, followed, counted, merged and shown. */
import { describe, expect, it } from 'vitest';
import { cityFields, STAGES, type CityReading } from '@core/analytics/cityEvent';
import {
  cityFigures,
  cityRows,
  loadTime,
  LONGEST_MS,
  medianMs,
  MIN_LOADS,
} from '@core/analytics/cityFigures';
import { createCityLoad } from '@core/analytics/cityLoad';
import { EDGES_MS, mergeCity, readCity, timeBucket, type Hist } from '@core/analytics/cityLoads';
import { createSender } from '@core/analytics/client';
import { buildDashboard } from '@core/analytics/dashboard';
import { parseBatch, type StoredEvent } from '@core/analytics/events';
import { readSummary } from '@core/analytics/readSummary';
import { emptySummary, mergeSummaries, summarize } from '@core/analytics/summary';

const stages = {
  paint: 300,
  app: 200,
  engine: 500,
  files: 700,
  build: 1500,
  sky: 100,
  shaders: 900,
  draw: 60,
};
const total = 4260;
const good = { t: 'city', view: 'v1', total, stages, fps: 58 };
const ok = (e: unknown) => parseBatch({ events: [e] }) !== null;

describe('the event', () => {
  it('accepts a load with or without a frame rate and first paint, and a visitor who left', () => {
    expect(ok(good)).toBe(true);
    expect(ok({ ...good, fps: undefined })).toBe(true);
    const { paint: _p, app: _a, ...rest } = stages;
    expect(ok({ ...good, stages: rest })).toBe(true);
    expect(ok({ t: 'city', view: 'v1', left: true })).toBe(true);
  });

  it('refuses anything else', () => {
    expect(ok({ t: 'city', view: 'v1' })).toBe(false);
    expect(ok({ ...good, left: true })).toBe(false);
    expect(ok({ ...good, total: undefined })).toBe(false);
    expect(ok({ ...good, total: 0 })).toBe(false);
    expect(ok({ ...good, total: 600_001 })).toBe(false);
    expect(ok({ ...good, fps: 0 })).toBe(false);
    expect(ok({ ...good, fps: 1000 })).toBe(false);
    expect(ok({ ...good, extra: 1 })).toBe(false);
    expect(ok({ ...good, stages: { ...stages, build: -1 } })).toBe(false);
    expect(ok({ ...good, stages: { ...stages, build: 1.5 } })).toBe(false);
    expect(ok({ ...good, stages: { ...stages, other: 1 } })).toBe(false);
    expect(ok({ ...good, stages: { ...stages, build: total + 100 } })).toBe(false); // longer than all
    const { draw: _d, ...short } = stages;
    expect(ok({ ...good, stages: short })).toBe(false);
  });

  it('is rounded into its bounds before it is sent', () => {
    const f = cityFields({ total: 9e9, stages: { ...stages, sky: 1.6 }, fps: 0.2 });
    expect(f).toMatchObject({ total: 600_000, fps: 1, stages: { sky: 2 } });
    expect(ok({ t: 'city', view: 'v', ...f })).toBe(true);
    expect('fps' in cityFields({ total, stages })).toBe(false);
  });

  it('goes out at once, with the page view it belongs to', () => {
    const sent: string[] = [];
    const s = createSender({
      send: (b) => void sent.push(b),
      storage: localStorage,
      session: sessionStorage,
      makeId: () => 'v9',
    });
    s.city({ left: true });
    expect(sent).toEqual([]); // no page view, nothing to belong to
    s.pageView('/', '', 400, 800);
    s.city({ total, stages, fps: 58 });
    const { events } = JSON.parse(sent[0]!) as { events: { t: string; view: string }[] };
    expect(events.map((e) => [e.t, e.view])).toEqual([
      ['view', 'v9'],
      ['city', 'v9'],
    ]);
    expect(parseBatch({ events })).not.toBeNull();
  });
});

describe('following a load', () => {
  const engine = {
    began: 900,
    shown: 4260,
    renderer: 100,
    files: 700,
    build: 1500,
    sky: 100,
    shaders: 900,
    draw: 60,
  };
  const start = (paint: number | undefined = 300) => {
    const said: CityReading[] = [];
    const load = createCityLoad(() => paint);
    load.listen((r) => void said.push(r));
    return { load, said };
  };

  it('sends one reading once the frame rate is known; its stages add up to the total', () => {
    const { load, said } = start();
    load.begin(500);
    load.timed(engine);
    expect(said).toEqual([]);
    load.paced(57.6);
    load.paced(10);
    load.hidden();
    load.leave();
    expect(said).toEqual([{ total, stages, fps: 57.6 }]);
    expect(Object.values(stages).reduce((a, b) => a + b, 0)).toBe(total);
  });

  it('leaves out first paint and app start when the first paint is not known, or came later', () => {
    for (const paint of [undefined, 0, 700]) {
      const said: CityReading[] = [];
      const load = createCityLoad(() => paint);
      load.listen((r) => void said.push(r));
      load.begin(500);
      load.timed(engine);
      load.leave();
      expect(said).toHaveLength(1);
      expect('left' in said[0]! ? {} : said[0]!.stages).not.toHaveProperty('paint');
      expect('left' in said[0]! ? {} : said[0]!.stages).not.toHaveProperty('app');
    }
  });

  it('sends nothing for a page that was hidden before the city appeared', () => {
    const { load, said } = start();
    load.begin(500);
    load.hidden();
    load.timed(engine);
    load.paced(60);
    load.leave();
    expect(said).toEqual([]);
    const early = start();
    early.load.hidden(); // opened in the background: before anything began
    early.load.begin(500);
    early.load.timed(engine);
    early.load.paced(60);
    expect(early.said).toEqual([]);
  });

  it('hidden after it appeared: the load counts, without a frame rate', () => {
    const { load, said } = start();
    load.begin(500);
    load.timed(engine);
    load.hidden();
    load.paced(3);
    expect(said).toEqual([{ total, stages }]);
  });

  it('left before it appeared is said once, and never as a load', () => {
    const { load, said } = start();
    load.begin(500);
    load.leave();
    load.timed(engine); // kept by the browser and come back to
    load.paced(60);
    expect(said).toEqual([{ left: true }]);
  });

  it('says nothing without 3D, or when the city could not be built', () => {
    const none = start();
    none.load.leave();
    expect(none.said).toEqual([]);
    const failed = start();
    failed.load.begin(500);
    failed.load.fail();
    failed.load.leave();
    expect(failed.said).toEqual([]);
  });
});

describe('buckets and medians', () => {
  it('has fixed edges, for stored summaries hold their positions', () => {
    expect(EDGES_MS).toHaveLength(92);
    expect([EDGES_MS[0], EDGES_MS[24], EDGES_MS[48], EDGES_MS[72], EDGES_MS[91]]).toEqual([
      10, 100, 1000, 10_000, 61_897,
    ]);
    expect(timeBucket(0)).toBe(0);
    expect(timeBucket(9)).toBe(0);
    expect(timeBucket(10)).toBe(1);
    expect(timeBucket(99)).toBe(24);
    expect(timeBucket(100)).toBe(25);
    expect(timeBucket(61_897)).toBe(92);
    expect(timeBucket(600_000)).toBe(92);
  });

  const hist = (values: number[]): Hist => {
    const h: Hist = {};
    for (const v of values) h[timeBucket(v)] = (h[timeBucket(v)] ?? 0) + 1;
    return h;
  };

  it('gives a median within its bucket, 10% wide, from 50 ms to a minute', () => {
    for (let v = 50; v < 60_000; v *= 1.07) {
      const m = medianMs(hist([v / 3, v / 2, v, v, v, v * 2, v * 3]))!;
      expect(Math.abs(m / v - 1), `${v}`).toBeLessThan(0.11);
    }
    // spread over a bucket, as real readings are, the ends of buckets even out
    const spread = Array.from({ length: 101 }, (_, i) => 2000 + i * 20);
    expect(Math.abs(medianMs(hist(spread))! / 3000 - 1)).toBeLessThan(0.06);
  });

  it('is null with too few readings, and says when a time is past the last bucket', () => {
    expect(medianMs(undefined)).toBeNull();
    expect(medianMs(hist([100, 100, 100, 100]))).toBeNull();
    expect(medianMs(hist(Array(MIN_LOADS).fill(200_000)))).toBe(LONGEST_MS);
  });

  it('words a time', () => {
    expect([null, 4, 340, 997, 2412, 9960, 14_200, LONGEST_MS].map(loadTime)).toEqual([
      '–',
      '< 10 ms',
      '340 ms',
      '1.0 s',
      '2.4 s',
      '10 s',
      '14 s',
      '> 1 min',
    ]);
  });
});

const AT = Date.UTC(2026, 11, 28, 12);
const NONE = { emails: 0, emailDays: {}, dropped: 0, returningVisitors: new Set<string>() };
let n = 0;
/** A page view and its city event. */
function load(device: 'phone' | 'tablet' | 'desktop', over: object = {}, at = AT): StoredEvent[] {
  const base = { view: `c${++n}`, at, country: null, continent: null };
  return [
    { ...base, t: 'view', path: '/', w: 1, h: 1, device },
    // the server knows less of a later event's device: the view's is the one that counts
    { ...base, t: 'city', device: 'desktop', total, stages, fps: 30, ...over },
  ] as StoredEvent[];
}
const left = { left: true, total: undefined, stages: undefined, fps: undefined };
const many = (k: number, make: () => StoredEvent[]) => Array.from({ length: k }, make).flat();

describe('in a summary', () => {
  it("counts loads and early leavers by the view's device, once for each view", () => {
    const one = load('phone');
    const s = summarize([...one, one[1]!, ...load('phone', left), ...load('desktop')], NONE);
    expect(s.city.since).toBe('2026-12-28');
    expect(s.city.devices?.phone).toMatchObject({ loads: 1, left: 1 });
    expect(s.city.devices?.phone?.hist.total).toEqual({ [timeBucket(total)]: 1 });
    expect(s.city.devices?.phone?.hist.fps).toEqual({ 30: 1 });
    expect(s.city.devices?.desktop?.loads).toBe(1);
    expect(s.city.devices?.tablet).toBeUndefined();
  });

  it('merges to the same as counting everything at once, also through the database', () => {
    const a = many(4, () => load('phone'));
    const b = [
      ...many(3, () => load('phone', { total: 9000, fps: undefined }, AT + 7 * 86_400_000)),
      ...load('tablet', left, AT + 7 * 86_400_000),
    ];
    const whole = summarize([...a, ...b], NONE).city;
    const parts = [summarize(b, NONE), summarize(a, NONE)].map((s) =>
      readSummary(JSON.parse(JSON.stringify(s))),
    );
    expect(mergeSummaries(parts[0]!, parts[1]!).city).toEqual(whole);
    expect(whole.since).toBe('2026-12-28');
    expect(mergeCity({}, whole)).toEqual(whole);
  });

  it('reads old and damaged summaries as empty', () => {
    expect(readSummary({ views: 3 }).city).toEqual({});
    expect(emptySummary().city).toEqual({});
    expect(readCity({ since: 'x', devices: { phone: 4, watch: { loads: 1 } } })).toEqual({});
    expect(
      readCity({
        devices: { phone: { loads: 'a', left: -1, hist: { total: { 5: 2, x: 1, 400: 1 } } } },
      }),
    ).toEqual({ devices: { phone: { loads: 0, left: 0, hist: { total: { 5: 2 } } } } });
  });
});

describe('for the lab', () => {
  const input = {
    now: AT,
    range: '7d' as const,
    current: emptySummary(),
    weeks: [] as { weekStart: number; summary: ReturnType<typeof emptySummary> }[],
    months: [],
    cohorts: [],
    lastClosedWeek: null,
    pages: [],
  };

  it('ranks the stages by the slower device, and leaves out one with too few loads', () => {
    const s = summarize(
      [
        ...many(5, () => load('phone', { total: 20_000, stages: { ...stages, sky: 8000 } })),
        ...many(4, () => load('desktop')),
      ],
      NONE,
    ).city;
    const f = cityFigures(s, s);
    expect(f.ranked).toHaveLength(STAGES.length);
    expect(f.ranked.slice(0, 2)).toEqual(['sky', 'build']);
    expect(f.devices.phone.fps).toBe(30);
    expect(f.devices.desktop).toMatchObject({ loads: 4, total: null, fps: null });
    expect(f.devices.desktop.stages.build).toBeNull();
  });

  it('follows the range, but keeps the day counting began', () => {
    const old = AT - 60 * 86_400_000;
    const week = {
      weekStart: Date.UTC(2026, 9, 26),
      summary: summarize(
        many(6, () => load('phone', {}, old)),
        NONE,
      ),
    };
    const near = buildDashboard({ ...input, weeks: [week] }).city;
    expect(near.since).toBe('2026-10-29');
    expect(near.devices.phone.loads).toBe(0);
    const all = buildDashboard({ ...input, range: 'all', weeks: [week] }).city;
    expect(all.devices.phone.loads).toBe(6);
    expect(buildDashboard(input).city.since).toBeNull();
  });

  it('exports the same, with empty cells for what is not known', () => {
    const s = summarize(
      many(5, () => load('tablet')),
      NONE,
    ).city;
    const rows = cityRows(cityFigures(s, s));
    expect(rows).toContainEqual(['city_load', 'all', 'counted_from', '2026-12-28']);
    expect(rows).toContainEqual(['city_load', 'tablet', 'loads', 5]);
    expect(rows).toContainEqual(['city_load', 'tablet', 'median_fps', 30]);
    expect(rows).toContainEqual(['city_load', 'phone', 'median_total_ms', null]);
  });
});
