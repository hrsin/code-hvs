/**
 * Every page a visitor can open on the public site: the fixed routes plus one per project page.
 * The lab's analytics lists them all, so a page nobody opened still shows, with 0. The same list
 * decides which paths analytics counts at all (ADR-121): a dev-only or forged path is not a page.
 */
import { projectHref } from './selectors';

const ROUTES = ['/', '/about', '/contact', '/experience', '/privacy', '/projects', '/skills'];

export function publicPages(projectSlugs: readonly string[]): string[] {
  return [...ROUTES, ...projectSlugs.map(projectHref)].sort();
}

/** One spelling per page: `/about/` and `/about` are the same page. */
export function normalPath(path: string): string {
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

/** The page `path` names, or null when the site has no such page. */
export function knownPage(path: string, known: ReadonlySet<string>): string | null {
  const page = normalPath(path);
  return known.has(page) ? page : null;
}
