/** Reads the private file, `.env.local`, for the command-line tools (simple KEY=value lines). */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const PRIVATE_FILE = '.env.local';

export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) out[m[1]!] = m[2]!.replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

/** The file's values, or null when there is no file. */
export function readPrivateFile(cwd = process.cwd()): Record<string, string> | null {
  const file = join(cwd, PRIVATE_FILE);
  return existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : null;
}
