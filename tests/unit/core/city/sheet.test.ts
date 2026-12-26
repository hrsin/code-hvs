import { BACK, openingAt, OPENING_MS, TEMPO, TEMPO_TOUCH } from '@core/city/opening/sheet';
import { expect, it } from 'vitest';

it('starts as mist with a full name', () =>
  expect(openingAt(0, false)).toMatchObject({
    fill: 1,
    zoom: 1,
    mist: 1,
    back: BACK,
    over: false,
  }));
it('has let the city through before it moves', () =>
  expect(openingAt(750, false)).toMatchObject({ fill: 0, zoom: 1, mist: 1 }));
it('has no mist left at the end', () =>
  expect(openingAt(OPENING_MS, false)).toMatchObject({ mist: 0, over: true }));
it('goes deeper on a phone, where the letter is smaller', () =>
  expect(openingAt(OPENING_MS, true).zoom).toBeGreaterThan(openingAt(OPENING_MS, false).zoom));
it('only ever goes forward', () => {
  let last = openingAt(0, false);
  for (let ms = 50; ms <= OPENING_MS; ms += 50) {
    const now = openingAt(ms, false);
    expect(now.zoom).toBeGreaterThanOrEqual(last.zoom);
    expect(now.back).toBeLessThanOrEqual(last.back);
    expect(now.mist).toBeLessThanOrEqual(last.mist);
    last = now;
  }
});
it('goes the same way in less time on a touch device', () => {
  const { length } = TEMPO_TOUCH;
  for (const share of [0, 0.3, 0.6, 0.9, 1])
    expect(openingAt(share * length, true, length)).toEqual(openingAt(share * OPENING_MS, true));
});
it('keeps a phone little more than a second, and a computer as long as before', () => {
  expect(TEMPO_TOUCH.wait + TEMPO_TOUCH.length).toBeLessThan(1200);
  expect(TEMPO).toEqual({ wait: 6500, length: 2700 });
});
