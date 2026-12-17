/**
 * Pure selectors over plain content data (Brief §14). They take arrays/objects, never
 * framework collection entries, so any UI layer (Astro today) can call them.
 */
import type {
  Achievement,
  Experience,
  Metric,
  Period,
  Profile,
  Project,
  ProjectCategory,
  SkillGroup,
  SkillItem,
  Skills,
  Social,
} from './types';
import { PROJECT_FILTERS } from './types';

export const projectHref = (slug: string): string => `/projects/${slug}`;
/** `visibility: lab` projects render only here, behind the lab gate (Brief §12). */
export const labProjectHref = (slug: string): string => `/lab/projects/${slug}`;
export const experienceHref = (anchor: string): string => `/experience#${anchor}`;

const byOrder = (a: Project, b: Project): number =>
  a.order - b.order || a.title.localeCompare(b.title);

/** Listed projects only: `unlisted` and `lab` are excluded (Brief §12). Sorted by `order`. */
export function getPublicProjects(projects: readonly Project[]): Project[] {
  return projects.filter((p) => p.visibility === 'public').sort(byOrder);
}

/** Projects with a public detail page: public + unlisted (unlisted are noindex). Lab is /lab only. */
export function getDetailProjects(projects: readonly Project[]): Project[] {
  return projects.filter((p) => p.visibility !== 'lab').sort(byOrder);
}

/** Unlisted pages are reachable by link but kept out of search and lists (Brief §12). */
export const isIndexable = (project: Project): boolean => project.visibility === 'public';

/**
 * Previous / next in the public list order (no wrap-around). An unlisted or unknown project has
 * neither, so its page never leads into the list as if it belonged there.
 */
export function getAdjacentProjects(
  projects: readonly Project[],
  slug: string,
): { prev?: Project; next?: Project } {
  const list = getPublicProjects(projects);
  const i = list.findIndex((p) => p.slug === slug);
  if (i < 0) return {};
  return { prev: list[i - 1], next: list[i + 1] };
}

/** Public projects marked `featured`, optionally capped (landing shows 3–5). */
export function getFeaturedProjects(projects: readonly Project[], limit?: number): Project[] {
  const featured = getPublicProjects(projects).filter((p) => p.featured);
  return limit === undefined ? featured : featured.slice(0, limit);
}

/** Public projects tagged with `category`; `'all'` returns every public project. */
export function getProjectsByCategory(
  projects: readonly Project[],
  category: ProjectCategory | 'all',
): Project[] {
  const pub = getPublicProjects(projects);
  return category === 'all' ? pub : pub.filter((p) => p.category.includes(category));
}

/** A project's fields, as the filter bar names them. */
export const getFields = (project: Project): string[] =>
  PROJECT_FILTERS.filter((id) => project.category.includes(id)).map((id) => FILTER_LABELS[id]);

const FILTER_LABELS: Record<(typeof PROJECT_FILTERS)[number], string> = {
  embedded: 'Embedded',
  data: 'Data',
  web: 'Web',
  ai: 'AI',
};

export interface FilterCategory {
  id: (typeof PROJECT_FILTERS)[number];
  label: string;
  count: number;
}

/**
 * The `/projects` filter bar (Brief §10): the `PROJECT_FILTERS` that at least one public project
 * carries, in filter order, with counts. A filter nobody uses is not offered.
 */
export function getFilterCategories(projects: readonly Project[]): FilterCategory[] {
  const pub = getPublicProjects(projects);
  return PROJECT_FILTERS.map((id) => ({
    id,
    label: FILTER_LABELS[id],
    count: pub.filter((p) => p.category.includes(id)).length,
  })).filter((c) => c.count > 0);
}

/** Projects that render only inside `/lab` (phase 09). */
export function getLabProjects(projects: readonly Project[]): Project[] {
  return projects.filter((p) => p.visibility === 'lab').sort(byOrder);
}

const endKey = (p: Period): string =>
  p.end === undefined || p.end === 'present' ? '9999-99' : p.end;

