/** The lab's "last days" list (ADR-077): newest first, each day's total and whether any was recorded. */
import type { Entry } from './types';

export interface RecentDay {
  day: string;
  total: number;
  recorded: boolean;
}

export const RECENT_DAYS = 14;

export function recentDays(entries: Entry[], today: string, n = RECENT_DAYS): RecentDay[] {
  const totals = new Map<string, number>();
  for (const e of entries) totals.set(e.day, (totals.get(e.day) ?? 0) + e.hours);
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const day = new Date(end - i * 864e5).toISOString().slice(0, 10);
    return { day, total: totals.get(day) ?? 0, recorded: totals.has(day) };
  });
}

/** The first day of the list, for asking the store. */
export const recentFrom = (today: string, n = RECENT_DAYS): string =>
  new Date(Date.parse(`${today}T00:00:00Z`) - (n - 1) * 864e5).toISOString().slice(0, 10);
