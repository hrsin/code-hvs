/**
 * Astro content collections. This is the only Astro-specific content file; the schemas
 * themselves live framework-free in `src/core/content/types.ts` (ADR-010).
 *
 * Astro 7 requires this file at `src/content.config.ts` (the legacy
 * `src/content/config.ts` location is rejected), which also keeps `src/content/` data-only.
 * Site data files (`src/content/site/*.json`) are single objects, not collections; the
 * adapter `src/ui/lib/content.ts` imports and validates them with the same core schemas.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { experienceSchema, projectSchema, skillsSchema } from '@core/content/types';

const projects = defineCollection({
  // The glob loader uses front matter `slug` as the entry id.
  loader: glob({ pattern: ['*.md', '!README.md'], base: './src/content/projects' }),
  schema: projectSchema,
});

const experience = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/experience' }),
  schema: experienceSchema,
});

const skills = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/skills' }),
  schema: skillsSchema,
});

export const collections = { projects, experience, skills };