/** Roles sorted by start date, newest first by default (ties: later end first). */
export function getTimeline(
  roles: readonly Experience[],
  direction: 'desc' | 'asc' = 'desc',
): Experience[] {
  const sorted = [...roles].sort(
    (a, b) =>
      b.period.start.localeCompare(a.period.start) ||
      endKey(b.period).localeCompare(endKey(a.period)),
  );
  return direction === 'desc' ? sorted : sorted.reverse();
}

export interface SkillRef {
  group: Pick<SkillGroup, 'id' | 'label'>;
  item: SkillItem;
}

const allSkills = (skills: Skills): SkillRef[] =>
  skills.groups.flatMap((g) =>
    g.items.map((item) => ({ group: { id: g.id, label: g.label }, item })),
  );

/** Skills whose `usedIn` names this project slug (or experience anchor). */
export function getSkillsForProject(skills: Skills, slugOrAnchor: string): SkillRef[] {
  return allSkills(skills).filter((s) => s.item.usedIn.includes(slugOrAnchor));
}

/** Public projects that use the named skill, in project order. */
export function getProjectsForSkill(
  projects: readonly Project[],
  skills: Skills,
  skillName: string,
): Project[] {
  const item = allSkills(skills).find((s) => s.item.name === skillName)?.item;
  if (!item) return [];
  return getPublicProjects(projects).filter((p) => item.usedIn.includes(p.slug));
}

export interface HeadlineStat extends Required<Pick<Metric, 'value' | 'label' | 'headline'>> {
  href: string;
}

/**
 * The hero stats (Brief §9): every metric with a `headline` rank across public projects,
 * roles and achievements, sorted by rank. A duplicated rank is a content error and throws.
 */
export function getHeadlineStats(input: {
  projects: readonly Project[];
  experience: readonly Experience[];
  achievements: readonly Achievement[];
}): HeadlineStat[] {
  const stats: HeadlineStat[] = [];
  const add = (metrics: readonly Metric[], href: string) => {
    for (const m of metrics)
      if (m.headline !== undefined)
        stats.push({ value: m.value, label: m.label, headline: m.headline, href });
  };
  for (const p of getPublicProjects(input.projects)) add(p.metrics, projectHref(p.slug));
  for (const r of input.experience) add(r.metrics, experienceHref(r.anchor));
  for (const a of input.achievements) add(a.metrics, experienceHref('achievements'));

  stats.sort((a, b) => a.headline - b.headline);
  const ranks = stats.map((s) => s.headline);
  if (new Set(ranks).size !== ranks.length) {
    throw new Error(`Duplicate headline rank in content: ${ranks.join(', ')}`);
  }
  return stats;
}

// "Sept" (not "Sep") matches the resume's own month style.
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sept',
  'Oct',
  'Nov',
  'Dec',
];

const formatYearMonth = (ym: string): string => {
  const [year, month] = ym.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
};

/** `{start: '2025-03', end: '2026-09'}` → `Mar 2025 – Sept 2026`; no end / `present` → `… – Present`. */
export function formatPeriod(
  period: { start: string; end?: string },
  presentLabel = 'Present',
): string {
  const start = formatYearMonth(period.start);
  if (period.end === period.start) return start;
  const end =
    period.end === undefined || period.end === 'present'
      ? presentLabel
      : formatYearMonth(period.end);
  return `${start} – ${end}`;
}

export interface ResolvedSocial {
  id: string;
  label: string;
  icon: string;
  href: string;
  handle: string;
}

/** Socials with hrefs; the email entry resolves to `profile.email` (stored once). */
export function resolveSocials(
  socials: readonly Social[],
  profile: Pick<Profile, 'email'>,
): ResolvedSocial[] {
  return socials.map((s) =>
    s.type === 'email'
      ? {
          id: s.id,
          label: s.label,
          icon: s.icon,
          href: `mailto:${profile.email}`,
          handle: profile.email,
        }
      : { id: s.id, label: s.label, icon: s.icon, href: s.url, handle: s.handle },
  );
}
