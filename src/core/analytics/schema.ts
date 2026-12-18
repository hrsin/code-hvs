/**
 * The analytics tables (ADR-075). No imports, so `scripts/db-setup.ts` can load it under plain
 * Node. Idempotent: running it twice changes nothing.
 */
export const SCHEMA_SQL = [
  `create table if not exists analytics_events (
     id bigserial primary key, at timestamptz not null, view text not null,
     kind text not null, data jsonb not null)`,
  `create index if not exists analytics_events_at on analytics_events (at)`,
  `create index if not exists analytics_events_view on analytics_events (view) where kind = 'view'`,
  `create table if not exists analytics_emails (at timestamptz not null)`,
  `create table if not exists analytics_dropped (at timestamptz not null, n integer not null)`,
  `create table if not exists analytics_visitors (
     id_hash text primary key, first_week timestamptz not null, last_seen timestamptz not null)`,
  `create index if not exists analytics_visitors_last_seen on analytics_visitors (last_seen)`,
  `create table if not exists analytics_weeks (
     week_start timestamptz primary key, month_key text not null, summary jsonb not null)`,
  `create table if not exists analytics_months (
     month_key text primary key, summary jsonb not null)`,
];
