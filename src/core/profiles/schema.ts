/**
 * The profile tables (ADR-076). No imports, so `scripts/db-setup.ts` can load it under plain
 * Node. Idempotent. `vals`, not `values`, which is a reserved word.
 */
export const PROFILE_SCHEMA_SQL = [
  `create table if not exists profiles (
     id serial primary key, name text not null, link text not null, kind text not null,
     username text, metrics jsonb not null, last_error text, updated_at timestamptz)`,
  `create table if not exists profile_snapshots (
     profile_id integer not null references profiles (id) on delete cascade,
     day date not null, vals jsonb not null, primary key (profile_id, day))`,
  /** One row, 'seeded', once the starting profiles were added (ADR-076). */
  `create table if not exists profile_meta (k text primary key)`,
];
