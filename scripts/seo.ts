/**
 * Build-time helpers for `astro.config.mjs` that need content before Astro's collections exist:
 * the slugs of projects that are not public, so the sitemap leaves them out (ADR-032).
 */
import { readContent } from './content.ts';

/** Projects whose `visibility` is not `public` (the schema's default is public). */
export function hiddenProjectSlugs(projects = readContent().projects): Set<string> {
  return new Set(
    projects.filter((p) => (p.visibility ?? 'public') !== 'public').map((p) => p.slug),
  );
}
