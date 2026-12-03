import { placeTooltip } from '@core/ui/placeTooltip';
import { describe, expect, it } from 'vitest';

const vp = { w: 400, h: 300 };
const size = { w: 100, h: 20 };

describe('placeTooltip', () => {
  it('sits above-right of the point', () => {
    expect(placeTooltip({ x: 100, y: 100 }, size, vp, 10, 8)).toEqual({ x: 110, y: 70 });
  });
  it('flips left near the right edge and below near the top', () => {
    expect(placeTooltip({ x: 380, y: 10 }, size, vp, 10, 8)).toEqual({ x: 270, y: 20 });
  });
  it('never leaves the viewport, even for a point outside it or an oversized label', () => {
    for (const p of [
      { x: -50, y: -50 },
      { x: 999, y: 999 },
      { x: 200, y: 299 },
    ]) {
      const r = placeTooltip(p, size, vp, 10, 8);
      expect(r.x).toBeGreaterThanOrEqual(8);
      expect(r.x + size.w).toBeLessThanOrEqual(vp.w - 8);
      expect(r.y).toBeGreaterThanOrEqual(8);
      expect(r.y + size.h).toBeLessThanOrEqual(vp.h - 8);
    }
    expect(placeTooltip({ x: 10, y: 10 }, { w: 600, h: 20 }, vp, 10, 8).x).toBe(8);
  });
});
