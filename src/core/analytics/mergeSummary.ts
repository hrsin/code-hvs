/** Adds two summaries; every figure sums, so a month is the sum of its weeks (ADR-075). */
import type { Summary, VitalSplits } from './summary';
import { addSplit, type Split } from './vitals';

type Counts = Record<string, number>;

function addCounts(a: Counts, b: Counts): Counts {
  const out = { ...a };
  for (const [k, n] of Object.entries(b)) out[k] = (out[k] ?? 0) + n;
  return out;
}

function mergeDays(a: Summary['days'], b: Summary['days']): Summary['days'] {
  const out: Summary['days'] = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k];
    const y = b[k];
    out[k] = {
      views: (x?.views ?? 0) + (y?.views ?? 0),
      visits: (x?.visits ?? 0) + (y?.visits ?? 0),
      emails: (x?.emails ?? 0) + (y?.emails ?? 0),
    };
  }
  return out;
}

function mergePageTime(a: Summary['pageTime'], b: Summary['pageTime']): Summary['pageTime'] {
  const out: Summary['pageTime'] = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    out[k] = [(a[k]?.[0] ?? 0) + (b[k]?.[0] ?? 0), (a[k]?.[1] ?? 0) + (b[k]?.[1] ?? 0)];
  }
  return out;
}

function mergeSplits(a: Record<string, Split>, b: Record<string, Split>): Record<string, Split> {
  const out: Record<string, Split> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = addSplit(a[k], b[k]);
  return out;
}

function mergeVital(a: VitalSplits, b: VitalSplits): VitalSplits {
  return { regions: mergeSplits(a.regions, b.regions), pages: mergeSplits(a.pages, b.pages) };
}

export function mergeSummaries(a: Summary, b: Summary): Summary {
  const speed: Record<string, number[]> = {};
  for (const k of new Set([...Object.keys(a.speed), ...Object.keys(b.speed)])) {
    const x = a.speed[k] ?? [0, 0, 0, 0, 0, 0];
    const y = b.speed[k] ?? [0, 0, 0, 0, 0, 0];
    speed[k] = x.map((n, i) => n + (y[i] ?? 0));
  }
  const clicks: Record<string, Counts> = {};
  for (const k of new Set([...Object.keys(a.clicks), ...Object.keys(b.clicks)])) {
    clicks[k] = addCounts(a.clicks[k] ?? {}, b.clicks[k] ?? {});
  }
  return {
    views: a.views + b.views,
    visits: a.visits + b.visits,
    returningVisits: a.returningVisits + b.returningVisits,
    timeMs: a.timeMs + b.timeMs,
    leaves: a.leaves + b.leaves,
    pages: addCounts(a.pages, b.pages),
    projects: addCounts(a.projects, b.projects),
    countries: addCounts(a.countries, b.countries),
    continents: addCounts(a.continents, b.continents),
    devices: addCounts(a.devices, b.devices),
    refs: addCounts(a.refs, b.refs),
    emails: a.emails + b.emails,
    speed,
    clicks,
    dropped: a.dropped + b.dropped,
    days: mergeDays(a.days, b.days),
    pageTime: mergePageTime(a.pageTime, b.pageTime),
    vitals: {
      lcp: mergeVital(a.vitals.lcp, b.vitals.lcp),
      inp: mergeVital(a.vitals.inp, b.vitals.inp),
      cls: mergeVital(a.vitals.cls, b.vitals.cls),
    },
    noLcp: a.noLcp + b.noLcp,
  };
}
