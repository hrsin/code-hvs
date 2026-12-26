/** Site-wide settings the owner sets in the lab (ADR-096). No imports, so the scripts can load it under plain Node. */
export const SETTINGS_SCHEMA_SQL = [
  `create table if not exists site_settings (
     k text primary key, v text not null, updated_at timestamptz not null default now())`,
];
