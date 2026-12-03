/**
 * Route → waypoint map (Brief §3). Pure and three-free, so the UI can import it eagerly.
 * Matching is by path prefix, after normalising trailing slashes and `index.html`.
 */
import type { WaypointName } from './types';

/** Ordered: the first matching prefix wins, so more specific routes come first. */
export const ROUTE_WAYPOINTS: ReadonlyArray<readonly [prefix: string, waypoint: WaypointName]> = [
  ['/projects', 'projects'],
  ['/experience', 'experience'],
  ['/skills', 'skills'],
  ['/contact', 'contact'],
  ['/lab', 'lab'],
  ['/404', 'notFound'],
];

export function normalizePath(pathname: string): string {
  const path = pathname
    .split(/[?#]/)[0]!
    .replace(/\/index\.html$/, '/')
    .replace(/\.html$/, '')
    .replace(/\/{2,}/g, '/')
    .replace(/(.)\/$/, '$1');
  return path.startsWith('/') ? path : `/${path}`;
}

/** `/` → hero; known sections by prefix; anything else is a 404 (`notFound`). */
export function routeToWaypoint(pathname: string): WaypointName {
  const path = normalizePath(pathname);
  if (path === '/') return 'hero';
  for (const [prefix, wp] of ROUTE_WAYPOINTS) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return wp;
  }
  return 'notFound';
}

/** Detail pages (Brief §10) keep the scene behind a ~70% background overlay for readability. */
export const DETAIL_PREFIXES: readonly string[] = ['/projects', '/experience', '/skills'];

export function isDetailRoute(pathname: string): boolean {
  const path = normalizePath(pathname);
  return DETAIL_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
