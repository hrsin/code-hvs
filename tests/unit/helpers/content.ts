// Loads the real content file (no Astro runtime) and parses it with the core schemas.
// Used by content integrity tests so they check exactly what the site will build from.
import { experienceListSchema, projectFileSchema, skillsSchema } from '@core/content/types';
import type { Experience, Project, Skills } from '@core/content/types';
import { readContent } from '../../../scripts/content';

const content = readContent();

export interface LoadedProject {
  data: Project;
  body: string;
}

export const loadProjects = (): LoadedProject[] =>
  projectFileSchema.parse(content.projects).map(({ body, ...data }) => ({ data, body }));

export const loadExperience = (): Experience[] => experienceListSchema.parse(content.experience);

export const loadSkills = (): Skills => skillsSchema.parse(content.skills);
