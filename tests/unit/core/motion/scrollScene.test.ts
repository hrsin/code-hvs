import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildAnchors,
  createScrollScene,
  nearestIndex,
  pathProgress,
  type ScrollDriver,
  type ScrollSection,
} from '@core/motion/scrollScene';
import type { WaypointName } from '@core/scene/types';
import { setupBehaviorTest } from '../../helpers/behavior';
import { stubIntersectionObserver } from '../../helpers/dom';

describe('buildAnchors', () => {
  it('holds tall sections while they fill the viewport and centres short ones', () => {
    // viewport 800: hero 800 tall at 0, projects 1600 at 800, contact 400 at 2400; max 2000.
    const a = buildAnchors(
      [
        { top: 0, height: 800 },
        { top: 800, height: 1600 },
        { top: 2400, height: 400 },
      ],
      800,
      2000,
    );
    expect(a).toEqual([
      { start: 0, end: 0 },
      { start: 800, end: 1600 },
      { start: 2000, end: 2000 }, // 2200 centred, clamped to max scroll
    ]);
  });

  it('stays monotonic when sections are shorter than the viewport', () => {
    const a = buildAnchors(
      [
        { top: 0, height: 300 },
        { top: 300, height: 300 },
      ],
      800,
      1000,
    );
    expect(a[0]).toEqual({ start: 0, end: 0 });
    expect(a[1]!.start).toBeGreaterThanOrEqual(a[0]!.end);
  });
});

describe('pathProgress', () => {
  const anchors = [
    { start: 0, end: 0 },
    { start: 800, end: 1600 },
    { start: 2000, end: 2000 },
  ];
  it.each([
    [0, 0],
    [400, 0.25],
    [800, 0.5],
    [1200, 0.5], // held
    [1800, 0.75],
    [2000, 1],
    [5000, 1],
    [-50, 0],
  ])('y=%i → %f', (y, p) => expect(pathProgress(y, anchors)).toBeCloseTo(p));

  it('is reversible: the same offset gives the same progress either way', () => {
    const down = [0, 300, 900, 1700, 1999].map((y) => pathProgress(y, anchors));
    const up = [1999, 1700, 900, 300, 0].map((y) => pathProgress(y, anchors)).reverse();
    expect(down).toEqual(up);
  });

  it('nearestIndex rounds to the closest waypoint', () => {
    expect(nearestIndex(0.24, 5)).toBe(1);
    expect(nearestIndex(0.1, 5)).toBe(0);
    expect(nearestIndex(1.2, 5)).toBe(4);
  });
});

function fakeDriver(viewport = 800, maxScroll = 2000) {
  let y = 0;
  let onScroll = () => {};
  let onRefresh = () => {};
  const unlisten = vi.fn();
  const driver: ScrollDriver = {
    scroll: () => y,
    metrics: () => ({ viewport, maxScroll }),
    listen(s, r) {
      onScroll = s;
      onRefresh = r;
      return unlisten;
    },
  };
  return {
    driver,
    unlisten,
    scrollTo(next: number) {
      y = next;
      onScroll();
    },
    refresh: () => onRefresh(),
  };
}

function sections(): ScrollSection[] {
  const layout: [WaypointName, number, number][] = [
    ['hero', 0, 800],
    ['projects', 800, 1600],
    ['contact', 2400, 400],
  ];
  return layout.map(([name, top, height]) => {
    const el = document.createElement('section');
    document.body.append(el);
    // Document offsets; the fake driver reports scroll 0 when anchors are measured.
    el.getBoundingClientRect = () => ({ top, height }) as DOMRect;
    return { name, el };
  });
}

describe('createScrollScene', () => {
  let ctx: ReturnType<typeof setupBehaviorTest>;
  afterEach(() => ctx?.teardown());

  it('scrub: feeds a damped progress, reports waypoint changes, stops on destroy', () => {
    ctx = setupBehaviorTest();
    const f = fakeDriver();
    const scrub = vi.fn();
    const onWaypoint = vi.fn();
    const scene = createScrollScene({
      sections: sections(),
      mode: 'scrub',
      scrub,
      onWaypoint,
      driver: f.driver,
    });
    expect(onWaypoint).toHaveBeenCalledWith('hero', true);
    expect(scrub).not.toHaveBeenCalled(); // the caller flies to the initial waypoint itself

    f.scrollTo(1200);
    vi.advanceTimersByTime(2000);
    expect(scrub.mock.lastCall![0]).toBeCloseTo(0.5);
    expect(onWaypoint).toHaveBeenLastCalledWith('projects', false);
    expect(scene.current()).toBe('projects');

    f.scrollTo(0); // and back up: reversible
    vi.advanceTimersByTime(2000);
    expect(scrub.mock.lastCall![0]).toBe(0);
    expect(scene.current()).toBe('hero');

    f.scrollTo(2000);
    scene.destroy();
    const calls = scrub.mock.calls.length;
    vi.advanceTimersByTime(2000);
    expect(scrub.mock.calls.length).toBe(calls);
    expect(f.unlisten).toHaveBeenCalledOnce();
    f.scrollTo(1200); // late events after destroy are ignored, no throw
    expect(scrub.mock.calls.length).toBe(calls);
  });

  it('scrub without smoothing applies progress immediately; refresh re-measures', () => {
    ctx = setupBehaviorTest();
    const f = fakeDriver();
    const scrub = vi.fn();
    const list = sections();
    createScrollScene({
      sections: list,
      mode: 'scrub',
      scrub,
      onWaypoint: () => {},
      smoothing: 0,
      driver: f.driver,
    });
    f.scrollTo(400);
    expect(scrub).toHaveBeenLastCalledWith(0.25);
    // Projects grows (e.g. a pin spacer appears): the hold zone moves after a refresh.
    // (Rects are measured at scroll 0 here, so they double as document offsets.)
    list[1]!.el.getBoundingClientRect = () => ({ top: 1200, height: 1600 }) as DOMRect;
    f.scrollTo(0);
    f.refresh();
    f.scrollTo(400);
    expect(scrub.mock.lastCall![0]).toBeCloseTo(400 / 1200 / 2);
  });

  it('starts on the restored scroll position', () => {
    ctx = setupBehaviorTest();
    const f = fakeDriver();
    f.scrollTo(1200);
    const onWaypoint = vi.fn();
    createScrollScene({
      sections: sections().map((s) => {
        const r = s.el.getBoundingClientRect();
        s.el.getBoundingClientRect = () => ({ top: r.top - 1200, height: r.height }) as DOMRect;
        return s;
      }),
      mode: 'scrub',
      scrub: () => {},
      onWaypoint,
      driver: f.driver,
    });
    expect(onWaypoint).toHaveBeenCalledWith('projects', true);
  });

  it('cut: the centre-line observer picks the section; scroll progress never scrubs', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const io = stubIntersectionObserver();
    const f = fakeDriver();
    const scrub = vi.fn();
    const onWaypoint = vi.fn();
    const list = sections();
    const scene = createScrollScene({
      sections: list,
      mode: 'cut',
      scrub,
      onWaypoint,
      driver: f.driver,
    });
    f.scrollTo(2000);
    vi.advanceTimersByTime(1000);
    expect(scrub).not.toHaveBeenCalled();
    io.trigger(list[2]!.el, true);
    expect(onWaypoint).toHaveBeenLastCalledWith('contact', false);
    io.trigger(list[1]!.el, true);
    expect(scene.current()).toBe('projects');
    scene.destroy();
    expect(io.active()).toBe(0);
  });
});
