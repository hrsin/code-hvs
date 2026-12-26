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
    expect(least).toMatch(/href="\?range=7d&amp;pages=least#pages"[^>]*aria-current="true"/);
    expect(least).toContain('href="?range=7d#pages"');
    expect(least).toContain('id="pages"');
  });

  it('shows each page with its views and average time', async () => {
    const html = await render(dashboardFixture());
    const row = html.match(/data-row="\/about"[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(row).toContain('96');
    expect(row).toContain('1 m 5 s');
  });

  it('says "Not enough data yet" when no come-back rate is known', async () => {
    const html = await render(dashboardFixture({ retention: { rate: null, weeks: [] } }));
    expect(html).toContain('Not enough data yet to say who comes back.');
    expect(html).not.toContain('NaN');
    expect(html).toContain('visitors who accepted the notice, seen again after their first week.');
  });

  it('shows the come-back rate as a whole percent and its weeks', async () => {
    const html = await render(dashboardFixture());
    expect(html).toContain('22%');
    expect(html).toContain('30%');
    expect(html).toContain('Come back, week by week');
  });

  it('shows no comparison when the window before is not covered', async () => {
    const off = await render(
      dashboardFixture({ change: { views: null, visits: null, emails: null } }),
    );
    expect(off).not.toContain('days before');
    expect(off).not.toContain('+14%');
    const on = await render(dashboardFixture());
    expect(on).toContain('Changes are against the 30 days before.');
    expect(on).toMatch(/Page views<\/dt>[\s\S]*?412[\s\S]*?<small[^>]*>\+8%<\/small>/);
    expect(on).toMatch(/<small[^>]*>\+14%<\/small>/);
  });

  it('draws visits in three views, shows one, and offers them in a labelled dropdown', async () => {
    const html = await render(dashboardFixture());
    expect(html).toMatch(/<label[^>]*for="visits-view"[^>]*>\s*Period of the visits graph/);
    expect(html).toMatch(/<select[^>]*id="visits-view"[^>]*name="visits"/);
    for (const name of ['Last 7 days', 'Last 5 weeks', 'Last 6 months'])
      expect(html).toContain(name);
    const panel = (v: string) =>
      html.split(`data-view-panel="${v}"`)[1]!.split('</figure>')[0]!.replace(/\s+/g, ' ');
    expect(panel('7d')).not.toMatch(/^[^>]*hidden/);
    expect(panel('5w')).toMatch(/^[^>]*hidden/);
    expect(panel('6m')).toMatch(/^[^>]*hidden/);
    const rows = (v: string) =>
      [...panel(v).matchAll(/<th scope="row"[^>]*>(.*?)<\/th> ?<td[^>]*>(.*?)<\/td>/g)].map((m) => [
        m[1]!.trim(),
        m[2]!.trim(),
      ]);
    expect(rows('7d')).toHaveLength(7);
    expect(rows('7d')[6]![0]).toBe('Fri 18 Dec, so far');
    expect(rows('5w')).toHaveLength(5);
    expect(rows('5w')[4]![0]).toBe('Week of 14 Dec, so far');
    // recorded from 19 Nov: the months before are gaps, not zeros
    expect(rows('6m').map(([l, v]) => [l, v === '–'])).toEqual([
      ['Jul 2026', true],
      ['Aug 2026', true],
      ['Sep 2026', true],
      ['Oct 2026', true],
      ['Nov 2026', false],
      ['Dec 2026, so far', false],
    ]);
    expect(panel('6m')).toContain('since 19 Nov, when daily counts began');
    expect(panel('7d')).toContain('in the last 7 days');
  });

  it('without JavaScript, ?visits= picks the view and the form keeps the range', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(AnalyticsDashboard, {
      props: { dashboard: dashboardFixture(), range: '90d' },
      request: new Request('https://code-hvs.com/lab/analytics?range=90d&visits=6m'),
    });
    expect(html).toMatch(/data-view-panel="7d"[^>]*hidden/);
    expect(html).toMatch(/data-view-panel="6m"(?![^>]*hidden)/);
    expect(html).toMatch(/<option value="6m" selected/);
    expect(html).toContain('<input type="hidden" name="range" value="90d"');
    expect(html).toMatch(/<noscript>\s*<button/);
  });

  it('draws visits by device, says what is estimated, and from when it counts', async () => {
    const card = (html: string) =>
      html.split('data-id="devices"')[1]!.split('</article>')[0]!.replace(/\s+/g, ' ');
    const html = card(await render(dashboardFixture()));
    expect([...html.matchAll(/data-device="(\w+)"/g)].map((m) => m[1])).toEqual([
      'phone',
      'tablet',
      'laptop',
      'large',
      'computer',
    ]);
    expect(html).toMatch(
      /data-device="laptop"[\s\S]*?Laptop[\s\S]*?50[\s\S]*?39%[\s\S]*?--w:1\.000/,
    );
    expect(html).toContain('is an estimate');
    expect(html).not.toContain('from 9 Dec');
    const counts = { phone: 3, tablet: 0, laptop: 1, large: 0, computer: 0 };
    const part = { counts, total: 4, since: '2026-12-09' };
    expect(card(await render(dashboardFixture({ visitDevices: part })))).toContain(
      'Counted from 9 Dec 2026, not the whole range.',
    );
    const none = { counts: { ...counts, phone: 0, laptop: 0 }, total: 0, since: null };
    expect(card(await render(dashboardFixture({ visitDevices: none })))).toContain(
      'The visits in this range were not counted by device.',
    );
  });

  it('says where speed scores and time per page start counting', async () => {
    const html = await render(dashboardFixture({ since: '2026-12-19' }));
    const speed = html.match(/<h2[^>]*>Speed<\/h2>[\s\S]*$/)?.[0] ?? '';
    expect(speed).toContain('Counted from 19 Dec.');
    const pages = html.match(/id="pages"[\s\S]*?<\/article>/)?.[0] ?? '';
    expect(pages).toContain('Average time counted from 19 Dec.');
    const none = await render(dashboardFixture());
    expect(none).not.toContain('ounted from');
  });

  it('notes where the week-based cards start, once', async () => {
    const html = await render(dashboardFixture({ totalsFrom: '2026-12-07' }));
    expect(html.match(/from 7 Dec/g)).toHaveLength(1);
  });

  it('with a weekly series, labels the headline totals "since" the first week they cover', async () => {
    const weekly = dashboardFixture({
      since: '2026-12-19',
      totalsFrom: '2026-12-07',
      change: { views: null, visits: null, emails: null },
      series: [
        { key: '2026-W50', label: 'Week of 7 Dec', views: 40, visits: 12 },
        { key: '2026-W51', label: 'Week of 14 Dec', views: 52, visits: 15 },
      ],
    });
    const html = await render(weekly);
    expect(html).toContain('Since 7 Dec');
    expect(html).not.toContain('In 30 days');
    const note = html.match(/data-totals-from[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(note).toMatch(/Page views, visits, conversions/);
  });

  it('with a daily series covering the window, keeps "in 30 days" and leaves visits out of the note', async () => {
    const html = await render(dashboardFixture({ totalsFrom: '2026-12-07' }));
    expect(html).toContain('In 30 days');
    expect(html).not.toContain('Since 7 Dec');
    const note = html.match(/data-totals-from[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(note).toContain('pages');
    expect(note).not.toMatch(/visits/);
  });

  it('shows countries by name', async () => {
    const html = await render(dashboardFixture());
    expect(html).toMatch(/data-row="IN"[\s\S]*?India/);
    const none = await render(
      dashboardFixture({
        top: { projects: [], refs: [], countries: [], continents: [], devices: [] },
      }),
    );
    expect(none).toContain('No countries yet in this range.');
  });

  it('speed band percents add up to 100', async () => {
    const html = await render(
      dashboardFixture({
        vitals: {
          lcp: { regions: [{ region: 'EU', split: [1, 1, 1] }], pages: [] },
          inp: { regions: [], pages: [] },
          cls: { regions: [], pages: [] },
        },
      }),
    );
    const speed = html.match(/<h2[^>]*>Speed<\/h2>[\s\S]*$/)?.[0] ?? '';
    expect(speed).toContain('34%');
    expect(speed.match(/>33%</g)).toHaveLength(2);
  });

  it('shows the average visit and per-page time in human units', async () => {
    const html = await render(dashboardFixture());
    expect(html).toContain('1 m 42 s');
    expect(html).toMatch(/Per page: <strong[^>]*>38 s</);
    const none = await render(
      dashboardFixture({
        totals: { views: 0, visits: 0, emails: 0, avgVisitMs: null, avgPageMs: null },
      }),
    );
    expect(none).toMatch(/Per page: <strong[^>]*>–</);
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
    expect(html).toContain('No visits yet.');
    expect(html).toContain('No countries yet in this range.');
    expect(html).toMatch(/Visits by device<\/h2>[\s\S]*?No visits yet in this range\./);
    expect(html).toContain('Not enough data yet');
    expect(html).toContain('No visits yet in this range.');
    expect(html).toContain('No scroll readings yet in this range.');
    expect(html).toContain('No missing pages or script errors in this range.');
    expect(html).toContain('Nothing stands out yet');
    expect(html).not.toContain('days before');
    expect(html).not.toMatch(/NaN|undefined/);
    expect(html).not.toContain('dropped by the daily cap');
  });

  it('renders both sides, hiding the one not asked for, with links that keep the side', async () => {
    const audience = await render(dashboardFixture());
    expect(audience).toMatch(/data-mode-panel="audience"(?![^>]*hidden)/);
    expect(audience).toMatch(/data-mode-panel="health"[^>]*hidden/);
    const container = await AstroContainer.create();
    const health = await container.renderToString(AnalyticsDashboard, {
      props: { dashboard: dashboardFixture(), range: '7d', order: 'most', view: 'health' },
    });
    expect(health).toContain('data-mode="health"');
    expect(health).toMatch(/data-mode-panel="audience"[^>]*hidden/);
    expect(health).toContain('href="?range=7d&amp;pages=least&amp;view=health#pages"');
    expect(health).toMatch(/href="\?range=7d&amp;view=health"[^>]*aria-current="true"/);
  });

  it('puts conversions beside sources and renders a saved card order with grips', async () => {
    const ids = (html: string, side: string) => {
      const panel = html.split(`data-mode-panel="${side}"`)[1]!.split('</section>')[0]!;
      return [...panel.matchAll(/data-id="([a-z-]+)"/g)].map((m) => m[1]);
    };
    const plain = await render(dashboardFixture());
    expect(ids(plain, 'audience').slice(0, 4)).toEqual([
      'traffic',
      'insight',
      'conversions',
      'sources',
    ]);
    expect(plain).toMatch(/data-id="conversions"[^>]*style="--span:6;--span-md:3"/);
    expect(plain).toMatch(/data-id="sources"[^>]*style="--span:6;--span-md:3"/);
    expect(plain).toContain('aria-label="Move Conversions: drag, or use the arrow keys"');
    expect(plain).toContain('data-default-order="traffic,insight,conversions,sources,');
    const container = await AstroContainer.create();
    const saved = await container.renderToString(AnalyticsDashboard, {
      props: {
        dashboard: dashboardFixture(),
        range: '30d',
        layout: {
          audience: ['sources', 'traffic', 'gone', 'insight', 'conversions', 'engagement'],
          health: [],
        },
      },
    });
    expect(ids(saved, 'audience').slice(0, 3)).toEqual(['sources', 'traffic', 'insight']);
    expect(ids(saved, 'health')[0]).toBe('vitals');
  });

  it('shows conversions, sources, landings, scroll depth, problems and notes', async () => {
    const html = await render(dashboardFixture());
    expect(html).toContain('16</span>'); // contact signals, before the counter takes over
    expect(html).toContain('Resume opens');
    expect(html).toContain('13% of visits');
    expect(html).toMatch(/data-channel="linkedin"[\s\S]*?LinkedIn[\s\S]*?52/);
    expect(html).toMatch(/<code[^>]*>resume<\/code>/);
    expect(html).toContain('/projects/six-layer-ecu');
    expect(html).toContain('/old-link');
    expect(html).toMatch(/<mark[^>]*>16 contact signals<\/mark>/);
    expect(html).toContain('62%'); // engaged page views
    expect(html).not.toMatch(/NaN|undefined/);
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
    expect(html).not.toContain('#pages');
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
