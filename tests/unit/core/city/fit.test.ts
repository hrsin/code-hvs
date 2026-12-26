import { fitLines } from '@core/city/type/fit';
import { expect, it } from 'vitest';

it('makes every line fill the measure', () =>
  expect(fitLines([500, 250], 400, 999)).toEqual([80, 160]));
it('keeps a short line from growing past the largest size', () =>
  expect(fitLines([500, 100], 400, 120)).toEqual([80, 120]));
it('gives nothing for a measure of 0, as in a hidden panel', () =>
  expect(fitLines([500], 0, 120)).toEqual([0]));
it('gives nothing for a line that has no width yet', () =>
  expect(fitLines([0], 400, 120)).toEqual([0]));
