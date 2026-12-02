import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TOKEN_FILES, parseTokenSet, type TokenSet } from './tokens.schema.ts';

/** Default token directory, relative to the repo root (scripts run from there via npm). */
export const TOKENS_DIR = 'src/design/tokens';

/** Read and validate every token JSON file in `dir`. */
export function loadTokenSet(dir: string = TOKENS_DIR): TokenSet {
  const raw: Record<string, unknown> = {};
  for (const name of TOKEN_FILES) {
    raw[name] = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
  }
  return parseTokenSet(raw);
}
