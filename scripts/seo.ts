/**
 * Build-time helpers for `astro.config.mjs` that need content before Astro's collections exist:
 * the slugs of projects that are not public, so the sitemap leaves them out (ADR-032), and the
 * day each page last changed (ADR-131).
 */
import { readContent } from './content.ts';

/** Projects whose `visibility` is not `public` (the schema's default is public). */
export function hiddenProjectSlugs(projects = readContent().projects): Set<string> {
  return new Set(
    projects.filter((p) => (p.visibility ?? 'public') !== 'public').map((p) => p.slug),
  );
}

/** Path → the `updated` day in the content file; pages without one are left out. */
export function updatedDays(
  { pages, projects }: Pick<ReturnType<typeof readContent>, 'pages' | 'projects'> = readContent(),
): Map<string, string> {
  const days = new Map<string, string>();
  for (const [key, { updated }] of Object.entries(pages.search))
    if (updated) days.set(key === 'home' ? '/' : `/${key}`, updated);
  for (const { slug, updated } of projects) if (updated) days.set(`/projects/${slug}`, updated);
  return days;
}
