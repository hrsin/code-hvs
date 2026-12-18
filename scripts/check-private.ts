/**
 * `npm run private`: which private settings this computer's `.env.local` has, by name only. It
 * never prints a value. Vercel keeps its own copy of the same names, which this cannot see.
 */
import { pathToFileURL } from 'node:url';
import { MIN_SECRET_LENGTH } from '../src/core/lab/auth.ts';
import { isPasswordHash } from '../src/core/lab/passwordHash.ts';
import { PRIVATE_NAMES, PRIVATE_SETTINGS } from '../src/core/private/settings.ts';
import { PRIVATE_FILE, readPrivateFile } from './envFile.ts';

export function report(values: Record<string, string>): string[] {
  return PRIVATE_NAMES.filter((name) => name !== 'CONTACT_PROVIDER').map((name) => {
    const value = values[name]?.trim();
    const needs = PRIVATE_SETTINGS[name];
    let state = value ? 'set' : needs ? `MISSING: ${needs} needs it` : 'not set (optional)';
    if (name === 'LAB_SECRET' && value && value.length < MIN_SECRET_LENGTH) {
      state = `TOO SHORT: use ${MIN_SECRET_LENGTH} characters or more`;
    }
    if (
      name === 'LAB_PASSWORD_HASH' &&
      value &&
      !isPasswordHash(value.replace(/^(['"])(.*)\1$/, '$2'))
    ) {
      state = 'NOT A HASH: make one with npm run lab-password';
    }
    return `${name.padEnd(20)} ${state}`;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const values = readPrivateFile();
  if (!values) console.log(`No ${PRIVATE_FILE} here yet: copy .env.example to ${PRIVATE_FILE}.`);
  else console.log(report(values).join('\n'));
  console.log('\nThe live site reads the same names from Vercel: see docs/DEPLOY.md, section 2.');
}
