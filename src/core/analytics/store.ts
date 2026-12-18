/**
 * Where analytics live (ADR-075). Core logic talks to this interface only: the Neon store in
 * production, the memory store in tests and when no database is set up.
 */
import type { StoredEvent } from './events';
import type { Cohort } from './retention';
import { weekEnd, weekMonth } from './periods';
import { emptySummary, mergeSummaries, type Summary } from './summary';

export interface Store {
  /** All or nothing. */
  insertEvents(events: StoredEvent[]): Promise<void>;
  hasView(view: string): Promise<boolean>;
  /** Events stored since 00:00 UTC of `now`'s day. */
  countToday(now: number): Promise<number>;
  addEmail(now: number): Promise<void>;
  addDropped(now: number, n: number): Promise<void>;
  rawEvents(from: number, to: number): Promise<StoredEvent[]>;
  emails(from: number, to: number): Promise<number>;
  /** Emails per UTC day (`YYYY-MM-DD`) in [from, to). */
  emailDays(from: number, to: number): Promise<Record<string, number>>;
  dropped(from: number, to: number): Promise<number>;
  /** Visitor hashes seen before this week; records them all as seen this week. */
  returningVisitors(weekStartMs: number, visitorIds: string[]): Promise<Set<string>>;
  /** One row per first week: visitors first seen then, and how many were seen a week or more later. */
  cohorts(): Promise<Cohort[]>;
  /** Forgets visitor hashes last seen before this time. */
  pruneVisitors(beforeMs: number): Promise<void>;
  /**
   * In one transaction: store the week's summary and delete its raw events, emails and drops.
   * False, with no change, if the week is already closed.
   */
  closeWeek(weekStartMs: number, summary: Summary): Promise<boolean>;
  /** In one transaction: merge the month's weeks into one row and delete them. */
  closeMonth(monthKey: string): Promise<boolean>;
  weeks(): Promise<{ weekStart: number; summary: Summary }[]>;
  months(): Promise<{ monthKey: string; summary: Summary }[]>;
  lastClosedWeek(): Promise<number | null>;
  /** The earliest raw event, email or drop still waiting to be summarized. */
  oldestRaw(): Promise<number | null>;
}

export const DAY_MS = 86_400_000;
export const dayStart = (ms: number): number => ms - (((ms % DAY_MS) + DAY_MS) % DAY_MS);

/** For tests and local runs without a database. Same rules as the Neon store. */
export function createMemoryStore(): Store {
  let events: StoredEvent[] = [];
  let emails: number[] = [];
  let dropped: { at: number; n: number }[] = [];
  const visitors = new Map<string, { first: number; last: number }>();
  let weeks: { weekStart: number; summary: Summary }[] = [];
  const months: { monthKey: string; summary: Summary }[] = [];
  const inRange = (at: number, from: number, to: number) => at >= from && at < to;

  return {
    async insertEvents(batch) {
      events = [...events, ...batch];
    },
    async hasView(view) {
      return events.some((e) => e.t === 'view' && e.view === view);
    },
    async countToday(now) {
      const from = dayStart(now);
      return events.filter((e) => e.at >= from).length;
    },
    async addEmail(now) {
      emails.push(now);
    },
    async addDropped(now, n) {
      dropped.push({ at: now, n });
    },
    async rawEvents(from, to) {
      return events.filter((e) => inRange(e.at, from, to));
    },
    async emails(from, to) {
      return emails.filter((at) => inRange(at, from, to)).length;
    },
    async emailDays(from, to) {
      const out: Record<string, number> = {};
      for (const at of emails) {
        if (!inRange(at, from, to)) continue;
        const day = new Date(at).toISOString().slice(0, 10);
        out[day] = (out[day] ?? 0) + 1;
      }
      return out;
    },
    async dropped(from, to) {
      return dropped.filter((d) => inRange(d.at, from, to)).reduce((n, d) => n + d.n, 0);
    },
    async returningVisitors(weekStartMs, ids) {
      const back = new Set<string>();
      for (const id of new Set(ids)) {
        const seen = visitors.get(id);
        if (!seen) visitors.set(id, { first: weekStartMs, last: weekStartMs });
        else {
          if (seen.first < weekStartMs) back.add(id);
          seen.last = Math.max(seen.last, weekStartMs);
        }
      }
      return back;
    },
    async cohorts() {
      const by = new Map<number, Cohort>();
      for (const { first, last } of visitors.values()) {
        const c = by.get(first) ?? { weekStart: first, total: 0, back: 0 };
        c.total += 1;
        if (last >= first + 7 * DAY_MS) c.back += 1;
        by.set(first, c);
      }
      return [...by.values()].sort((a, b) => a.weekStart - b.weekStart);
    },
    async pruneVisitors(beforeMs) {
      for (const [id, seen] of visitors) if (seen.last < beforeMs) visitors.delete(id);
    },
    async closeWeek(weekStartMs, summary) {
      if (weeks.some((w) => w.weekStart === weekStartMs)) return false;
      const end = weekEnd(weekStartMs);
      weeks = [...weeks, { weekStart: weekStartMs, summary }].sort(
        (a, b) => a.weekStart - b.weekStart,
      );
      events = events.filter((e) => !inRange(e.at, weekStartMs, end));
      emails = emails.filter((at) => !inRange(at, weekStartMs, end));
      dropped = dropped.filter((d) => !inRange(d.at, weekStartMs, end));
      return true;
    },
    async closeMonth(monthKey) {
      const mine = weeks.filter((w) => weekMonth(w.weekStart) === monthKey);
      if (mine.length === 0 || months.some((m) => m.monthKey === monthKey)) return false;
      const summary = mine.reduce((acc, w) => mergeSummaries(acc, w.summary), emptySummary());
      months.push({ monthKey, summary });
      months.sort((a, b) => a.monthKey.localeCompare(b.monthKey));
      weeks = weeks.filter((w) => !mine.includes(w));
      return true;
    },
    async weeks() {
      return weeks;
    },
    async months() {
      return months;
    },
    async oldestRaw() {
      const all = [...events.map((e) => e.at), ...emails, ...dropped.map((d) => d.at)];
      return all.length ? Math.min(...all) : null;
    },
    async lastClosedWeek() {
      return weeks.length ? weeks[weeks.length - 1]!.weekStart : null;
    },
  };
}
