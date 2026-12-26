/**
 * The lab's analytics as CSV (ADR-080): one long table, `section,item,metric,value`, so it opens
 * in any spreadsheet and filters by section. The same figures as the page for the same range.
 * A figure that was not recorded is an empty cell, never 0. Cells that a spreadsheet would read
 * as a formula are prefixed with `'`.
 */
import { channelName } from './channels';
import { cityRows } from './cityFigures';
import type { Dashboard, Range } from './dashboard';
import { VISIT_DEVICES } from './visitDevices';
import type { VisitView } from './visitSeries';
import type { Split } from './vitals';

export type Row = [section: string, item: string, metric: string, value: string | number | null];

/** The visits graph's three views; an item is the period's first day. */
const GRAPHS: [VisitView, string][] = [
  ['7d', 'visits_7_days'],
  ['5w', 'visits_5_weeks'],
  ['6m', 'visits_6_months'],
];
const HEADER: Row = ['section', 'item', 'metric', 'value'];

/** One cell, quoted when it needs to be, and never a formula. */
export function csvCell(v: string | number | null): string {
  if (v === null || (typeof v === 'number' && !Number.isFinite(v))) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Row[]): string {
  return [HEADER, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const round = (n: number | null, places = 4): number | null =>
  n === null ? null : Math.round(n * 10 ** places) / 10 ** places;

function split(section: string, item: string, s: Split): Row[] {
  return [
    [section, item, 'good', s[0]],
    [section, item, 'needs_work', s[1]],
    [section, item, 'poor', s[2]],
  ];
}

export function dashboardRows(d: Dashboard, meta: { range: Range; generatedAt: string }): Row[] {
  const rows: Row[] = [
    ['meta', 'export', 'range', meta.range],
    ['meta', 'export', 'generated_at', meta.generatedAt],
    ['meta', 'export', 'week_based_from', d.totalsFrom],
    ['meta', 'export', 'visits_by_device_from', d.visitDevices.since],
    ['summary', 'all', 'page_views', d.totals.views],
    ['summary', 'all', 'visits', d.totals.visits],
    ['summary', 'all', 'avg_visit_ms', d.totals.avgVisitMs],
    ['summary', 'all', 'avg_page_ms', d.totals.avgPageMs],
    ['summary', 'all', 'page_views_change', round(d.change.views)],
    ['summary', 'all', 'visits_change', round(d.change.visits)],
    ['summary', 'all', 'come_back_rate', round(d.retention.rate)],
    ['summary', 'all', 'engaged_rate', round(d.engagement.rate)],
    ['summary', 'all', 'pages_per_visit', round(d.engagement.pagesPerVisit, 2)],
    ['summary', 'all', 'contact_signals', d.conversions.contacts],
    ['summary', 'all', 'contact_rate', round(d.conversions.rate)],
    ['summary', 'all', 'dropped_events', d.dropped],
  ];
  for (const p of d.series) {
    rows.push(['series', p.key, 'page_views', p.views], ['series', p.key, 'visits', p.visits]);
  }
  for (const [view, section] of GRAPHS)
    for (const p of d.visitGraphs[view].points)
      rows.push([section, p.key, p.partial ? 'visits_so_far' : 'visits', p.visits]);
  for (const k of VISIT_DEVICES)
    rows.push(['visits_by_device', k, 'visits', d.visitDevices.counts[k]]);
  const c = d.conversions;
  for (const k of [
    'messages',
    'resume',
    'email',
    'linkedin',
    'github',
    'demo',
    'repo',
    'out',
  ] as const)
    rows.push(['conversions', k, 'count', c[k]]);
  for (const [k, n] of d.sources.channels) rows.push(['channels', channelName(k), 'visits', n]);
  for (const [k, n] of d.sources.campaigns) rows.push(['campaigns', k, 'visits', n]);
  for (const [k, n] of d.landings) rows.push(['landing_pages', k, 'visits', n]);
  for (const p of d.pages) {
    rows.push(['pages', p.path, 'page_views', p.views], ['pages', p.path, 'avg_ms', p.avgMs]);
  }
  const ranked: [string, [string, number][]][] = [
    ['projects', d.top.projects],
    ['countries', d.top.countries],
    ['continents', d.top.continents],
    ['devices', d.top.devices],
    ['referrers', d.top.refs],
  ];
  for (const [section, list] of ranked)
    for (const [k, n] of list) rows.push([section, k, 'page_views', n]);
  for (const s of d.scroll) {
    rows.push(['scroll_depth', s.path, 'readings', s.readings]);
    ['past_25', 'past_50', 'past_75', 'past_90'].forEach((m, i) =>
      rows.push(['scroll_depth', s.path, m, round(s.reached[i] ?? null)]),
    );
  }
  for (const [p, n] of d.errors.notFound) rows.push(['errors', p, 'missing_page', n]);
  for (const [p, n] of d.errors.js) rows.push(['errors', p, 'script_error', n]);
  for (const v of ['lcp', 'inp', 'cls'] as const) {
    for (const r of d.vitals[v].regions)
      rows.push(...split(`vitals_${v}_region`, r.region, r.split));
    for (const r of d.vitals[v].pages) rows.push(...split(`vitals_${v}_page`, r.path, r.split));
  }
  rows.push(...cityRows(d.city));
  for (const w of d.retention.weeks) {
    rows.push(
      ['come_back', w.label, 'rate', round(w.rate)],
      ['come_back', w.label, 'visitors', w.total],
    );
  }
  return rows;
}
