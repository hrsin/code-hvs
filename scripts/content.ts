/**
 * The site's content file for code that runs in Node: `readContent()` for scripts, configs and tests, and
 * the Vite plugin behind `import x from '@content/content.yaml?part=<name>'`.
 *
 * Only the named part goes into the bundle, so a browser script that needs the flags can't carry the
 * lab's projects along with them. An import without a part is an error for the same reason.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CONTENT_PARTS,
  parseContentFile,
  type ContentFile,
  type ContentPart,
} from '../src/core/content/contentFile.ts';

// cwd, not import.meta.url: Astro bundles its config (and this import) into a temp folder.
export const CONTENT_FILE = join(process.cwd(), 'src/content/content.yaml');

export const readContentFile = (file = CONTENT_FILE): ContentFile =>
  parseContentFile(readFileSync(file, 'utf8'));

interface RawContent extends Record<ContentPart, unknown> {
  profile: { domain: string; email: string; name: string };
  projects: { slug: string; visibility?: string; body: string; updated?: string }[];
  pages: { search: Record<string, { updated?: string }> };
}
/** The file's parts, not validated: for the few plain values scripts need. */
export const readContent = (file?: string): RawContent => readContentFile(file).parts as RawContent;

const ID = /^(.*[\\/]content\.yaml)(?:\?(.*))?$/;

export function contentPlugin() {
  return {
    name: 'hvs-content',
    enforce: 'pre' as const,
    load(this: { addWatchFile: (file: string) => void }, id: string) {
      const [, file, query] = ID.exec(id) ?? [];
      if (!file || query === 'raw') return null;
      const name = new URLSearchParams(query).get('part');
      const part = CONTENT_PARTS.find((p) => p === name);
      if (!part)
        throw new Error(`Import one part of content.yaml: ?part=${CONTENT_PARTS.join('|')}`);
      this.addWatchFile(file);
      const value = readContentFile(file).parts[part];
      return {
        code: `export default ${JSON.stringify(value)};`,
        moduleType: 'js' as const,
        map: null,
      };
    },
  };
}
