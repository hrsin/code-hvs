/**
 * Pages the mock chat can point to (ADR-039), derived from content so nothing is invented: each
 * public project (title, slug, category and stack words) plus the fixed site sections.
 */
import { getPublicProjects, projectHref } from '../content/selectors';
import type { Project } from '../content/types';
import type { ChatRoute } from './types';

const STOP = new Set(['and', 'the', 'for', 'with', 'from', 'into', 'over']);
const keywordsOf = (...texts: readonly string[]) => [
  ...new Set(
    texts
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9+#]+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  ),
];

const SECTIONS: readonly ChatRoute[] = [
  {
    href: '/experience',
    label: 'Experience',
    keywords: ['experience', 'work', 'roles', 'job', 'career', 'team'],
  },
  {
    href: '/skills',
    label: 'Skills',
    keywords: ['skills', 'skill', 'stack', 'tools', 'languages', 'tech'],
  },
  {
    href: '/contact',
    label: 'Contact',
    keywords: ['contact', 'hire', 'email', 'reach', 'message', 'available'],
  },
  { href: '/projects', label: 'Projects', keywords: ['projects', 'project', 'portfolio', 'built'] },
];

export function buildChatRoutes(projects: readonly Project[]): ChatRoute[] {
  const projectRoutes = getPublicProjects(projects).map((p) => ({
    href: projectHref(p.slug),
    label: p.title,
    keywords: keywordsOf(p.title, p.slug.replace(/-/g, ' '), ...p.category, ...p.stack),
  }));
  return [...projectRoutes, ...SECTIONS];
}
