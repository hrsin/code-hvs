/** ADR-079: the dev-only sample data is stable and obeys the real summary rules. */
import { describe, expect, it } from 'vitest';
import { buildDashboard } from '@core/analytics/dashboard';
import { sampleRecord } from '@core/analytics/sample';

const NOW = Date.UTC(2026, 11, 20, 12);

describe('sampleRecord', () => {
  it('is the same every time', () => {
    expect(sampleRecord(NOW, ['rig'])).toEqual(sampleRecord(NOW, ['rig']));
  });

  it('fills every widget of the dashboard', () => {
    const d = buildDashboard({
      now: NOW,
      range: '30d',
      ...sampleRecord(NOW, ['rig', 'ecu']),
      months: [],
      cohorts: [],
      lastClosedWeek: null,
      pages: ['/', '/projects/rig'],
    });
    expect(d.totals.views).toBeGreaterThan(100);
    expect(d.series).toHaveLength(30);
    expect(d.sources.channels.length).toBeGreaterThan(3);
    expect(d.conversions.contacts).toBeGreaterThan(0);
    expect(d.scroll.length).toBeGreaterThan(0);
    expect(d.engagement.rate).not.toBeNull();
    expect(d.top.projects.map(([k]) => k)).toContain('rig');
  });

  it('has a longer record in weeks, so the six-month graph shows a gap, then months', () => {
    const { current, weeks } = sampleRecord(NOW, ['rig']);
    expect(weeks.length).toBeGreaterThan(15);
    const d = buildDashboard({
      now: NOW,
      range: '30d',
      current,
      weeks,
      months: [],
      cohorts: [],
      lastClosedWeek: null,
      pages: ['/'],
    });
    const months = d.visitGraphs['6m'].points.map((p) => p.visits);
    expect(months[0]).toBeNull();
    expect(months.slice(2).every((n) => n !== null && n > 0)).toBe(true);
    // the seven days of the graph and of the page's own range are the same days
    const week = d.series.slice(-7).reduce((n, p) => n + p.visits, 0);
    expect(d.visitGraphs['7d'].total).toBe(week);
  });
});
