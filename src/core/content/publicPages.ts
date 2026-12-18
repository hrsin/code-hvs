/**
 * Every page a visitor can open on the public site: the fixed routes plus one per listed
 * project. The lab's analytics lists them all, so a page nobody opened still shows, with 0.
 */
import { projectHref } from './selectors';

const ROUTES = ['/', '/about', '/contact', '/experience', '/privacy', '/projects', '/skills'];

export function publicPages(projectSlugs: readonly string[]): string[] {
  return [...ROUTES, ...projectSlugs.map(projectHref)].sort();
}
