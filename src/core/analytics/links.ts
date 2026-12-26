/**
 * Which clicks count as conversions or outbound interest (ADR-079). Only the kind of link is
 * sent, never its address. Framework-free, so the browser adapter and tests share it.
 */
import type { ActKind } from './events';

/** An element may name its own kind: `data-track="demo"`. */
export const TRACK_ATTR = 'data-track';
const KINDS: readonly string[] = ['resume', 'email', 'linkedin', 'github', 'demo', 'repo', 'out'];

export function isActKind(v: string | null | undefined): v is ActKind {
  return !!v && KINDS.includes(v);
}

/**
 * The kind of a clicked link, or null for in-site navigation and anything unrecognised.
 * `page` is the path the click happened on: an external link on a project page is that
 * project's demo, unless it points at a GitHub repository.
 */
export function classifyLink(href: string, origin: string, page: string): ActKind | null {
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return null;
  }
  if (url.protocol === 'mailto:') return 'email';
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const own = new URL(origin).hostname.toLowerCase().replace(/^www\./, '');
  if (host === own) {
    return /\.pdf$/i.test(url.pathname) && /resume|cv/i.test(url.pathname) ? 'resume' : null;
  }
  if (host === 'linkedin.com' || host.endsWith('.linkedin.com') || host === 'lnkd.in')
    return 'linkedin';
  if (host === 'github.com') {
    // `/owner/repo…` is a repository; `/owner` is the profile.
    return url.pathname.split('/').filter(Boolean).length >= 2 ? 'repo' : 'github';
  }
  return /^\/projects\/[^/]+\/?$/.test(page) ? 'demo' : 'out';
}

/** The share of the page that has been on screen, top down: 1 once the bottom has shown. */
export function scrollFraction(scrollY: number, viewport: number, height: number): number {
  if (!(height > 0) || height <= viewport) return 1;
  return Math.min(1, Math.max(0, (scrollY + viewport) / height));
}
