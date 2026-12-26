import { describe, expect, it } from 'vitest';
import {
  formatPeriod,
  getAdjacentProjects,
  getDetailProjects,
  getFeaturedProjects,
  getFilterCategories,
  getHeadlineStats,
  getLabProjects,
  getProjectsByCategory,
  getProjectsForSkill,
  getPublicProjects,
  getSkillsForProject,
  getTimeline,
  isIndexable,
  resolveSocials,
} from '@core/content/selectors';
import { achievementsSchema, projectSchema, socialsSchema } from '@core/content/types';
import type { Experience, ProjectInput, Skills } from '@core/content/types';
import achievementsJson from '@content/content.yaml?part=achievements';
import { loadExperience, loadProjects } from '../../helpers/content';

const mk = (p: Partial<ProjectInput> & { slug: string; order: number }) =>
  projectSchema.parse({ title: p.slug, summary: 's', category: ['web'], ...p });

const projects = [
  mk({ slug: 'b', order: 2, featured: true, category: ['data'] }),
  mk({ slug: 'a', order: 1, featured: true, category: ['embedded', 'pcb'] }),
  mk({ slug: 'c', order: 3 }),
  mk({ slug: 'hidden', order: 0, featured: true, visibility: 'unlisted' }),
  mk({ slug: 'secret', order: 0, featured: true, visibility: 'lab' }),
];

const role = (anchor: string, start: string, end?: string): Experience => ({
  org: 'O',
  role: anchor,
  anchor,
  period: end ? { start, end } : { start },
  bullets: ['b'],
  highlights: ['h'],
  metrics: [],
  skills: [],
});

const skills: Skills = {
  groups: [
    {
      id: 'g',
      label: 'G',
      items: [
        { name: 'Python', usedIn: ['b', 'secret', 'daq'] },
        { name: 'Rust', usedIn: [] },
      ],
    },
  ],
};

const metric = (headline: number) => [{ value: String(headline), label: 'l', headline }];

describe('visibility filtering', () => {
  it('getPublicProjects excludes unlisted and lab, sorted by order', () => {
    expect(getPublicProjects(projects).map((p) => p.slug)).toEqual(['a', 'b', 'c']);
  });
  it('getFeaturedProjects returns only public featured projects, with an optional limit', () => {
    expect(getFeaturedProjects(projects).map((p) => p.slug)).toEqual(['a', 'b']);
    expect(getFeaturedProjects(projects, 1).map((p) => p.slug)).toEqual(['a']);
  });
  it('getProjectsByCategory filters public projects; "all" returns them all', () => {
    expect(getProjectsByCategory(projects, 'embedded').map((p) => p.slug)).toEqual(['a']);
    expect(getProjectsByCategory(projects, 'web').map((p) => p.slug)).toEqual(['c']);
    expect(getProjectsByCategory(projects, 'all')).toHaveLength(3);
  });
  it('getFilterCategories offers used filters only, in filter order, counting public projects', () => {
    // 'a' is embedded + pcb (pcb is not a filter), 'b' data, 'c' web; the hidden ones do not count.
    expect(getFilterCategories(projects)).toEqual([
      { id: 'embedded', label: 'Embedded', count: 1 },
      { id: 'data', label: 'Data', count: 1 },
      { id: 'web', label: 'Web', count: 1 },
    ]);
  });
  it('getDetailProjects has pages for public + unlisted, never lab; only public is indexable', () => {
    const detail = getDetailProjects(projects);
    expect(detail.map((p) => p.slug)).toEqual(['hidden', 'a', 'b', 'c']);
    expect(detail.filter(isIndexable).map((p) => p.slug)).toEqual(['a', 'b', 'c']);
  });
  it('getAdjacentProjects walks the public order without wrapping; unlisted/lab get none', () => {
    const slugs = (r: ReturnType<typeof getAdjacentProjects>) => [r.prev?.slug, r.next?.slug];
    expect(slugs(getAdjacentProjects(projects, 'a'))).toEqual([undefined, 'b']);
    expect(slugs(getAdjacentProjects(projects, 'b'))).toEqual(['a', 'c']);
    expect(slugs(getAdjacentProjects(projects, 'c'))).toEqual(['b', undefined]);
    expect(getAdjacentProjects(projects, 'hidden')).toEqual({});
    expect(getAdjacentProjects(projects, 'secret')).toEqual({});
  });
  it('getLabProjects returns only lab projects', () => {
    expect(getLabProjects(projects).map((p) => p.slug)).toEqual(['secret']);
  });
});

