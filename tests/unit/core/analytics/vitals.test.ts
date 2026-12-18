import { describe, expect, it } from 'vitest';
import { addSplit, vitalBucket } from '@core/analytics/vitals';

describe('vitals', () => {
  it('buckets each vital at Google thresholds', () => {
    expect([vitalBucket('lcp', 2500), vitalBucket('lcp', 2501), vitalBucket('lcp', 4001)]).toEqual([
      0, 1, 2,
    ]);
    expect([vitalBucket('inp', 200), vitalBucket('inp', 500), vitalBucket('inp', 501)]).toEqual([
      0, 1, 2,
    ]);
    expect([vitalBucket('cls', 0.1), vitalBucket('cls', 0.25), vitalBucket('cls', 0.26)]).toEqual([
      0, 1, 2,
    ]);
  });

  it('adds splits, treating a missing one as zeros', () => {
    expect(addSplit([1, 2, 3], [1, 0, 1])).toEqual([2, 2, 4]);
    expect(addSplit(undefined, [1, 0, 1])).toEqual([1, 0, 1]);
    expect(addSplit(undefined, undefined)).toEqual([0, 0, 0]);
  });
});
