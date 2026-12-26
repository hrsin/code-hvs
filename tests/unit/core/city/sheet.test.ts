import { BACK, openingAt, OPENING_MS } from '@core/city/opening/sheet';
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
