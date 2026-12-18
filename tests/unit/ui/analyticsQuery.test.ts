import { describe, expect, it } from 'vitest';
import { isDaily, totalsSince } from '@ui/lab/analytics/query';
import { dashboardFixture } from '../helpers/dashboardFixture';

const weekly = [{ key: '2026-W50', label: 'Week of 7 Dec', views: 1, visits: 1 }];

describe('analytics query helpers', () => {
  it('isDaily: day keys only', () => {
    expect(isDaily(dashboardFixture().series)).toBe(true);
    expect(isDaily(weekly)).toBe(false);
    expect(isDaily([])).toBe(false);
  });

  it('totalsSince: the first day of week-based totals, else null', () => {
    const from = '2026-12-07';
    expect(totalsSince(dashboardFixture({ totalsFrom: from }), '30d')).toBeNull();
    expect(totalsSince(dashboardFixture({ totalsFrom: from, series: weekly }), '30d')).toBe(from);
    expect(totalsSince(dashboardFixture({ totalsFrom: from }), 'all')).toBe(from);
    expect(totalsSince(dashboardFixture({ series: weekly }), '30d')).toBeNull();
  });
});
