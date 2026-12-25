/**
 * Astro content collections: only the projects, because their write-ups are Markdown that Astro
 * renders. They come from `src/content/content.yaml` like everything else (ADR-100); the adapter
 * `src/ui/lib/content.ts` imports the other parts. The schemas live framework-free in
 * `src/core/content/types.ts` (ADR-010).
 *
 * Astro 7 requires this file at `src/content.config.ts` (the legacy
 * `src/content/config.ts` location is rejected), which also keeps `src/content/` data-only.
 */
import { defineCollection } from 'astro:content';
import { projectSchema } from '@core/content/types';
import { projectsLoader } from '@ui/lib/projectsLoader';

const projects = defineCollection({ loader: projectsLoader(), schema: projectSchema });

export const collections = { projects };
