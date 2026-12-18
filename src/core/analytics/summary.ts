/**
 * Weekly and monthly summaries (ADR-075): counts only, and every figure adds up across periods,
 * so months are the sum of their weeks. No visitor or view ID survives into a summary.
 */
import { projectSlug, type StoredEvent } from './events';

/** Upper bounds (ms) of the speed buckets; a sixth bucket holds everything slower. */
export const SPEED_BUCKETS_MS = [200, 500, 1000, 2500, 4000] as const;
export const GRID = { cols: 20, rows: 50 } as const;

type Counts = Record<string, number>;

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
  };
}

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
  extras: { emails: number; dropped: number; returningVisitors: Set<string> },
): Summary {
  const s = emptySummary();
  s.emails = extras.emails;
  s.dropped = extras.dropped;
  const views = new Map<string, { path: string; device: string }>();
  for (const e of events) if (e.t === 'view') views.set(e.view, { path: e.path, device: e.device });

  for (const e of events) {
    switch (e.t) {
      case 'view':
        s.views += 1;
        if (e.first) {
          s.visits += 1;
          if (e.visitor && extras.returningVisitors.has(e.visitor)) s.returningVisits += 1;
        }
        bump(s.pages, e.path);
        bump(s.projects, projectSlug(e.path));
        bump(s.countries, e.country);
        bump(s.continents, e.continent);
        bump(s.devices, e.device);
        bump(s.refs, e.refHost);
        break;
      case 'leave':
        s.timeMs += e.ms;
        s.leaves += 1;
        break;
      case 'click': {
        const v = views.get(e.view);
        if (!v) break; // its page view fell in an earlier week
        bump((s.clicks[`${v.path}|${v.device}`] ??= {}), gridCell(e.x, e.y));
        break;
      }
      case 'speed': {
        const row = (s.speed[e.continent ?? '??'] ??= [0, 0, 0, 0, 0, 0]);
        row[speedBucket(e.lcp ?? e.ttfb)]! += 1;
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
  };
}
