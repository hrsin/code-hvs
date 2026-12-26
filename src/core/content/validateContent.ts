/**
 * Checks `src/content/content.yaml` against the schemas and says what is wrong in the owner's terms:
 * the line, the place and the problem, all of them at once.
 */
import type { z } from '../zod';
import { citySchema } from './cityTypes';
import { CONTENT_PARTS, LIST_KEYS, type ContentFile, type ContentPart } from './contentFile';
import { pagesSchema } from './pageTypes';
import {
  achievementsSchema,
  educationSchema,
  experienceListSchema,
  flagsSchema,
  navSchema,
  profileSchema,
  projectFileSchema,
  skillsSchema,
  socialsSchema,
} from './types';

const SCHEMAS: Record<ContentPart, z.ZodType> = {
  profile: profileSchema,
  socials: socialsSchema,
  nav: navSchema,
  city: citySchema,
  experience: experienceListSchema,
  projects: projectFileSchema,
  skills: skillsSchema,
  achievements: achievementsSchema,
  education: educationSchema,
  pages: pagesSchema,
  flags: flagsSchema,
};

/** Two entries with one id would silently replace each other. */
function repeats(list: unknown, part: ContentPart, key: string): [PropertyKey[], string][] {
  if (!Array.isArray(list)) return [];
  const ids = list.map((e: Record<string, unknown> | null) => e?.[key]);
  return ids.flatMap((id, i): [PropertyKey[], string][] =>
    id !== undefined && ids.indexOf(id) < i
      ? [[[part, i, key], `"${String(id)}" is used twice`]]
      : [],
  );
}

/** Every problem in the file, one line each; empty when it is fine. */
export function contentProblems({ parts, lineOf }: ContentFile): string[] {
  const found: [PropertyKey[], string][] = CONTENT_PARTS.flatMap((part) => {
    const result = SCHEMAS[part].safeParse(parts[part]);
    const skip = LIST_KEYS[part] ? 1 : 0; // the key the file leaves out
    return (result.error?.issues ?? []).map((i): [PropertyKey[], string] => [
      [part, ...i.path.slice(skip)],
      i.message,
    ]);
  });
  found.push(
    ...repeats(parts.projects, 'projects', 'slug'),
    ...repeats(parts.experience, 'experience', 'anchor'),
  );
  return found.map(([path, message]) => {
    // people count from 1
    const place = path.map((p) => (typeof p === 'number' ? `#${p + 1}` : String(p))).join(' > ');
    return `line ${lineOf(path)}, ${place}: ${message}`;
  });
}

export function assertContent(file: ContentFile): void {
  const problems = contentProblems(file);
  if (problems.length)
    throw new Error(`src/content/content.yaml needs fixing:\n  ${problems.join('\n  ')}`);
}
