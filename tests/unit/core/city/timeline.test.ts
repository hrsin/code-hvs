import { flyStep, SECTION_IDS, sectionAnchor, sectionOpacity } from '@core/city/engine/timeline';
import { describe, expect, it } from 'vitest';

const DT = 1 / 20; // the engine's longest step: a slow device flies in these

describe('flyStep', () => {
  it('reaches every section, from either end, without passing it', () => {
    const last = sectionAnchor(SECTION_IDS.length - 1);
    SECTION_IDS.forEach((id, i) => {
      for (const start of [0, last]) {
        const target = sectionAnchor(i);
        let at = start;
        for (let n = 0; n < 200 && at !== target; n++) {
          const next = flyStep(at, target, DT);
          expect(Math.abs(target - next), id).toBeLessThan(Math.abs(target - at));
          expect(Math.sign(target - next) * Math.sign(target - at), id).toBeGreaterThanOrEqual(0);
          at = next;
        }
        expect(at, id).toBe(target);
        expect(sectionOpacity(i, at), id).toBeGreaterThan(0.55);
      }
    });
  });

  it('keeps to its top speed over a short way, and catches up over a long one', () => {
    expect(flyStep(0, 3, DT)).toBeCloseTo(2.6 * DT);
    expect(flyStep(3, 0, DT)).toBeCloseTo(3 - 2.6 * DT);
    expect(flyStep(0, 10, DT)).toBeGreaterThan(1);
  });
});
