// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import AnalyticsDashboard from '@ui/lab/AnalyticsDashboard.astro';
import RangePills from '@ui/lab/analytics/RangePills.astro';
import Heatmap from '@ui/lab/Heatmap.astro';
import { buildDashboard, type Dashboard } from '@core/analytics/dashboard';
import { emptySummary } from '@core/analytics/summary';
import { dashboardFixture } from '../helpers/dashboardFixture';

const NOW = Date.UTC(2026, 11, 16);

async function render(
  dashboard: Dashboard,
  props: { range?: string; order?: 'most' | 'least' } = {},
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(AnalyticsDashboard, {
    props: { dashboard, range: props.range ?? '30d', order: props.order ?? 'most' },
  });
}

/** The page paths in the Pages card (only its rows are paths), in the order they are drawn. */
const pageOrder = (html: string): string[] =>
  [...html.matchAll(/data-row="(\/[^"]*)"/g)].map((m) => m[1]!);

describe('AnalyticsDashboard', () => {
  it('draws zero-view pages faint', async () => {
    const html = await render(dashboardFixture());
    const row = html.match(/data-row="\/projects\/test-rig"[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(row).toMatch(/class="lab-dotbar faint/);
    const busy = html.match(/data-row="\/"[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(busy).not.toMatch(/lab-dotbar faint/);
  });

  it('lists the least visited first with ?pages=least, keeping the range in its links', async () => {
    const most = pageOrder(await render(dashboardFixture()));
    const least = await render(dashboardFixture(), { order: 'least', range: '7d' });
    expect(most[0]).toBe('/');
    expect(pageOrder(least)).toEqual([...most].reverse());
    expect(least).toMatch(/href="\?range=7d&amp;pages=least"[^>]*aria-current="true"/);
    expect(least).toContain('href="?range=7d"');
  });

  it('shows each page with its views and average time', async () => {
    const html = await render(dashboardFixture());
    const row = html.match(/data-row="\/about"[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(row).toContain('96');
    expect(row).toContain('1 m 5 s');
  });

  it('says "Not enough data yet" when no come-back rate is known', async () => {
    const html = await render(dashboardFixture({ retention: { rate: null, weeks: [] } }));
    expect(html).toContain('Not enough data yet');
    expect(html).not.toContain('NaN');
    expect(html).toContain('Visitors who accepted the notice, seen again after their first week.');
  });

  it('shows the come-back rate as a whole percent and its weeks', async () => {
    const html = await render(dashboardFixture());
    expect(html).toContain('22%');
    expect(html).toContain('30%');
    expect(html).toContain('Come back, week by week');
  });

  it('shows no comparison when change.visits is null', async () => {
    const off = await render(
      dashboardFixture({ change: { views: null, visits: null, emails: null } }),
    );
    expect(off).not.toContain('days before');
    const on = await render(dashboardFixture());
    expect(on).toContain('+14% on the 30 days before');
  });

  it('notes where the daily chart starts', async () => {
    const html = await render(dashboardFixture({ since: '2026-12-19' }));
    expect(html).toContain('Daily from 19 Dec');
  });

  it('notes where the week-based cards start, once', async () => {
    const html = await render(dashboardFixture({ totalsFrom: '2026-12-07' }));
    expect(html.match(/from 7 Dec/g)).toHaveLength(1);
  });

  it('shows the average visit and per-page time in human units', async () => {
    const html = await render(dashboardFixture());
    expect(html).toContain('1 m 42 s');
    expect(html).toContain('Per page: 38 s');
    const none = await render(
      dashboardFixture({
        totals: { views: 0, visits: 0, emails: 0, avgVisitMs: null, avgPageMs: null },
      }),
    );
    expect(none).toContain('Per page: –');
    expect(none).not.toContain('NaN');
  });

  it('renders the speed card with INP, CLS and the no-reading note', async () => {
    const html = await render(dashboardFixture());
    expect(html).toContain('INP');
    expect(html).toContain('CLS');
    expect(html).toContain('6 page loads gave no load reading');
    expect(html).toContain('No CLS readings yet in this range.');
    expect(html).toContain('Asia');
  });

  it('gives every card its empty state when the range has nothing', async () => {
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
    const html = await render(empty, { range: '7d' });
    expect(html).toContain('No page views yet in this range.');
    expect(html).toContain('No countries yet in this range.');
    expect(html).toContain('No devices yet in this range.');
    expect(html).toContain('Not enough data yet');
    expect(html).not.toContain('days before');
    expect(html).not.toMatch(/NaN|undefined/);
    expect(html).not.toContain('dropped by the daily cap');
  });

  it('counts dropped events', async () => {
    const html = await render(dashboardFixture({ dropped: 5 }));
    expect(html).toContain('5 events dropped by the daily cap.');
  });
});

describe('RangePills', () => {
  it('links every range, keeping the pages order', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(RangePills, {
      props: { range: '30d', order: 'least' },
    });
    expect(html).toMatch(/href="\?range=30d&amp;pages=least"[^>]*aria-current="true"/);
    for (const label of ['7 days', '30 days', '90 days', 'All']) expect(html).toContain(label);
  });
});

describe('Heatmap', () => {
  it('offers the pages with clicks as pills and carries the cells as data', async () => {
    const d = dashboardFixture();
    const container = await AstroContainer.create();
    const html = await container.renderToString(Heatmap, {
      props: { pages: d.heatmapPages, clicks: d.clicks },
    });
    expect(html).toMatch(/<input[^>]*name="heat-page"[^>]*value="\/"[^>]*checked/);
    expect(html).toContain('{"/|desktop":{"3,4":2},"/about|phone":{"1,1":1}}');
    expect(html).toContain('Dots are approximate on animated pages.');
  });
});
