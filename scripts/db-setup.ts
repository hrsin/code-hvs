/**
 * `npm run db:setup`: creates the analytics and profile tables in the Neon database named by DATABASE_URL in
 * `.env.local` (ADR-075, ADR-076). Safe to run again. Never prints the address.
 */
import { neon } from '@neondatabase/serverless';
import { SCHEMA_SQL } from '../src/core/analytics/schema.ts';
import { PROFILE_SCHEMA_SQL } from '../src/core/profiles/schema.ts';
import { readPrivateFile } from './envFile.ts';

const url = process.env.DATABASE_URL?.trim() || readPrivateFile()?.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL is not set in .env.local. See docs/DEPLOY.md, section 9.');
  process.exit(1);
}
const sql = neon(url);
for (const statement of [...SCHEMA_SQL, ...PROFILE_SCHEMA_SQL]) await sql.query(statement);
console.log('analytics and profile tables ready (the lab adds your three profiles on first visit)');
