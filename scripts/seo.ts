/**
 * Build-time helpers for `astro.config.mjs` that need content before Astro's collections exist:
 * the slugs of projects that are not public, so the sitemap leaves them out (ADR-032).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const PROJECTS_DIR = join(process.cwd(), 'src/content/projects');

/** Front matter `visibility` other than `public` (the schema's default is public). */
export function hiddenProjectSlugs(dir = PROJECTS_DIR): Set<string> {
  const hidden = new Set<string>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(join(dir, file), 'utf8'))?.[1];
    const data = (fm ? parse(fm) : {}) as { slug?: string; visibility?: string };
    const slug = data.slug ?? file.replace(/\.md$/, '');
    if (data.visibility && data.visibility !== 'public') hidden.add(slug);
  }
  return hidden;
}
