/**
 * What the lab's analytics page shows (ADR-075), worked out from summaries alone: the raw
 * events of the current week arrive already summarized as `current`.
 */
import { isPublicPath } from './events';
import { weekKey } from './periods';
import { emptySummary, mergeSummaries, SPEED_BUCKETS_MS, type Summary } from './summary';

export type Range = '7d' | '30d' | 'all';
export const RANGES: readonly Range[] = ['7d', '30d', 'all'];

type Ranked = [key: string, count: number][];

export interface Dashboard {
  totals: {
    views: number;
    visits: number;
    returningVisits: number;
    avgTimeMs: number;
    emails: number;
  };
  top: {
    pages: Ranked;
    projects: Ranked;
    refs: Ranked;
    countries: Ranked;
    continents: Ranked;
    devices: Ranked;
  };
  speed: { continent: string; medianBucketLabel: string; slowShare: number }[];
  series: { label: string; views: number }[];
  heatmapPages: string[];
  /** Click cells by `path|device`, for the heat map. */
  clicks: Summary['clicks'];
  dropped: number;
  empty: boolean;
}

/** One label per speed bucket: `≤ 0.2 s` … `> 4 s`. */
export const SPEED_LABELS = [
  ...SPEED_BUCKETS_MS.map((ms) => `≤ ${ms / 1000} s`),
  `> ${SPEED_BUCKETS_MS.at(-1)! / 1000} s`,
];
/** Buckets above this are "slow" (Google's LCP threshold). */
const SLOW_FROM = SPEED_BUCKETS_MS.indexOf(2500) + 1;

const rank = (counts: Record<string, number>, max = 10): Ranked =>
  Object.entries(counts)
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, max);

function speedRow(continent: string, buckets: number[]) {
  const total = buckets.reduce((a, b) => a + b, 0);
  let seen = 0;
  const median = buckets.findIndex((n) => (seen += n) >= total / 2);
  const slow = buckets.slice(SLOW_FROM).reduce((a, b) => a + b, 0);
  return { continent, medianBucketLabel: SPEED_LABELS[median]!, slowShare: slow / total };
}

export function buildDashboard(input: {
  now: number;
  range: Range;
  current: Summary;
  weeks: { weekStart: number; summary: Summary }[];
  months: { monthKey: string; summary: Summary }[];
}): Dashboard {
  const weeks = [...input.weeks].sort((a, b) => a.weekStart - b.weekStart);
  const keep = input.range === '7d' ? 1 : input.range === '30d' ? 4 : weeks.length;
  const parts = [
    ...(input.range === 'all'
      ? [...input.months]
          .sort((a, b) => (a.monthKey < b.monthKey ? -1 : 1))
          .map((m) => ({ label: m.monthKey, summary: m.summary }))
      : []),
    ...weeks
      .slice(weeks.length - keep)
      .map((w) => ({ label: weekKey(w.weekStart), summary: w.summary })),
    { label: 'This week', summary: input.current },
  ];
  const s = parts.reduce((acc, p) => mergeSummaries(acc, p.summary), emptySummary());

  return {
    totals: {
      views: s.views,
      visits: s.visits,
      returningVisits: s.returningVisits,
      avgTimeMs: s.leaves > 0 ? Math.round(s.timeMs / s.leaves) : 0,
      emails: s.emails,
    },
    top: {
      pages: rank(s.pages),
      projects: rank(s.projects),
      refs: rank(s.refs),
      countries: rank(s.countries),
      continents: rank(s.continents),
      devices: rank(s.devices),
    },
    speed: Object.keys(s.speed)
      .sort()
      .filter((k) => s.speed[k]!.some((n) => n > 0))
      .map((k) => speedRow(k, s.speed[k]!)),
    series:
      s.views + s.emails === 0
        ? []
        : parts.map((p) => ({ label: p.label, views: p.summary.views })),
    heatmapPages: [...new Set(Object.keys(s.clicks).map((k) => k.split('|')[0]!))]
      .filter(isPublicPath)
      .sort(),
    clicks: s.clicks,
    dropped: s.dropped,
    empty: s.views === 0 && s.emails === 0,
  };
}

export function heatmapCells(
  summary: Summary,
  path: string,
  device: string,
): { c: number; r: number; n: number }[] {
  return Object.entries(summary.clicks[`${path}|${device}`] ?? {}).map(([cell, n]) => {
    const [c, r] = cell.split(',').map(Number);
    return { c: c!, r: r!, n };
  });
}
