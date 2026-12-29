/**
 * What the lab's analytics page shows (ADR-075, spec 2026-12-18), worked out from summaries
 * alone: the raw events of the current week arrive already summarized as `current`. A figure
 * that was not recorded is null, never 0.
 */
import {
  allDays,
  dailyView,
  dayKey,
  rangeParts,
  weekLabel,
  windowStart,
  type Range,
  type SeriesPoint,
} from './dashboardRange';
import { knownPage } from '@core/content/publicPages';
import { cityFigures, type CityFigures } from './cityFigures';
import { mergeCity, type CityLoads } from './cityLoads';
import { moreFigures, type MoreFigures } from './dashboardMore';
import { weekStart } from './periods';
import { retention, type Cohort } from './retention';
import { emptySummary, mergeSummaries, type Summary } from './summary';
import { visitsByDevice, type VisitDevices } from './visitDevices';
import { visitGraphs, type VisitGraphs } from './visitSeries';
import type { Split, Vital } from './vitals';

export { RANGE_DAYS, RANGES, type Range } from './dashboardRange';

type Ranked = [key: string, count: number][];
type VitalRows = {
  regions: { region: string; split: Split }[];
  pages: { path: string; split: Split }[];
};

/** Conversions, sources, engagement, scroll and errors (ADR-079) are in MoreFigures. */
export interface Dashboard extends MoreFigures {
  totals: {
    views: number;
    visits: number;
    emails: number;
    avgVisitMs: number | null;
    avgPageMs: number | null;
  };
  /** Fraction against the window before; null unless daily totals cover both windows. */
  change: { views: number | null; visits: number | null; emails: number | null };
  /** Earliest day with daily totals (`YYYY-MM-DD`), when the range starts before it. */
  since: string | null;
  /**
   * First day (`YYYY-MM-DD`) the week-based figures (pages, countries, time, vitals…) cover,
   * when whole weeks or months reach back before the window's first day; else null.
   */
  totalsFrom: string | null;
  /** Days where the window has daily totals, else months and weeks; oldest first. */
  series: SeriesPoint[];
  /** The visits graph's own views (ADR-113); the range does not change them. */
  visitGraphs: VisitGraphs;
  /** The range's visits by kind of device (ADR-114). `top.devices` counts page views. */
  visitDevices: VisitDevices;
  /** Every listed page, plus any other real page that was viewed, most viewed first. */
  pages: { path: string; views: number; avgMs: number | null }[];
  retention: { rate: number | null; weeks: { label: string; rate: number; total: number }[] };
  top: { projects: Ranked; refs: Ranked; countries: Ranked; continents: Ranked; devices: Ranked };
  vitals: Record<Vital, VitalRows>;
  /** Speed readings with no LCP ("no reading"). */
  noLcp: number;
  heatmapPages: string[];
  /** Click cells by `path|device`, for the heat map. */
  clicks: Summary['clicks'];
  /** How the 3D city loaded, phones beside computers (ADR-120). */
  city: CityFigures;
  dropped: number;
  empty: boolean;
}

const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const avg = (ms: number, n: number): number | null => (n > 0 ? Math.round(ms / n) : null);
const readings = (s: Split): number => s[0] + s[1] + s[2];

const rank = (counts: Record<string, number>, max = 10): Ranked =>
  Object.entries(counts)
    .sort(([a, x], [b, y]) => y - x || byName(a, b))
    .slice(0, max);

function vitalRows(v: Summary['vitals'][Vital], known: ReadonlySet<string>): VitalRows {
  return {
    regions: Object.entries(v.regions)
      .filter(([, s]) => readings(s) > 0)
      .sort(([a], [b]) => byName(a, b))
      .map(([region, split]) => ({ region, split })),
    pages: Object.entries(v.pages)
      .filter(([path, s]) => readings(s) > 0 && knownPage(path, known) !== null)
      .sort(([a, x], [b, y]) => readings(y) - readings(x) || byName(a, b))
      .map(([path, split]) => ({ path, split })),
  };
}

/**
 * Listed pages always show; another stored path shows only when it is a real page (ADR-121), so
 * a 404 or a dev-only page already in the database never reaches the list or the heat map.
 * `/about/` is counted as `/about`.
 */
