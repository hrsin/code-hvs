/**
 * Summary periods (ADR-075): ISO weeks in UTC, starting Monday 00:00. A week belongs to the month
 * of its Thursday, the ISO rule, so every week has exactly one month.
 */
const DAY = 86_400_000;
const WEEK = 7 * DAY;

export function weekStart(ms: number): number {
  const d = new Date(ms);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return midnight - sinceMonday * DAY;
}

export function weekEnd(ms: number): number {
  return weekStart(ms) + WEEK;
}

function thursday(ms: number): Date {
  return new Date(weekStart(ms) + 3 * DAY);
}

export function weekKey(ms: number): string {
  const th = thursday(ms);
  const year = th.getUTCFullYear();
  const firstThursday = thursday(Date.UTC(year, 0, 4));
  const week = Math.round((th.getTime() - firstThursday.getTime()) / WEEK) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function monthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** The month (as `YYYY-MM`) a week belongs to: the month of its Thursday. */
export function weekMonth(weekStartMs: number): string {
  return monthKey(thursday(weekStartMs).getTime());
}

export function monthStart(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

export function monthEnd(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/** Start of the month named `YYYY-MM`. */
export function monthStartOfKey(key: string): number {
  const [y, m] = key.split('-').map(Number);
  return Date.UTC(y!, m! - 1, 1);
}
