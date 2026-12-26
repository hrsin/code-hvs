/**
 * Range windows for the lab's analytics (spec 2026-12-18, builder check 1): which stored
 * summaries a range takes, its chart points, and the comparison with the window before.
 * Days are UTC. A range of N days is the N calendar days ending today.
 */
import { monthEnd, monthStartOfKey, weekKey, weekStart } from './periods';
import type { Summary } from './summary';

export type Range = '7d' | '30d' | '90d' | 'all';
export const RANGES: readonly Range[] = ['7d', '30d', '90d', 'all'];
/** "All" is 52 weeks for retention (visitors unseen for a year are pruned). */
export const RANGE_DAYS: Record<Range, number> = { '7d': 7, '30d': 30, '90d': 90, all: 364 };

const DAY = 86_400_000;
const WEEK = 7 * DAY;
export type Day = Summary['days'][string];
/** `start`: the first moment the summary covers (month or week start). */
export type Part = { key: string; label: string; start: number; summary: Summary };
export type SeriesPoint = { key: string; label: string; views: number; visits: number };
type Change = { views: number | null; visits: number | null; emails: number | null };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayKey = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const dayMs = (key: string): number => Date.parse(`${key}T00:00:00Z`);

/** `Thu 4 Dec` (en-GB, UTC). Built by hand so the label never depends on the ICU build. */
export function dayLabel(key: string): string {
  const d = new Date(dayMs(key));
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
/** `Week of 1 Dec`. */
export function weekLabel(weekStartMs: number): string {
  const d = new Date(weekStartMs);
  return `Week of ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
/** `Dec 2026`. */
export const monthLabel = (key: string): string => {
  const d = new Date(monthStartOfKey(key));
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

export const windowStart = (now: number, range: Range): number => now - RANGE_DAYS[range] * DAY;

/**
 * The summaries a range takes, oldest first: months whose last day is on or after the window
 * start (every month for "all"), weeks that reach into the window (every week for "all"),
 * and the current week always.
 */
export function rangeParts(input: {
  now: number;
  range: Range;
  current: Summary;
  weeks: { weekStart: number; summary: Summary }[];
  months: { monthKey: string; summary: Summary }[];
}): Part[] {
  const all = input.range === 'all';
  const start = windowStart(input.now, input.range);
  const firstDay = dayMs(dayKey(start));
  const months = input.months
    .filter((m) => all || monthEnd(monthStartOfKey(m.monthKey)) - DAY >= firstDay)
    .sort((a, b) => (a.monthKey < b.monthKey ? -1 : a.monthKey > b.monthKey ? 1 : 0))
    .map((m) => ({
      key: m.monthKey,
      label: monthLabel(m.monthKey),
      start: monthStartOfKey(m.monthKey),
      summary: m.summary,
    }));
  const weeks = input.weeks
    .filter((w) => all || w.weekStart + WEEK > start)
    .sort((a, b) => a.weekStart - b.weekStart)
    .map((w) => ({
      key: weekKey(w.weekStart),
      label: weekLabel(w.weekStart),
      start: w.weekStart,
      summary: w.summary,
    }));
  const thisWeek = weekStart(input.now);
  return [
    ...months,
    ...weeks,
    { key: weekKey(thisWeek), label: weekLabel(thisWeek), start: thisWeek, summary: input.current },
  ];
}

/** Every stored day, from every summary given (the comparison reaches before the range). */
export function allDays(summaries: Summary[]): Record<string, Day> {
  const out: Record<string, Day> = {};
  for (const s of summaries)
    for (const [k, d] of Object.entries(s.days)) {
      const row = (out[k] ??= { views: 0, visits: 0, emails: 0 });
      row.views += d.views;
      row.visits += d.visits;
      row.emails += d.emails;
    }
  return out;
}

/** The `n` day keys ending `back` days before today's, oldest first. */
function dayKeys(now: number, n: number, back = 0): string[] {
  const today = dayMs(dayKey(now));
  return Array.from({ length: n }, (_, i) => dayKey(today - (back + n - 1 - i) * DAY));
}

function total(days: Record<string, Day>, keys: string[]): Day {
  const t = { views: 0, visits: 0, emails: 0 };
  for (const k of keys) {
    t.views += days[k]?.views ?? 0;
    t.visits += days[k]?.visits ?? 0;
    t.emails += days[k]?.emails ?? 0;
  }
  return t;
}

const NO_CHANGE: Change = { views: null, visits: null, emails: null };

/**
 * Chart points, the "from <date>" note, the comparison and the window's daily totals. Daily
 * data counts as covering a window when the earliest stored day is on or before the window's
 * first day. The series is all days or all weeks, never mixed (ADR-078, dashboard shape).
 */
export function dailyView(
  days: Record<string, Day>,
  now: number,
  range: Range,
  parts: Part[],
): {
  since: string | null;
  series: SeriesPoint[];
  change: Change;
  /** Views, visits and emails over the window's days; null unless days cover the window. */
  dayTotals: Day | null;
  /** The window's first day (`YYYY-MM-DD`). */
  firstKey: string;
} {
  const n = RANGE_DAYS[range];
  const first = Object.keys(days).sort()[0] ?? null;
  const cur = dayKeys(now, n);
  const prev = dayKeys(now, n, n);
  const covers = (keys: string[]) => first !== null && first <= keys[0]!;

  const series = covers(cur)
    ? cur.map((k) => ({
        key: k,
        label: dayLabel(k),
        views: days[k]?.views ?? 0,
        visits: days[k]?.visits ?? 0,
      }))
    : parts.map((p) => ({
        key: p.key,
        label: p.label,
        views: p.summary.views,
        visits: p.summary.visits,
      }));

  let change = NO_CHANGE;
  // Today is a partial day, set against a full day N days back: early in the day the
  // comparison leans low. Accepted, as the window is N whole days counting today.
  if (covers(prev)) {
    const a = total(days, cur);
    const b = total(days, prev);
    const frac = (x: number, y: number) => (y === 0 ? null : (x - y) / y);
    change = {
      views: frac(a.views, b.views),
      visits: frac(a.visits, b.visits),
      emails: frac(a.emails, b.emails),
    };
  }
  return {
    since: first !== null && first > cur[0]! ? first : null,
    series,
    change,
    dayTotals: covers(cur) ? total(days, cur) : null,
    firstKey: cur[0]!,
  };
}
