import { Brush } from '@core/city/engine/brush';
import { describe, expect, it } from 'vitest';

const W = 1280;
const H = 720;
const DT = 1 / 60;

/** Drags the mouse to the right, 12 px a frame. */
function stroke(brush: Brush, frames = 30) {
  for (let i = 0; i < frames; i++) {
    brush.move(300 + i * 12, 360);
    brush.update(DT, W, H);
  }
}

describe('Brush', () => {
  for (const plain of [false, true]) {
    describe(plain ? 'with reduced motion' : 'as a liquid', () => {
      const make = () => Object.assign(new Brush(), { plain });

      it('is off until the mouse moves', () => {
        const brush = make();
        brush.update(DT, W, H);
        expect(brush.active).toBe(false);
        expect(brush.outlines).toEqual([]);
      });

      it('outlines the place under the mouse', () => {
        const brush = make();
        stroke(brush);
        expect(brush.active).toBe(true);
        const xs = brush.outlines.flatMap((line) => line.filter((_, i) => i % 2 === 0));
        const ys = brush.outlines.flatMap((line) => line.filter((_, i) => i % 2 === 1));
        const mouse = 300 + 29 * 12;
        expect(Math.min(...xs)).toBeLessThan(mouse);
        expect(Math.max(...xs)).toBeGreaterThan(mouse);
        expect(Math.min(...ys)).toBeLessThan(360);
        expect(Math.max(...ys)).toBeGreaterThan(360);
        expect([...xs, ...ys].every(Number.isFinite)).toBe(true);
      });

      it('drains away once lifted, so the second drawing of the scene stops', () => {
        const brush = make();
        stroke(brush);
        brush.lift();
        for (let i = 0; i < 180; i++) brush.update(DT, W, H);
        expect(brush.active).toBe(false);
        expect(brush.outlines).toEqual([]);
      });
    });
  }
});
