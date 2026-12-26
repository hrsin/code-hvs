import { panePlace } from '@core/city/place';
import { describe, expect, it } from 'vitest';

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
