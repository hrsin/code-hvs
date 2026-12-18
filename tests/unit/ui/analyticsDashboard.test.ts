// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import AnalyticsDashboard from '@ui/lab/AnalyticsDashboard.astro';
import Heatmap from '@ui/lab/Heatmap.astro';
import { buildDashboard } from '@core/analytics/dashboard';
import { emptySummary } from '@core/analytics/summary';

const NOW = Date.UTC(2026, 11, 16);
const filled = buildDashboard({
  now: NOW,
  range: '30d',
  current: {
    ...emptySummary(),
    views: 1234,
    visits: 300,
    returningVisits: 40,
    timeMs: 60_000,
    leaves: 20,
    emails: 2,
    dropped: 5,
    pages: { '/': 900, '/projects': 334 },
    projects: { 'six-layer-ecu': 12 },
    speed: { AS: [0, 1, 2, 0, 0, 1] },
    clicks: { '/|desktop': { '3,4': 2 } },
  },
  weeks: [],
  months: [],
  cohorts: [],
  lastClosedWeek: null,
  pages: ['/', '/projects'],
});

describe('AnalyticsDashboard', () => {
  it('shows the figures, lists, speed table and dropped count', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(AnalyticsDashboard, {
      props: { dashboard: filled, range: '30d' },
    });
    expect(html).toContain('1,234');
    expect(html).toContain('3.0 s'); // average time on a page
    expect(html).toContain('six-layer-ecu');
    expect(html).toContain('≤ 1 s');
    expect(html).toContain('5 events dropped by the daily cap.');
    expect(html).toMatch(/href="\?range=30d"[^>]*aria-current="page"/);
  });

  it('says so when there is nothing in the range', async () => {
    const empty = buildDashboard({
      now: NOW,
      range: '7d',
      current: emptySummary(),
      weeks: [],
      months: [],
      cohorts: [],
      lastClosedWeek: null,
      pages: [],
    });
    const container = await AstroContainer.create();
    const html = await container.renderToString(AnalyticsDashboard, {
      props: { dashboard: empty, range: '7d' },
    });
    expect(html).toContain('No visits counted in this range yet.');
    expect(html).not.toContain('dropped by the daily cap');
  });
});

describe('Heatmap', () => {
  it('lists the pages with clicks and carries the cells as data', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Heatmap, {
      props: { pages: filled.heatmapPages, clicks: filled.clicks },
    });
    expect(html).toMatch(/<option value="\/"[^>]*>\/<\/option>/);
    expect(html).toContain('{"/|desktop":{"3,4":2}}');
    expect(html).toContain('Dots are approximate on animated pages.');
  });
});
