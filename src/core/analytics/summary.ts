/**
 * Weekly and monthly summaries (ADR-075): counts only, and every figure adds up across periods,
 * so months are the sum of their weeks. No visitor or view ID survives into a summary.
 */
import { projectSlug, type StoredEvent } from './events';
import { addSplit, vitalBucket, type Split, type Vital } from './vitals';

/** Upper bounds (ms) of the speed buckets; a sixth bucket holds everything slower. */
export const SPEED_BUCKETS_MS = [200, 500, 1000, 2500, 4000] as const;
export const GRID = { cols: 20, rows: 50 } as const;

type Counts = Record<string, number>;
type VitalSplits = { regions: Record<string, Split>; pages: Record<string, Split> };

export interface Summary {
  views: number;
  visits: number;
  returningVisits: number;
  timeMs: number;
  leaves: number;
  pages: Counts;
  projects: Counts;
  countries: Counts;
  continents: Counts;
  devices: Counts;
  refs: Counts;
  emails: number;
  /** Continent (or `??`) → 6 bucket counts. */
  speed: Record<string, number[]>;
  /** `path|device` → `"col,row"` → clicks. */
  clicks: Record<string, Counts>;
  dropped: number;
  /** UTC day (`YYYY-MM-DD`) → counts. Absent in summaries saved before v2. */
  days: Record<string, { views: number; visits: number; emails: number }>;
  /** Path → [total leave ms, leaves]. */
  pageTime: Record<string, [ms: number, leaves: number]>;
  /** Per vital: [good, needs work, poor] by continent (or `??`) and by page. */
  vitals: Record<Vital, VitalSplits>;
  /** Speed events that carried no `lcp`. */
  noLcp: number;
}

export function emptySummary(): Summary {
  return {
    views: 0,
    visits: 0,
    returningVisits: 0,
    timeMs: 0,
    leaves: 0,
    pages: {},
    projects: {},
    countries: {},
    continents: {},
    devices: {},
    refs: {},
    emails: 0,
    speed: {},
    clicks: {},
    dropped: 0,
    days: {},
    pageTime: {},
    vitals: {
      lcp: { regions: {}, pages: {} },
      inp: { regions: {}, pages: {} },
      cls: { regions: {}, pages: {} },
    },
    noLcp: 0,
  };
}

const dayKey = (at: number): string => new Date(at).toISOString().slice(0, 10);

export function speedBucket(ms: number): number {
  const i = SPEED_BUCKETS_MS.findIndex((limit) => ms <= limit);
  return i === -1 ? SPEED_BUCKETS_MS.length : i;
}

export function gridCell(x: number, y: number): string {
  const c = Math.min(GRID.cols - 1, Math.floor(x * GRID.cols));
  const r = Math.min(GRID.rows - 1, Math.floor(y * GRID.rows));
  return `${c},${r}`;
}

function bump(counts: Counts, key: string | null | undefined, n = 1): void {
  if (!key) return;
  counts[key] = (counts[key] ?? 0) + n;
}

export function summarize(
  events: StoredEvent[],
  extras: {
    emails: number;
    emailDays: Record<string, number>;
    dropped: number;
    returningVisitors: Set<string>;
  },
): Summary {
  const s = emptySummary();
  s.emails = extras.emails;
  s.dropped = extras.dropped;
  for (const [day, n] of Object.entries(extras.emailDays)) {
    const d = (s.days[day] ??= { views: 0, visits: 0, emails: 0 });
    d.emails += n;
  }
  const views = new Map<string, { path: string; device: string; continent: string | null }>();
  for (const e of events) {
    if (e.t === 'view')
      views.set(e.view, { path: e.path, device: e.device, continent: e.continent });
  }
  /** One vital sample, by region and (when its view is known) page. */
  const sample = (v: Vital, value: number, region: string | null, path: string | undefined) => {
    const bucket = vitalBucket(v, value);
    const add = (map: Record<string, Split>, key: string) => {
      const split: Split = [0, 0, 0];
      split[bucket] = 1;
      map[key] = addSplit(map[key], split);
    };
    add(s.vitals[v].regions, region ?? '??');
    if (path) add(s.vitals[v].pages, path);
  };

  for (const e of events) {
    switch (e.t) {
      case 'view': {
        s.views += 1;
        const day = (s.days[dayKey(e.at)] ??= { views: 0, visits: 0, emails: 0 });
        day.views += 1;
        if (e.first) {
          s.visits += 1;
          day.visits += 1;
          if (e.visitor && extras.returningVisitors.has(e.visitor)) s.returningVisits += 1;
        }
        bump(s.pages, e.path);
        bump(s.projects, projectSlug(e.path));
        bump(s.countries, e.country);
        bump(s.continents, e.continent);
        bump(s.devices, e.device);
        bump(s.refs, e.refHost);
        break;
      }
      case 'leave': {
        s.timeMs += e.ms;
        s.leaves += 1;
        const v = views.get(e.view);
        if (v) {
          const row = (s.pageTime[v.path] ??= [0, 0]);
          row[0] += e.ms;
          row[1] += 1;
        }
        // reason: inp and cls join the leave schema in task 2; old events lack them.
        const { inp, cls } = e as { inp?: number; cls?: number };
        const region = v?.continent ?? e.continent;
        if (inp !== undefined) sample('inp', inp, region, v?.path);
        if (cls !== undefined) sample('cls', cls, region, v?.path);
        break;
      }
      case 'click': {
        const v = views.get(e.view);
        if (!v) break; // its page view fell in an earlier week
        bump((s.clicks[`${v.path}|${v.device}`] ??= {}), gridCell(e.x, e.y));
        break;
      }
      case 'speed': {
        const row = (s.speed[e.continent ?? '??'] ??= [0, 0, 0, 0, 0, 0]);
        row[speedBucket(e.lcp ?? e.ttfb)]! += 1;
        if (e.lcp === undefined) s.noLcp += 1;
        else sample('lcp', e.lcp, e.continent, views.get(e.view)?.path);
        break;
      }
    }
  }
  return s;
}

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
