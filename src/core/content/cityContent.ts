/**
 * Builds what the city shows from the site's content. Pure: the layout writes the result into the
 * page, and `core/city/content.ts` reads it there.
 */
import type {
  CardProject,
  CityContent,
  Credit,
  Role,
  SkillGroup,
  Visual,
} from '../city/contentTypes';
import { homeTitle, formatTitle } from '../seo/meta';
import { staticSeoPages } from '../seo/pages';
import type { CityData } from './cityTypes';
import type { PagesCopy } from './pageTypes';
import { markdownSections } from './markdownSections';
import { formatPeriod, getFields, getPublicProjects, getTimeline, projectHref } from './selectors';
import type { Achievement, Education, Experience, Profile, Project, Skills, Social } from './types';

export interface CityInput {
  profile: Profile;
  socials: readonly Social[];
  achievements: readonly Achievement[];
  education: readonly Education[];
  projects: readonly Project[];
  /** Markdown body by project slug. */
  bodies: Readonly<Record<string, string>>;
  experience: readonly Experience[];
  skills: Skills;
  city: CityData;
  pages: PagesCopy;
  /** The project whose own page this is: listed there even when it is unlisted elsewhere. */
  own?: Project | undefined;
}

const OVERVIEW = 'Approach';
/** "Python (Tkinter, data pipelines)" → "Python": the brackets are for the full page. */
export const tag = (skill: string): string => skill.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** The city's own style of dates: `Apr 2024 — Sep 2026`. */
const when = (p: { start: string; end?: string | undefined }): string =>
  formatPeriod(p.end === undefined ? { start: p.start } : { start: p.start, end: p.end })
    .replace(' – ', ' — ')
    .replace(/Sept\b/g, 'Sep');

/** `20x` → a figure the card can count up to; `5+ → 1` is not one. */
function stat(project: Project): CardProject['stat'] {
  const metric = project.metrics[0];
  const m = metric && /^(\D?)(\d+(?:\.(\d+))?)(\D?)$/.exec(metric.value);
  if (!metric || !m) return undefined;
  return {
    label: metric.label,
    value: Number(m[2]),
    decimals: m[3]?.length ?? 0,
    ...(m[1] ? { prefix: m[1] } : {}),
    ...(m[4] ? { suffix: m[4] } : {}),
  };
}

function link(project: Project): CardProject['detail']['link'] {
  const { site, demo, github } = project.links;
  if (site) return { label: 'Visit the site', href: site };
  if (demo) return { label: 'Open the demo', href: demo };
  return github ? { label: 'See the code', href: github } : undefined;
}

export function toCardProject(project: Project, markdown: string): CardProject {
  const { card } = project;
  if (!card) throw new Error(`Project "${project.slug}" is public but has no "card"`);
  const sections = markdownSections(markdown);
  return {
    slug: project.slug,
    name: card.name,
    kind: card.kind,
    tagline: card.tagline,
    tags: card.tags,
    fields: getFields(project),
    accent: card.accent,
    visual: { type: card.visual } as Visual,
    demo: card.demo,
    stat: stat(project),
    detail: {
      title: project.title,
      stack: project.stack,
      role: project.role,
      duration: project.period && when(project.period),
      overview: sections.find((s) => s.title === OVERVIEW)?.body ?? project.summary,
      highlights: project.metrics.slice(0, 3).map(({ value, label }) => ({ value, label })),
      sections: sections.filter((s) => s.title !== OVERVIEW),
      link: link(project),
    },
  };
}

function stats(city: CityData, experience: readonly Experience[]): CityContent['stats'] {
  return city.stats.map(({ from, value, label, short }) => {
    const role = experience.find((r) => r.anchor === from);
    if (!role?.metrics.some((m) => m.value === value))
      throw new Error(`content.yaml, city: "${value}" is not a metric of the role "${from}"`);
    return { value, label, short };
  });
}

export function toCityContent(input: CityInput): CityContent {
  const { profile, city, skills } = input;
  const known = new Set(skills.groups.flatMap((g) => g.items.map((i) => i.name)));
  for (const name of [...city.toolbelt, ...Object.keys(city.shortSkillNames)])
    if (!known.has(name)) throw new Error(`content.yaml, city: no skill is called "${name}"`);
  const tools = new Set(city.toolbelt);
  const groups: SkillGroup[] = skills.groups.map((g) => ({
    title: g.label,
    items: g.items.filter((i) => !tools.has(i.name)).map(({ name }) => ({ name })),
  }));

  // the city hangs up every skill in its own group, the tool belt's too
  const allSkills: SkillGroup[] = skills.groups.map((g) => ({
    title: g.label,
    items: g.items.map(({ name }) => ({ name })),
  }));

  const listed = getPublicProjects(input.projects);
  const { own } = input;
  const projects = own && !listed.some((p) => p.slug === own.slug) ? [...listed, own] : listed;
  const pages = Object.values(staticSeoPages({ ...input, projects }));
  const titles: Record<string, string> = {};
  for (const p of pages) titles[p.path] = formatTitle(p.title, homeTitle(profile));
  for (const p of projects) titles[projectHref(p.slug)] = formatTitle(p.title, homeTitle(profile));

  return {
    identity: {
      name: profile.name,
      brand: profile.brand,
      role: profile.title,
      tagline: profile.tagline,
      location: profile.location,
      email: profile.email,
      links: [
        ...input.socials.flatMap((s) =>
          s.type === 'link' ? [{ label: s.label, href: s.url }] : [],
        ),
        { label: 'Résumé', href: profile.resume },
      ],
    },
    experience: getTimeline(input.experience).map((r): Role => ({
      anchor: r.anchor,
      when: when(r.period),
      title: r.role,
      org: r.org,
      text: r.summary ?? r.bullets.join(' '),
      work: r.bullets,
      tags: r.skills.map(tag),
    })),
    experienceCard: city.experienceCard,
    stats: stats(city, input.experience),
    awards: input.achievements.map((a): Credit => ({
      when: a.year ? String(a.year) : '',
      title: a.short?.title ?? a.title,
      text: a.short?.text ?? a.description,
    })),
    education: input.education.map((e): Credit => ({
      when: when(e.period),
      title: e.degree,
      text: [
        `${e.institution}${e.location ? `, ${e.location}` : ''}`,
        ...(e.grade ? [e.grade] : []),
        ...e.honors,
      ]
        .map((s) => `${s}.`)
        .join(' '),
    })),
    projects: projects.map((p) => toCardProject(p, input.bodies[p.slug] ?? '')),
    skills: groups,
    allSkills,
    toolbelt: city.toolbelt,
    helix: groups.map((g) => ({
      title: g.title,
      skills: g.items.flatMap((i) =>
        (city.shortSkillNames[i.name] ?? [i.name]).map((name) => ({ name })),
      ),
    })),
    copy: city.copy,
    titles,
  };
}
