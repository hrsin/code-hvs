/**
 * `npm run db:sql`: prints every table statement (analytics, profiles, hours, settings) for pasting into
 * Neon's SQL Editor, for when `npm run db:setup` can't reach the database from this computer.
 * Prints no secrets. Safe to run again in Neon.
 */
import { SCHEMA_SQL } from '../src/core/analytics/schema.ts';
import { HOURS_SCHEMA_SQL } from '../src/core/hours/schema.ts';
import { PROFILE_SCHEMA_SQL } from '../src/core/profiles/schema.ts';
import { SETTINGS_SCHEMA_SQL } from '../src/core/settings/schema.ts';

for (const s of [...SCHEMA_SQL, ...PROFILE_SCHEMA_SQL, ...HOURS_SCHEMA_SQL, ...SETTINGS_SCHEMA_SQL])
  console.log(`${s.replace(/\s*\n\s*/g, ' ')};`);
