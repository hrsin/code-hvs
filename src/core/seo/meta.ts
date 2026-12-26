/**
 * Page metadata rules (Brief §15), framework-free: the title template, canonical URLs and the
 * build-time OG image path for each page. The UI's `SEO` component only renders what these say.
 */

export const TITLE_TEMPLATE = '%s · Harshvardhan Singh';

/** `"Projects"` → `"Projects · Harshvardhan Singh"`; no page title → the home title. */
export function formatTitle(
  page: string | undefined,
  home: string,
  template = TITLE_TEMPLATE,
): string {
  const t = page?.trim();
  return t ? template.replace('%s', t) : home;
}

/** `"Software Engineer — Systems, Data"` → `"Software Engineer"`. */
export const shortRole = (title: string): string => title.split(/\s+[—–-]\s+/)[0]!.trim();

/** The home page's title: the name, the first part of the professional title and, if known, the city. */
export function homeTitle(profile: { name: string; title: string; location?: string | undefined }) {
  const about = [shortRole(profile.title), profile.location?.split(',')[0]?.trim()];
  const rest = about.filter(Boolean).join(', ');
  return rest ? `${profile.name} · ${rest}` : profile.name;
}

/** Absolute canonical URL; trailing slashes dropped (except the root), query and hash removed. */
export function canonicalUrl(pathname: string, site: string | URL): string {
  const url = new URL(pathname, site);
  url.search = '';
  url.hash = '';
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
  return url.href;
}

/** OG image keys: one per indexable page plus one per project (`project/<slug>`). */
export const OG_DIR = '/og';
export const ogImagePath = (key: string): string => `${OG_DIR}/${key}.png`;
export const projectOgKey = (slug: string): string => `project/${slug}`;
export const DEFAULT_OG_KEY = 'home';

/**
 * Sitemap rule: no private or non-page routes (lab, 404, API, OG images), and no project page
 * that is not public (unlisted pages are noindex; lab projects have no page). `hidden` holds
 * the slugs of non-public projects.
 */
export function sitemapAllows(pageUrl: string, hidden: ReadonlySet<string>): boolean {
  const path = new URL(pageUrl, 'https://x').pathname.replace(/\/+$/, '') || '/';
  // The privacy page is linked from the site but is no search result (ADR-075).
  if (/^\/(lab|api|og)(\/|$)/.test(path) || path === '/404' || path === '/privacy') return false;
  const project = /^\/projects\/([^/]+)$/.exec(path)?.[1];
  return !(project && hidden.has(project));
}
