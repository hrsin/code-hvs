import { describe, expect, it } from 'vitest';
import {
  countryName,
  dayMonth,
  duration,
  percent,
  regionName,
  signedPercent,
  splitPercents,
  splitShares,
} from '@core/analytics/display';

describe('analytics display', () => {
  it('duration: human units, "–" when not recorded', () => {
    expect(duration(null)).toBe('–');
    expect(duration(Number.NaN)).toBe('–');
    expect(duration(400)).toBe('< 1 s');
    expect(duration(38_000)).toBe('38 s');
    expect(duration(80_000)).toBe('1 m 20 s');
    expect(duration(120_000)).toBe('2 m');
    expect(duration(3_900_000)).toBe('1 h 5 m');
  });

  it('percent: whole numbers, "–" for null', () => {
    expect(percent(0.224)).toBe('22%');
    expect(percent(1)).toBe('100%');
    expect(percent(null)).toBe('–');
    expect(percent(Number.POSITIVE_INFINITY)).toBe('–');
  });

  it('signedPercent: a sign on changes', () => {
    expect(signedPercent(0.14)).toBe('+14%');
    expect(signedPercent(-0.05)).toBe('−5%');
    expect(signedPercent(0.001)).toBe('0%');
  });

  it('dayMonth: "19 Dec", with the year on request', () => {
    expect(dayMonth('2026-12-19')).toBe('19 Dec');
    expect(dayMonth('2025-01-07', true)).toBe('7 Jan 2025');
  });

  it('splitShares: shares of good / needs work / poor, nulls with no readings', () => {
    expect(splitShares([3, 1, 0])).toEqual([0.75, 0.25, 0]);
    expect(splitShares([0, 0, 0])).toEqual([null, null, null]);
  });

  it('splitPercents: whole percents that sum to 100 (largest remainder)', () => {
    expect(splitPercents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(splitPercents([2, 1, 0])).toEqual([67, 33, 0]);
    expect(splitPercents([18, 2, 1])).toEqual([86, 9, 5]); // plain rounding gives 86 + 10 + 5
    expect(splitPercents([0, 0, 0])).toBeNull();
  });
});

describe('analytics names', () => {
  it('regionName: continent names, Unknown for the rest', () => {
    expect(regionName('AS')).toBe('Asia');
    expect(regionName('??')).toBe('Unknown');
  });

  it('countryName: English names, Unknown for a missing country', () => {
    expect(countryName('DE')).toBe('Germany');
    expect(countryName('??')).toBe('Unknown');
  });
});
