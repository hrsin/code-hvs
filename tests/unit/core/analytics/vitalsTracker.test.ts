import { describe, expect, it } from 'vitest';
import { createVitalsTracker } from '@core/analytics/vitalsTracker';

const both = { clsSupported: true, inpSupported: true };
const ev = (duration: number, interactionId = 1, startTime = 10) => ({
  duration,
  interactionId,
  startTime,
});
const shift = (value: number, hadRecentInput = false, startTime = 10) => ({
  value,
  hadRecentInput,
  startTime,
});

describe('createVitalsTracker', () => {
  it('reports CLS 0 when supported and nothing shifted, and no INP without interactions', () => {
    expect(createVitalsTracker(both).read()).toEqual({ cls: 0 });
  });

  it('reports nothing for an unsupported vital', () => {
    const t = createVitalsTracker({ clsSupported: false, inpSupported: false });
    t.addShifts([shift(0.2)]);
    t.addEvents([ev(300)]);
    expect(t.read()).toEqual({});
  });

  it('sums shifts without recent input', () => {
    const t = createVitalsTracker(both);
    t.addShifts([shift(0.05), shift(0.3, true), shift(0.02)]);
    expect(t.read().cls).toBeCloseTo(0.07);
  });

  it('takes the largest duration among entries with an interactionId', () => {
    const t = createVitalsTracker(both);
    t.addEvents([ev(120), ev(900, 0), ev(250, 2)]);
    expect(t.read().inp).toBe(250);
  });

  it('reset zeroes the view and ignores entries from before it', () => {
    const t = createVitalsTracker(both);
    t.addEvents([ev(250)]);
    t.addShifts([shift(0.4)]);
    t.reset(100);
    expect(t.read()).toEqual({ cls: 0 });
    t.addEvents([ev(500, 3, 99)]);
    t.addShifts([shift(0.4, false, 99)]);
    expect(t.read()).toEqual({ cls: 0 });
    t.addEvents([ev(60, 4, 100)]);
    t.addShifts([shift(0.1, false, 100)]);
    expect(t.read()).toEqual({ inp: 60, cls: 0.1 });
  });

  it('counts the first input whatever its duration or id, so a quick view still reports an INP', () => {
    const t = createVitalsTracker(both);
    t.addFirstInput([{ duration: 16, startTime: 10 }]);
    expect(t.read()).toEqual({ inp: 16, cls: 0 });
    t.addEvents([ev(120)]);
    expect(t.read().inp).toBe(120);
    t.reset(100);
    t.addFirstInput([{ duration: 24, startTime: 50 }]);
    expect(t.read()).toEqual({ cls: 0 });
    const off = createVitalsTracker({ clsSupported: true, inpSupported: false });
    off.addFirstInput([{ duration: 16, startTime: 10 }]);
    expect(off.read()).toEqual({ cls: 0 });
  });
});
