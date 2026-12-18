/**
 * The production store (ADR-075): Neon Postgres over HTTP. Each write that must be all or nothing
 * is one SQL statement (CTEs), so a failure can't leave a week half closed.
 */
import { neon } from '@neondatabase/serverless';
import type { StoredEvent } from './events';
import { weekEnd, weekMonth } from './periods';
import { dayStart, type Store } from './store';
import { readSummary } from './readSummary';
import { emptySummary, mergeSummaries, type Summary } from './summary';

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export { SCHEMA_SQL } from './schema';

const ts = (ms: number) => new Date(ms).toISOString();
const ms = (v: unknown) => new Date(v as string).getTime();

export function createNeonStore(url: string): Store {
  const sql = neon(url);
  return createSqlStore(
    (text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>,
  );
}

export function createSqlStore(q: Query): Store {
  const count = async (text: string, params: unknown[]) =>
    Number((await q(text, params))[0]?.n ?? 0);

  return {
    async insertEvents(events) {
      await q(
        `insert into analytics_events (at, view, kind, data)
         select to_timestamp((e->>'at')::bigint / 1000.0), e->>'view', e->>'t', e
         from jsonb_array_elements($1::jsonb) e`,
        [JSON.stringify(events)],
      );
    },
    async hasView(view) {
      return (
        (await count(`select count(*) n from analytics_events where kind = 'view' and view = $1`, [
          view,
        ])) > 0
      );
    },
    async countToday(now) {
      return count(`select count(*) n from analytics_events where at >= $1`, [ts(dayStart(now))]);
    },
    async addEmail(now) {
      await q(`insert into analytics_emails (at) values ($1)`, [ts(now)]);
    },
    async addDropped(now, n) {
      await q(`insert into analytics_dropped (at, n) values ($1, $2)`, [ts(now), n]);
    },
    async rawEvents(from, to) {
      const rows = await q(
        `select data from analytics_events where at >= $1 and at < $2 order by id`,
        [ts(from), ts(to)],
      );
      return rows.map((r) => r.data as StoredEvent);
    },
    async emails(from, to) {
      return count(`select count(*) n from analytics_emails where at >= $1 and at < $2`, [
        ts(from),
        ts(to),
      ]);
    },
    async emailDays(from, to) {
      const rows = await q(
        `select to_char(at at time zone 'UTC', 'YYYY-MM-DD') d, count(*)::int n
         from analytics_emails where at >= $1 and at < $2 group by 1`,
        [ts(from), ts(to)],
      );
      return Object.fromEntries(rows.map((r) => [r.d as string, Number(r.n)]));
    },
    async dropped(from, to) {
      return count(
        `select coalesce(sum(n), 0) n from analytics_dropped where at >= $1 and at < $2`,
        [ts(from), ts(to)],
      );
    },
    async returningVisitors(weekStartMs, ids) {
      // The IDs are already hashes (collect.ts): the raw ID is never stored.
      const unique = [...new Set(ids)];
      if (unique.length === 0) return new Set();
      const rows = await q(
        `with seen as (
           select id_hash from analytics_visitors where id_hash = any($1::text[]) and first_week < $2),
         up as (
           insert into analytics_visitors (id_hash, first_week, last_seen)
           select unnest($1::text[]), $2, $2
           on conflict (id_hash) do update
           set last_seen = greatest(analytics_visitors.last_seen, excluded.last_seen))
         select id_hash from seen`,
        [unique, ts(weekStartMs)],
      );
      return new Set(rows.map((r) => r.id_hash as string));
    },
    async cohorts() {
      const rows = await q(
        `select first_week, count(*)::int total,
           count(*) filter (where last_seen >= first_week + interval '7 days')::int back
         from analytics_visitors group by first_week order by first_week`,
      );
      return rows.map((r) => ({
        weekStart: ms(r.first_week),
        total: Number(r.total),
        back: Number(r.back),
      }));
    },
    async pruneVisitors(beforeMs) {
      await q(`delete from analytics_visitors where last_seen < $1`, [ts(beforeMs)]);
    },
    async closeWeek(weekStartMs, summary) {
      const range = [ts(weekStartMs), ts(weekEnd(weekStartMs))];
      const rows = await q(
        `with ins as (
           insert into analytics_weeks (week_start, month_key, summary) values ($1, $3, $4::jsonb)
           on conflict do nothing returning 1),
         e as (delete from analytics_events where at >= $1 and at < $2 and exists (select 1 from ins)),
         m as (delete from analytics_emails where at >= $1 and at < $2 and exists (select 1 from ins)),
         d as (delete from analytics_dropped where at >= $1 and at < $2 and exists (select 1 from ins))
         select count(*) n from ins`,
        [...range, weekMonth(weekStartMs), JSON.stringify(summary)],
      );
      return Number(rows[0]?.n ?? 0) > 0;
    },
    async closeMonth(monthKey) {
      const weeks = await q(
        `select week_start, summary from analytics_weeks where month_key = $1`,
        [monthKey],
      );
      if (weeks.length === 0) return false;
      const summary = weeks.reduce<Summary>(
        (acc, w) => mergeSummaries(acc, readSummary(w.summary)),
        emptySummary(),
      );
      const rows = await q(
        `with ins as (
           insert into analytics_months (month_key, summary) values ($1, $2::jsonb)
           on conflict do nothing returning 1),
         del as (delete from analytics_weeks
           where month_key = $1 and week_start = any($3::timestamptz[]) and exists (select 1 from ins))
         select count(*) n from ins`,
        [monthKey, JSON.stringify(summary), weeks.map((w) => w.week_start)],
      );
      return Number(rows[0]?.n ?? 0) > 0;
    },
    async weeks() {
      const rows = await q(`select week_start, summary from analytics_weeks order by week_start`);
      return rows.map((r) => ({ weekStart: ms(r.week_start), summary: readSummary(r.summary) }));
    },
    async months() {
      const rows = await q(`select month_key, summary from analytics_months order by month_key`);
      return rows.map((r) => ({
        monthKey: r.month_key as string,
        summary: readSummary(r.summary),
      }));
    },
    async oldestRaw() {
      const rows = await q(
        `select least(
           (select min(at) from analytics_events),
           (select min(at) from analytics_emails),
           (select min(at) from analytics_dropped)) w`,
      );
      return rows[0]?.w ? ms(rows[0].w) : null;
    },
    async lastClosedWeek() {
      const rows = await q(`select max(week_start) w from analytics_weeks`);
      return rows[0]?.w ? ms(rows[0].w) : null;
    },
  };
}