function pageRows(s: Summary, listed: string[], known: ReadonlySet<string>): Dashboard['pages'] {
  const rows = new Map(listed.map((path) => [path, { views: 0, ms: 0, leaves: 0 }]));
  const row = (path: string) => {
    const page = knownPage(path, known);
    if (page === null) return null;
    if (!rows.has(page)) rows.set(page, { views: 0, ms: 0, leaves: 0 });
    return rows.get(page)!;
  };
  for (const [path, views] of Object.entries(s.pages)) {
    const r = row(path);
    if (r) r.views += views;
  }
  for (const [path, [ms, leaves]] of Object.entries(s.pageTime)) {
    const r = row(path);
    if (r) [r.ms, r.leaves] = [r.ms + ms, r.leaves + leaves];
  }
  return [...rows]
    .map(([path, r]) => ({ path, views: r.views, avgMs: avg(r.ms, r.leaves) }))
    .sort((a, b) => b.views - a.views || byName(a.path, b.path));
}

export function buildDashboard(input: {
  now: number;
  range: Range;
  current: Summary;
  weeks: { weekStart: number; summary: Summary }[];
  months: { monthKey: string; summary: Summary }[];
  cohorts: Cohort[];
  lastClosedWeek: number | null;
  /** Pages listed even with no views. */
  pages: string[];
  /** Every real page (ADR-121); defaults to `pages`. Nothing else is shown. */
  known?: readonly string[];
}): Dashboard {
  const known = new Set([...input.pages, ...(input.known ?? [])]);
  const parts = rangeParts(input);
  const s = parts.reduce((acc, p) => mergeSummaries(acc, p.summary), emptySummary());
  const empty = s.views === 0 && s.emails === 0;
  const days = allDays([
    input.current,
    ...input.weeks.map((w) => w.summary),
    ...input.months.map((m) => m.summary),
  ]);
  const daily = dailyView(days, input.now, input.range, parts);
  const kept = retention(input.cohorts, {
    fromMs: weekStart(windowStart(input.now, input.range)),
    lastClosedWeek: input.lastClosedWeek,
    currentWeek: weekStart(input.now),
  });

  // Once days cover the window, the figures count its exact days, so a figure equals the sum
  // of its daily series. Not under "all": even with 364 covered days its totals include the
  // older months, by design ("all" means everything), so they can exceed the series' sum.
  const counts = (input.range === 'all' ? null : daily.dayTotals) ?? s;
  const firstPart = dayKey(Math.min(...parts.map((p) => p.start)));

  return {
    totals: {
      views: counts.views,
      visits: counts.visits,
      emails: counts.emails,
      // Time is only stored per week, so it is averaged over the same weeks' visits.
      avgVisitMs: avg(s.timeMs, s.visits),
      avgPageMs: avg(s.timeMs, s.leaves),
    },
    change: daily.change,
    since: daily.since,
    totalsFrom: firstPart < daily.firstKey ? firstPart : null,
    series: empty ? [] : daily.series,
    visitGraphs: visitGraphs(days, input.now),
    visitDevices: visitsByDevice({
      byDay: s.visitDevices,
      days,
      first: input.range === 'all' ? null : daily.firstKey,
      visits: counts === s ? s.visits : null,
    }),
    pages: pageRows(s, input.pages, known),
    retention: {
      rate: kept.rate,
      weeks: kept.weeks.map((w) => ({
        label: weekLabel(w.weekStart),
        rate: w.rate,
        total: w.total,
      })),
    },
    top: {
      projects: rank(s.projects),
      refs: rank(s.refs),
      countries: rank(s.countries),
      continents: rank(s.continents),
      devices: rank(s.devices),
    },
    vitals: {
      lcp: vitalRows(s.vitals.lcp, known),
      inp: vitalRows(s.vitals.inp, known),
      cls: vitalRows(s.vitals.cls, known),
    },
    noLcp: s.noLcp,
    heatmapPages: [...new Set(Object.keys(s.clicks).map((k) => k.split('|')[0]!))]
      .filter((path) => known.has(path))
      .sort(),
    clicks: s.clicks,
    // Its first day comes from everything stored: when counting began does not depend on the range.
    city: cityFigures(
      s.city,
      [...input.months, ...input.weeks].reduce<CityLoads>(
        (acc, p) => mergeCity(acc, p.summary.city),
        input.current.city,
      ),
    ),
    dropped: s.dropped,
    empty,
    // Week-based, like the figures above, so a conversion rate never mixes day and week counts.
    ...moreFigures(s, s.emails),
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
