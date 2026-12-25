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

describe('where the form opens', () => {
  /** `right`: where the bar beside the window stands */
  const at = (right: number, w: number, h = 800) =>
    panePlace({ x: right - 400, y: 0, w: 400, h }, { w, h, tab: 58 });

  it('ends at the bar, and leaves the left edge to the list of sections', () =>
    expect(at(440, 1500)).toEqual({ left: 84, width: 344 }));
  it('is never wider than a form should be, and then stays at the bar', () =>
    expect(at(697, 2560)).toEqual({ left: 245, width: 440 }));
  it('reaches past the bar rather than over the list, where the window is narrow', () =>
    expect(at(349, 1280)).toEqual({ left: 84, width: 332 }));
  it('stays on a small page', () => {
    const { left, width } = at(110, 400);
    expect(left).toBeGreaterThanOrEqual(12);
    expect(left + width).toBeLessThanOrEqual(400 - 12);
  });
});
