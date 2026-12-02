// Loads the real content files (no Astro runtime) and parses them with the core schemas.
// Used by content integrity tests so they check exactly what the site will build from.
import { parse as parseYaml } from 'yaml';
import { experienceSchema, projectSchema, skillsSchema } from '@core/content/types';
import type { Experience, Project, Skills } from '@core/content/types';

/** Splits a Markdown file into YAML front matter and body. */
export function splitFrontMatter(raw: string): { data: unknown; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m) throw new Error('missing front matter');
  return { data: parseYaml(m[1]!), body: m[2]! };
}

const projectFiles = import.meta.glob(['/src/content/projects/*.md', '!**/README.md'], {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;
const experienceFiles = import.meta.glob('/src/content/experience/*.json', {
  eager: true,
  import: 'default',
});
const skillsFiles = import.meta.glob('/src/content/skills/*.json', {
  eager: true,
  import: 'default',
});

export interface LoadedProject {
  file: string;
  data: Project;
  body: string;
}

export function loadProjects(): LoadedProject[] {
  return Object.entries(projectFiles).map(([file, raw]) => {
    const { data, body } = splitFrontMatter(raw);
    const r = projectSchema.safeParse(data);
    if (!r.success) throw new Error(`${file}: ${r.error.message}`);
    return { file, data: r.data, body };
  });
}

export function loadExperience(): Experience[] {
  return Object.values(experienceFiles).map((f) => experienceSchema.parse(f));
}

export function loadSkills(): Skills {
  const all = Object.values(skillsFiles);
  if (all.length !== 1) throw new Error(`expected one skills file, found ${all.length}`);
  return skillsSchema.parse(all[0]);
}
