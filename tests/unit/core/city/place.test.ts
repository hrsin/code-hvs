import { panePlace, platePlace } from '@core/city/place';
import { describe, expect, it } from 'vitest';

const view = { w: 1440, h: 900, tab: 58 };

describe('where a plate stands', () => {
  it('is centred under the panel, on the floor', () =>
    expect(platePlace({ x: 880, y: 400, w: 240, h: 370 }, { w: 400, h: 80 }, view)).toEqual({
      left: 800,
      top: 770,
    }));
  it('stays on the page and off the menu tab', () => {
    expect(platePlace({ x: 1300, y: 800, w: 240, h: 300 }, { w: 400, h: 80 }, view)).toEqual({
      left: 982,
      top: 808,
    });
    expect(platePlace({ x: -300, y: -90, w: 100, h: 20 }, { w: 400, h: 80 }, view)).toEqual({
      left: 12,
      top: 12,
    });
  });
  it('starts at the edge when it is wider than the page', () =>
    expect(
      platePlace({ x: 0, y: 0, w: 100, h: 0 }, { w: 500, h: 80 }, { w: 360, h: 740, tab: 40 }).left,
    ).toBe(12));
});

describe('where the form hangs', () => {
  it('fits between the bars, 12 px from each', () =>
    expect(panePlace({ x: 416, y: 0, w: 340, h: 900 }, view)).toEqual({ left: 428, width: 316 }));
  it('reaches over the left bar where the space is under 320 px', () =>
    expect(panePlace({ x: 370, y: 0, w: 302, h: 800 }, { w: 1280, h: 800, tab: 58 })).toEqual({
      left: 320,
      width: 340,
    }));
  it('is never wider than a form should be', () =>
    expect(panePlace({ x: 740, y: 0, w: 605, h: 1440 }, { w: 2560, h: 1440, tab: 58 })).toEqual({
      left: 853,
      width: 480,
    }));
  it('stays on the page', () =>
    expect(panePlace({ x: -100, y: 0, w: 250, h: 600 }, { w: 800, h: 600, tab: 58 }).left).toBe(
      12,
    ));
});
