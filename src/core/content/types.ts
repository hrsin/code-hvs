/**
 * Content schemas (zod) and the plain-data types inferred from them.
 *
 * This is the single source of truth for the shape of everything in `src/content/**`.
 * It is framework-free: `src/content.config.ts` (Astro) re-uses these schemas, and a
 * port to another framework re-uses them unchanged (Brief §14, §16).
 */
import { z } from '../zod';
import { kebab, metricSchema, yearMonth, dayDate } from './primitives';

export { metricSchema } from './primitives';
export type { Metric } from './primitives';

/** Who can see a project (Brief §12). */
export const VISIBILITIES = ['public', 'unlisted', 'lab'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/**
 * Project category tags. The `/projects` filter bar (Brief §10) uses `PROJECT_FILTERS`;
 * the other tags are finer-grained labels shown on cards.
 */
export const PROJECT_CATEGORIES = [
  'embedded',
  'hardware',
  'pcb',
  'perception',
  'robotics',
  'data',
  'python',
  'web',
  'ai',
  'agentic',
] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];
export const PROJECT_FILTERS = [
  'embedded',
  'data',
  'web',
  'ai',
] as const satisfies readonly ProjectCategory[];

/** The drawings a project card can show (core/city/showcase/lib/faces.ts). */
export const CARD_VISUALS = ['board', 'lidar', 'lap', 'pipeline', 'site', 'signal'] as const;

/** How a project appears in the city: its card, and the top of its page. */
export const cardSchema = z.object({
  /** Short: the card has room for about 18 characters. */
  name: z.string().min(1).max(20),
  kind: z.string().min(1),
  /** Up to two lines on the card (about 90 characters). */
  tagline: z.string().min(1).max(100),
  tags: z.array(z.string().min(1)).min(1),
  visual: z.enum(CARD_VISUALS),
  /** What its moving drawing shows, in a short sentence (the tagline when absent). */
  demo: z.string().min(1).max(80).optional(),
  /** Different for each project. */
  accent: z.string().regex(/^#[0-9a-f]{6}$/, 'must be #rrggbb in lower case'),
});

export const periodSchema = z
  .object({
    start: yearMonth,
    /** Omitted or `present` = ongoing. */
    end: z.union([yearMonth, z.literal('present')]).optional(),
  })
  .refine((p) => !p.end || p.end === 'present' || p.end >= p.start, {
    message: 'end must not be before start',
    path: ['end'],
  });
export type Period = z.infer<typeof periodSchema>;

/** One project (Brief §14). Its Markdown `body` holds the sections (projectFileSchema). */
export const projectSchema = z.object({
  title: z.string().min(1),
  slug: kebab,
  /** When its page's words last changed; the sitemap's `lastmod`. */
  updated: dayDate.optional(),
  summary: z.string().min(1),
  /** Under a search result, where the summary is too long for one. */
  searchDescription: z.string().min(1).optional(),
  role: z.string().min(1).optional(),
  period: periodSchema.optional(),
  category: z.array(z.enum(PROJECT_CATEGORIES)).min(1),
  stack: z.array(z.string().min(1)).default([]),
  metrics: z.array(metricSchema).default([]),
  links: z
    .object({
      github: z.url().optional(),
      demo: z.url().optional(),
      site: z.url().optional(),
    })
    .default({}),
  /** Path under `public/` (e.g. `/projects/six-layer-ecu.avif`). */
  cover: z.string().startsWith('/').optional(),
  featured: z.boolean().default(false),
  /** Lower comes first. */
  order: z.number().int().min(0),
  visibility: z.enum(VISIBILITIES).default('public'),
  /** Required for every project with a page in the city (checked by cityContent). */
  card: cardSchema.optional(),
});
/** The projects as the content file lists them: `body` is the write-up, in Markdown. */
export const projectFileSchema = z.array(projectSchema.extend({ body: z.string().min(1) })).min(1);
export type Project = z.infer<typeof projectSchema>;
export type ProjectInput = z.input<typeof projectSchema>;

/** One role. `anchor` becomes `/experience#<anchor>`. */
export const experienceSchema = z.object({
  org: z.string().min(1),
  role: z.string().min(1),
  anchor: kebab,
  period: periodSchema,
  location: z.string().min(1).optional(),
  /** Two or three sentences for the city's panels; the bullets when absent. */
  summary: z.string().min(1).optional(),
  bullets: z.array(z.string().min(1)).min(1),
  /** One-line key results for the landing page; the first is shown by default. */
  highlights: z.array(z.string().min(1)).min(1),
  metrics: z.array(metricSchema).default([]),
  /** Skill names (must match an item of `skills`). */
  skills: z.array(z.string().min(1)).default([]),
});
export const experienceListSchema = z.array(experienceSchema).min(1);
export type Experience = z.infer<typeof experienceSchema>;

export const skillItemSchema = z.object({
  name: z.string().min(1),
  level: z.string().min(1).optional(),
  /** Project slugs and/or experience anchors where the resume shows this skill. */
  usedIn: z.array(kebab).default([]),
});
export const skillGroupSchema = z.object({
  id: kebab,
  label: z.string().min(1),
  /** Optional note, e.g. where the evidence comes from. */
  note: z.string().min(1).optional(),
  items: z.array(skillItemSchema).min(1),
});
export const skillsSchema = z.object({ groups: z.array(skillGroupSchema).min(1) });
export type SkillItem = z.infer<typeof skillItemSchema>;
export type SkillGroup = z.infer<typeof skillGroupSchema>;
export type Skills = z.infer<typeof skillsSchema>;

export {
  profileSchema,
  socialsSchema,
  achievementsSchema,
  educationSchema,
  navSchema,
  flagsSchema,
  FLAG_NAMES,
} from './siteTypes';
export type { Profile, Social, Achievement, Education, Nav, Flags, FlagName } from './siteTypes';
