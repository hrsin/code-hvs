/** Which nav href is "current" for a pathname: exact or section-prefix match, longest wins. */

/** Strip trailing slashes; the root stays '/'. */
export function normalizePath(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/**
 * `/projects/six-layer-ecu` matches `/projects`; `/` matches only itself (otherwise it would win
 * everywhere). Returns the original href string or null.
 */
export function matchActive(pathname: string, hrefs: readonly string[]): string | null {
  const path = normalizePath(pathname);
  let best: string | null = null;
  let bestLen = -1;
  for (const href of hrefs) {
    const h = normalizePath(href);
    const hit = h === '/' ? path === '/' : path === h || path.startsWith(`${h}/`);
    if (hit && h.length > bestLen) {
      best = href;
      bestLen = h.length;
    }
  }
  return best;
}
