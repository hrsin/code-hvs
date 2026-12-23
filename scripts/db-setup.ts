/**
 * `npm run db:setup`: creates the analytics, profile, hours and settings tables in the Neon database named by DATABASE_URL in
 * `.env.local` (ADR-075, ADR-076, ADR-077). Safe to run again. Never prints the address.
 */
import { neon } from '@neondatabase/serverless';
import { SCHEMA_SQL } from '../src/core/analytics/schema.ts';
import { HOURS_SCHEMA_SQL } from '../src/core/hours/schema.ts';
import { PROFILE_SCHEMA_SQL } from '../src/core/profiles/schema.ts';
import { SETTINGS_SCHEMA_SQL } from '../src/core/settings/schema.ts';
import { readPrivateFile } from './envFile.ts';

const url = process.env.DATABASE_URL?.trim() || readPrivateFile()?.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL is not set in .env.local. See docs/DEPLOY.md, section 9.');
  process.exit(1);
}
const sql = neon(url);
for (const statement of [
  ...SCHEMA_SQL,
  ...PROFILE_SCHEMA_SQL,
  ...HOURS_SCHEMA_SQL,
  ...SETTINGS_SCHEMA_SQL,
])
  await sql.query(statement);
console.log(
  'analytics, profile, hours and settings tables ready (the lab adds your three profiles on first visit)',
);
