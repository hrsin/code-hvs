/** The production settings store (ADR-096): the same Neon database as analytics, profiles and hours. */
import { neon } from '@neondatabase/serverless';
import { parseTheme } from '../city/theme';
import type { SettingsStore } from './store';

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export function createNeonSettingsStore(url: string): SettingsStore {
  const sql = neon(url);
  return createSqlSettingsStore(
    (text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>,
  );
}

export function createSqlSettingsStore(q: Query): SettingsStore {
  return {
    async theme() {
      const rows = await q(`select v from site_settings where k = 'theme'`);
      return parseTheme(rows[0]?.v);
    },
    async setTheme(theme) {
      await q(
        `insert into site_settings (k, v) values ('theme', $1)
         on conflict (k) do update set v = excluded.v, updated_at = now()`,
        [theme],
      );
    },
  };
}
