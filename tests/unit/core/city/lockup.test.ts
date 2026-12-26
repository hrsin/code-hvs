import { lockup } from '@core/city/opening/lockup';
import { expect, it } from 'vitest';

/** letters as wide as they are high, capitals 0.7 of that */
const measure = (word: string) => ({ width: word.length * 100, cap: 70 });
const words = (w: number, h: number) => lockup('Harshvardhan Singh', w, h, measure);

it('stands the name in two rows on a wide screen and three on a phone', () => {
  expect(words(1440, 810).map((r) => r.word)).toEqual(['HARSHVARDHAN', 'SINGH']);
  expect(words(390, 800).map((r) => r.word)).toEqual(['HARSH', 'VARDHAN', 'SINGH']);
});
it('stays on the page, in the middle of it, row under row', () => {
  for (const [w, h] of [
    [1440, 810],
    [390, 800],
    [844, 390],
    [2560, 1080],
  ] as const) {
    const rows = words(w, h);
    let foot = 0;
    for (const r of rows) {
      const width = (measure(r.word).width * r.size) / 100;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + width).toBeLessThanOrEqual(w);
      expect(Math.abs(r.x + width / 2 - w / 2)).toBeLessThan(1);
      expect(r.y - 0.7 * r.size).toBeGreaterThan(foot); // y is the foot of its letters
      foot = r.y;
    }
    expect(foot).toBeLessThan(h);
  }
});
it('keeps a name of one word in one row', () =>
  expect(lockup('Ada', 390, 800, measure).map((r) => r.word)).toEqual(['ADA']));
