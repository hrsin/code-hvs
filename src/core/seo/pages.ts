/**
 * Every indexable page's metadata in one place (Brief §15): title, description, OG card copy
 * and image key. Pages read their entry; the OG image route renders one card per entry, so a
 * page and its preview image can never disagree. Text comes from content (never invented).
 */
import { getDetailProjects, getTimeline } from '../content/selectors';
import type { PagesCopy, SearchCopy } from '../content/pageTypes';
import type { Experience, Profile, Project } from '../content/types';
import { ogImagePath, projectOgKey, shortRole } from './meta';

export interface SeoPage {
  /** OG image key (`home`, `projects`, `project/<slug>`…). */
  key: string;
  path: string;
  /** Page part of the title; undefined on the home page (it has its own title). */
  title?: string | undefined;
  description: string;
  image: string;
  /** OG card copy. */
  card: { eyebrow: string; title: string; tags?: string[] };
}

export const STATIC_PAGES = [
  'home',
  'about',
  'projects',
  'experience',
  'skills',
  'contact',
] as const;
export type StaticPageKey = (typeof STATIC_PAGES)[number];

interface SeoContent {
  profile: Pick<Profile, 'name' | 'title'>;
  projects: readonly Project[];
  experience: readonly Experience[];
  pages: Pick<PagesCopy, 'search'>;
}

/** Titles and descriptions are `pages.search` in the content file; the home page's title is the profile's. */
export function staticSeoPages(content: SeoContent): Record<StaticPageKey, SeoPage> {
  const { profile, pages } = content;
  const orgs = [...new Set(getTimeline(content.experience).map((r) => r.org))].join(', ');
  const fill = (s: string) => s.replaceAll('{name}', profile.name).replaceAll('{orgs}', orgs);
  const page = (key: Exclude<keyof SearchCopy, 'home'>): SeoPage => {
    const { description, label } = pages.search[key];
    const title = fill(pages.search[key].title);
    return {
      key,
      path: `/${key}`,
      title,
      description: fill(description),
      image: ogImagePath(key),
      card: { eyebrow: label, title },
    };
  };
  return {
    home: {
      key: 'home',
      path: '/',
      title: undefined,
      description: fill(pages.search.home.description),
      image: ogImagePath('home'),
      card: { eyebrow: `// ${shortRole(profile.title)}`, title: profile.name },
    },
    about: page('about'),
    projects: page('projects'),
    experience: page('experience'),
    skills: page('skills'),
    contact: page('contact'),
  };
}

export function projectSeoPage(project: Project): SeoPage {
  const key = projectOgKey(project.slug);
  return {
    key,
    path: `/projects/${project.slug}`,
    title: project.title,
    description: project.searchDescription ?? project.summary,
    image: ogImagePath(key),
    card: { eyebrow: '// project', title: project.title, tags: project.stack.slice(0, 4) },
  };
}

/** Every page that gets an OG image: the static pages and every project with a detail page. */
export function allSeoPages(content: SeoContent): SeoPage[] {
  return [
    ...Object.values(staticSeoPages(content)),
    ...getDetailProjects(content.projects).map(projectSeoPage),
  ];
}
