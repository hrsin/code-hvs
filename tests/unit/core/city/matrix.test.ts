import { describe, expect, it } from 'vitest';
import { KEY_MIN_W, keyWidth } from '@core/city/action/matrix/build';
import { hsh, seeded } from '@core/city/action/matrix/math';
import { sdKey, type Key } from '@core/city/action/matrix/key';
import { envelope, GLYPHS, PRESS_LOCK, settled, slots } from '@core/city/action/matrix/timeline';

const word = (e: number, first: string, second?: string) =>
  slots(e, 0, first, second)
    .map((s) => (s.done ? s.ch : '?'))
    .join('');

describe('the matrix key', () => {
  it('hashes and seeds the same way every time', () => {
    expect(hsh(3, 4, 5)).toBe(hsh(3, 4, 5));
    expect(hsh(3, 4, 5)).toBeGreaterThanOrEqual(0);
    expect(hsh(3, 4, 5)).toBeLessThanOrEqual(1);
    const a = seeded(3);
    const b = seeded(3);
    expect([a(), a()]).toEqual([b(), b()]);
  });

  it('rests with the dots up and no rain', () => {
    expect(envelope(-1)).toMatchObject({ rain: 0, dots: 1, band: 0, flash: 0 });
    expect(slots(-1, 0, 'Go')).toEqual([]);
  });

  it('floods, decodes and comes back within the lock', () => {
    expect(envelope(0.2).rain).toBe(1);
    expect(envelope(0.2).dots).toBe(0);
    expect(envelope(1).band).toBe(1);
    expect(envelope(3.55).dots).toBeCloseTo(1);
    expect(envelope(3.55).rain).toBeCloseTo(0);
    expect(PRESS_LOCK).toBeGreaterThan(3.5);
  });

  it('locks one word letter by letter, in capitals, and keeps a space as a gap', () => {
    expect(word(0.4, 'To About')).toMatch(/^\?+$/);
    expect(word(settled('To About'), 'To About')).toBe('TOABOUT');
    expect(slots(2, 0, 'Hi').every((s) => s.done)).toBe(true);
  });

  it('re-scrambles into a second word and centres both', () => {
    expect(word(1.2, 'WHITE', 'RABBIT')).toBe('WHITE');
    expect(word(settled('WHITE', 'RABBIT'), 'WHITE', 'RABBIT')).toBe('RABBIT');
    const xs = slots(2.2, 0, 'WHITE', 'RABBIT').map((s) => s.x);
    expect(xs[0]).toBeCloseTo(-2.5);
    expect(xs.at(-1)).toBeCloseTo(2.5);
    expect(slots(3.5, 0, 'WHITE', 'RABBIT')).toEqual([]);
  });

  it('scrambles with glyphs from its set, the same at the same moment', () => {
    const a = slots(0.5, 1.234, 'ABCDEFGH');
    expect(a.every((s) => GLYPHS.includes(s.ch))).toBe(true);
    expect(slots(0.5, 1.234, 'ABCDEFGH')).toEqual(a);
  });

  it('measures the pill as a capsule', () => {
    const K = { x: 0, y: 0, w: 200, h: 60 } as Key;
    expect(sdKey(K, 100, 30)).toBe(-30);
    expect(sdKey(K, 100, 0)).toBe(0);
    expect(sdKey(K, 0, 30)).toBeCloseTo(0);
    expect(sdKey(K, -10, 30)).toBeCloseTo(10);
  });

  it("is the reference's 360 px pill, wider only for a label that would not fit", () => {
    expect(keyWidth(100)).toBe(KEY_MIN_W);
    expect(keyWidth(400)).toBe(460);
  });
});
