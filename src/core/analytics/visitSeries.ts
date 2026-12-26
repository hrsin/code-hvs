/**
 * The visits graph's three views (ADR-113): 7 days, 5 ISO weeks and 6 calendar months, each ending
 * with the one that holds `now`, added up from the stored daily totals. UTC, like every period here.
 * A period that ended before the first recorded day is null, never 0. The current one is `partial`:
 * it is still being counted.
 */
import { dayKey, dayLabel, monthLabel, weekLabel, type Day } from './dashboardRange';
import { monthKey, monthStart, weekStart } from './periods';

export const VISIT_VIEWS = ['7d', '5w', '6m'] as const;
export type VisitView = (typeof VISIT_VIEWS)[number];

export interface VisitPoint {
  /** The period's first day (`YYYY-MM-DD`). */
  key: string;
  label: string;
  /** For under the graph: `Sat`, `21 Dec`, `Dec`. */
  short: string;
  visits: number | null;
  partial: boolean;
}
export interface VisitSeries {
  points: VisitPoint[];
  /** Null when nothing in the view was recorded. */
  total: number | null;
  /** The first recorded day, when the view starts before it; else null. */
  since: string | null;
}

const DAY = 86_400_000;

/** `Thu 4 Dec` → `Thu`; `Week of 1 Dec` → `1 Dec`; `Dec 2026` → `Dec`. */
const SHORT: Record<VisitView, (label: string) => string> = {
  '7d': (l) => l.split(' ')[0]!,
  '5w': (l) => l.replace('Week of ', ''),
  '6m': (l) => l.split(' ')[0]!,
};

/** Start of each period, oldest first, and the start of the one after the last. */
function edges(view: VisitView, now: number): number[] {
  if (view === '6m') {
    const d = new Date(monthStart(now));
    return Array.from({ length: 7 }, (_, i) =>
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 5 + i, 1),
    );
  }
  const [n, step, last] =
    view === '7d' ? [7, DAY, Date.parse(dayKey(now))] : [5, 7 * DAY, weekStart(now)];
  return Array.from({ length: n + 1 }, (_, i) => last - (n - 1 - i) * step);
}

function labelOf(view: VisitView, start: number): string {
  if (view === '7d') return dayLabel(dayKey(start));
  return view === '5w' ? weekLabel(start) : monthLabel(monthKey(start));
}

export function visitSeries(days: Record<string, Day>, now: number, view: VisitView): VisitSeries {
  const first = Object.keys(days).sort()[0] ?? null;
  const at = edges(view, now);
  const points = at.slice(0, -1).map((start, i): VisitPoint => {
    const from = dayKey(start);
    const to = dayKey(at[i + 1]!);
    const label = labelOf(view, start);
    const recorded = first !== null && first < to;
    const visits = Object.entries(days).reduce(
      (n, [k, d]) => (k >= from && k < to ? n + d.visits : n),
      0,
    );
    return {
      key: from,
      label,
      short: SHORT[view](label),
      visits: recorded ? visits : null,
      partial: i === at.length - 2,
    };
  });
  const known = points.filter((p) => p.visits !== null);
  return {
    points,
    total: known.length > 0 ? known.reduce((n, p) => n + p.visits!, 0) : null,
    since: first !== null && known.length > 0 && first > points[0]!.key ? first : null,
  };
}

export type VisitGraphs = Record<VisitView, VisitSeries>;

export const visitGraphs = (days: Record<string, Day>, now: number): VisitGraphs => ({
  '7d': visitSeries(days, now, '7d'),
  '5w': visitSeries(days, now, '5w'),
  '6m': visitSeries(days, now, '6m'),
});