describe('getTimeline', () => {
  const roles = [
    role('bms', '2023-09', '2024-04'),
    role('lead', '2025-03'),
    role('daq', '2024-04', '2025-01'),
  ];
  it('sorts newest first by default, oldest first on request', () => {
    expect(getTimeline(roles).map((r) => r.anchor)).toEqual(['lead', 'daq', 'bms']);
    expect(getTimeline(roles, 'asc').map((r) => r.anchor)).toEqual(['bms', 'daq', 'lead']);
  });
  it('does not mutate its input', () => {
    getTimeline(roles);
    expect(roles[0]!.anchor).toBe('bms');
  });
});

describe('skill cross-links', () => {
  it('getSkillsForProject finds skills by slug or anchor, with their group', () => {
    expect(getSkillsForProject(skills, 'b')).toEqual([
      { group: { id: 'g', label: 'G' }, item: skills.groups[0]!.items[0] },
    ]);
    expect(getSkillsForProject(skills, 'daq')).toHaveLength(1);
    expect(getSkillsForProject(skills, 'nope')).toEqual([]);
  });
  it('getProjectsForSkill returns public projects only', () => {
    expect(getProjectsForSkill(projects, skills, 'Python').map((p) => p.slug)).toEqual(['b']);
    expect(getProjectsForSkill(projects, skills, 'Rust')).toEqual([]);
    expect(getProjectsForSkill(projects, skills, 'Unknown')).toEqual([]);
  });
});

describe('getHeadlineStats', () => {
  it('returns the three §9 hero stats from the real content, in rank order', () => {
    const stats = getHeadlineStats({
      projects: loadProjects().map((p) => p.data),
      experience: loadExperience(),
      achievements: achievementsSchema.parse(achievementsJson).items,
    });
    expect(stats).toEqual([
      { value: '20x', label: 'ECU processing', headline: 1, href: '/projects/six-layer-ecu' },
      {
        value: '190+',
        label: 'sensor channels at 100% uptime',
        headline: 2,
        href: '/experience#daq',
      },
      {
        value: 'Best Firmware',
        label: 'Formula Bharat 2026',
        headline: 3,
        href: '/experience#achievements',
      },
    ]);
  });
  it('ignores non-public projects', () => {
    const lab = [mk({ slug: 'x', order: 9, visibility: 'lab', metrics: metric(1) })];
    expect(getHeadlineStats({ projects: lab, experience: [], achievements: [] })).toEqual([]);
  });
  it('throws on a duplicated rank', () => {
    const dup = [
      mk({ slug: 'x', order: 1, metrics: metric(1) }),
      mk({ slug: 'y', order: 2, metrics: metric(1) }),
    ];
    expect(() => getHeadlineStats({ projects: dup, experience: [], achievements: [] })).toThrow(
      /Duplicate/,
    );
  });
});

describe('formatPeriod', () => {
  it('formats ranges in the resume style', () => {
    expect(formatPeriod({ start: '2025-03', end: '2026-09' })).toBe('Mar 2025 – Sept 2026');
    expect(formatPeriod({ start: '2023-08', end: '2027-08' })).toBe('Aug 2023 – Aug 2027');
  });
  it('handles ongoing and single-month periods', () => {
    expect(formatPeriod({ start: '2025-03' })).toBe('Mar 2025 – Present');
    expect(formatPeriod({ start: '2025-03', end: 'present' }, 'Now')).toBe('Mar 2025 – Now');
    expect(formatPeriod({ start: '2025-03', end: '2025-03' })).toBe('Mar 2025');
  });
});

describe('resolveSocials', () => {
  it('resolves the email entry from the profile', () => {
    const socials = socialsSchema.parse({
      items: [
        {
          type: 'link',
          id: 'github',
          label: 'GitHub',
          icon: 'github',
          handle: 'hrsin',
          url: 'https://github.com/hrsin',
        },
        { type: 'email', id: 'email', label: 'Email', icon: 'mail' },
      ],
    }).items;
    expect(resolveSocials(socials, { email: 'a@b.co' }).map((s) => s.href)).toEqual([
      'https://github.com/hrsin',
      'mailto:a@b.co',
    ]);
  });
});
