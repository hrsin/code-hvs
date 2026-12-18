/**
 * The summary job (ADR-075), run daily and on opening the lab page. Closes every finished ISO
 * week (summary written and raw events deleted together), then every finished month (its weeks
 * merged and deleted together). Safe to run twice or at once: a closed period is never redone.
 */
import { monthEnd, monthStartOfKey, weekEnd, weekKey, weekMonth, weekStart } from './periods';
import type { Store } from './store';
import { summarize } from './summary';

const WEEK = 7 * 86_400_000;
/**
 * A week closes this long after it ends, so a request that started inside it (dated by the
 * server when it arrived) has committed first. Well above the function time limit.
 */
export const ROLLUP_GRACE_MS = 15 * 60_000;
/** Visitor hashes are forgotten a year after they were last seen (/privacy). */
export const VISITOR_KEEP_MS = 365 * 86_400_000;

export async function runRollup(
  store: Store,
  now: number,
): Promise<{ weeks: string[]; months: string[] }> {
  await store.pruneVisitors(now - VISITOR_KEEP_MS);
  const weeks: string[] = [];
  const oldest = await store.oldestRaw();
  if (oldest !== null) {
    for (let start = weekStart(oldest); weekEnd(start) + ROLLUP_GRACE_MS <= now; start += WEEK) {
      const end = weekEnd(start);
      const events = await store.rawEvents(start, end);
      const emails = await store.emails(start, end);
      const dropped = await store.dropped(start, end);
      if (events.length === 0 && emails === 0 && dropped === 0) continue;
      const ids = events.flatMap((e) => (e.t === 'view' && e.visitor ? [e.visitor] : []));
      const returningVisitors = await store.returningVisitors(start, ids);
      const summary = summarize(events, {
        emails,
        emailDays: {}, // task 2 supplies per-day counts
        dropped,
        returningVisitors,
      });
      if (await store.closeWeek(start, summary)) weeks.push(weekKey(start));
    }
  }

  const months: string[] = [];
  const open = [...new Set((await store.weeks()).map((w) => weekMonth(w.weekStart)))].sort();
  for (const key of open) {
    // A month is over once the ISO week holding its last day has ended.
    const lastDay = monthEnd(monthStartOfKey(key)) - 1;
    if (weekEnd(lastDay) + ROLLUP_GRACE_MS > now) continue;
    if (await store.closeMonth(key)) months.push(key);
  }
  return { weeks, months };
}
