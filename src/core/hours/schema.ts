/** The hours tables (ADR-077). No imports, so the scripts can load it under plain Node. Idempotent. */
export const HOURS_SCHEMA_SQL = [
  `create table if not exists hour_kinds (
     id text primary key, name text not null, position serial)`,
  `create table if not exists hour_entries (
     day date not null, kind text not null references hour_kinds (id) on delete cascade,
     hours numeric(4,2) not null, primary key (day, kind))`,
  /** One row, 'seeded', once the starting kinds were added. */
  `create table if not exists hour_meta (k text primary key)`,
];
