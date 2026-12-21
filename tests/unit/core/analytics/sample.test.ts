/** ADR-079: the dev-only sample data is stable and obeys the real summary rules. */
import { describe, expect, it } from 'vitest';
import { buildDashboard } from '@core/analytics/dashboard';
import { sampleSummary } from '@core/analytics/sample';

const NOW = Date.UTC(2026, 11, 20, 12);

describe('sampleSummary', () => {
  it('is the same every time', () => {
    expect(sampleSummary(NOW, ['rig'])).toEqual(sampleSummary(NOW, ['rig']));
  });

  it('fills every widget of the dashboard', () => {
    const d = buildDashboard({
      now: NOW,
      range: '30d',
      current: sampleSummary(NOW, ['rig', 'ecu']),
      weeks: [],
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
});
