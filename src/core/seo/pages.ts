/**
 * Every indexable page's metadata in one place (Brief §15): title, description, OG card copy
 * and image key. Pages read their entry; the OG image route renders one card per entry, so a
 * page and its preview image can never disagree. Text comes from content (never invented).
 */
import { getDetailProjects, getTimeline } from '../content/selectors';
import type { Experience, Profile, Project } from '../content/types';
import { ogImagePath, projectOgKey } from './meta';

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
  profile: Pick<Profile, 'name' | 'title' | 'tagline'>;
  projects: readonly Project[];
  experience: readonly Experience[];
}

export function staticSeoPages(content: SeoContent): Record<StaticPageKey, SeoPage> {
  const { profile } = content;
  const orgs = [...new Set(getTimeline(content.experience).map((r) => r.org))].join(', ');
  const page = (
    key: StaticPageKey,
    path: string,
    title: string | undefined,
    description: string,
    eyebrow: string,
    cardTitle = title ?? profile.name,
  ): SeoPage => ({
    key,
    path,
    title,
    description,
    image: ogImagePath(key),
    card: { eyebrow, title: cardTitle },
  });
  return {
    home: page(
      'home',
      '/',
      undefined,
      profile.tagline,
      `// ${profile.title.split(/\s+[—–-]\s+/)[0]}`,
    ),
    about: page(
      'about',
      '/about',
      'About',
      `Who ${profile.name} is: roles, skills, awards and education, and how to get in touch.`,
      '// profile',
    ),
    projects: page(
      'projects',
      '/projects',
      'Projects',
      'Software, data, AI, web and hardware projects: what was built, how, and what it achieved.',
      '// index',
    ),
    experience: page(
      'experience',
      '/experience',
      'Experience',
      `Roles at ${orgs}, with awards and education.`,
      '// timeline',
    ),
    skills: page(
      'skills',
      '/skills',
      'Skills',
      'Skill groups, each linked to the projects and roles where it was used.',
      '// stack',
    ),
    contact: page(
      'contact',
      '/contact',
      'Contact',
      `Get in touch with ${profile.name}: jobs, collaborations and projects.`,
      '// open channel',
    ),
  };
}

export function projectSeoPage(project: Project): SeoPage {
  const key = projectOgKey(project.slug);
  return {
    key,
    path: `/projects/${project.slug}`,
    title: project.title,
    description: project.summary,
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
